-- Rol "consulta": ve TODO lo que ve el administrador y no puede modificar nada.
--
-- POR QUÉ: piden usuarios que solo miren la plataforma (gerencia, auditoría)
-- sin poder crear, editar, asignar ni borrar. Ocultar botones no basta: con la
-- sesión, cualquiera puede llamar a la API de Supabase directamente. Por eso
-- la regla vive aquí, en la base.
--
-- LECTURA: no cambia nada. Las políticas que dejan leer a los roles internos
-- dicen "rol_actual() <> 'empresa'", así que "consulta" ya lee lo mismo que el
-- admin.
--
-- ESCRITURA: un trigger por tabla de public que rechaza INSERT, UPDATE y
-- DELETE cuando quien llama tiene rol "consulta". Es un trigger y no una
-- política a propósito: las funciones SECURITY DEFINER (firma_* de contratos)
-- se saltan la RLS, pero los triggers se disparan igual, y auth.uid() sigue
-- siendo el de quien llamó. Es por sentencia (no por fila): no le cuesta nada
-- a las cargas masivas.
--
-- Excepción: perfiles admite UPDATE porque la app marca el latido de
-- presencia ("en línea"); esa tabla ya solo deja escribir la columna last_seen
-- (20260903_fix_escalada_rol_perfiles).
--
-- OJO: una tabla creada DESPUÉS de esta migración no queda protegida. Volver a
-- correr el bloque 3 (es idempotente); la consulta del final lo verifica.

-- 1) El CHECK de rol admite "consulta".
ALTER TABLE perfiles DROP CONSTRAINT IF EXISTS perfiles_rol_check;
ALTER TABLE perfiles ADD CONSTRAINT perfiles_rol_check
  CHECK (rol = ANY (ARRAY['gestor','asistente','admin','reclamaciones','seguridad_vial','empresa','consulta']));

-- 2) La función que rechaza la escritura.
CREATE OR REPLACE FUNCTION public.bloquear_solo_consulta()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF public.rol_actual() = 'consulta' THEN
    RAISE EXCEPTION 'Este usuario es de solo consulta: puede ver la información, pero no modificarla.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NULL;
END;
$function$;

-- 3) El trigger en cada tabla de public.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.relname AS tabla
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS solo_consulta ON public.%I', t.tabla);
    EXECUTE format(
      'CREATE TRIGGER solo_consulta BEFORE %s ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.bloquear_solo_consulta()',
      CASE WHEN t.tabla = 'perfiles' THEN 'INSERT OR DELETE' ELSE 'INSERT OR UPDATE OR DELETE' END,
      t.tabla);
  END LOOP;
END $$;

-- 4) Archivos (fotos, audios, documentos, contratos firmados): tampoco sube,
--    reemplaza ni borra. Aquí sí son políticas (storage.objects no es nuestra
--    para ponerle triggers); son RESTRICTIVAS: se suman con AND a las que ya
--    existen.
DROP POLICY IF EXISTS consulta_no_sube_archivos ON storage.objects;
DROP POLICY IF EXISTS consulta_no_cambia_archivos ON storage.objects;
DROP POLICY IF EXISTS consulta_no_borra_archivos ON storage.objects;
CREATE POLICY consulta_no_sube_archivos ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (coalesce(public.rol_actual(), '') <> 'consulta');
CREATE POLICY consulta_no_cambia_archivos ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (coalesce(public.rol_actual(), '') <> 'consulta') WITH CHECK (coalesce(public.rol_actual(), '') <> 'consulta');
CREATE POLICY consulta_no_borra_archivos ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (coalesce(public.rol_actual(), '') <> 'consulta');

-- 5) Verificación: cuántas tablas quedaron protegidas y cuáles no (debe decir
--    0 sin proteger).
SELECT
  count(*) FILTER (WHERE tg.tgname IS NOT NULL) AS tablas_protegidas,
  count(*) FILTER (WHERE tg.tgname IS NULL)     AS tablas_sin_proteger,
  string_agg(c.relname, ', ') FILTER (WHERE tg.tgname IS NULL) AS cuales
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_trigger tg ON tg.tgrelid = c.oid AND tg.tgname = 'solo_consulta'
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p');
