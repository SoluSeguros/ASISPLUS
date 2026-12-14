-- La empresa también puede abrir los documentos que Seguridad Vial sube a SUS casos.
--
-- POR QUÉ: 20261204_archivos_por_empresa.sql reconoce de qué caso es un
-- archivo por la primera carpeta de su ruta (numero_caso o key). Pero la
-- gestión de Seguridad Vial (subirAdjuntoGestion en js/segvial.js) sube a
--   <id interno del caso>/gestion/<hora>_<nombre>
-- con el id numérico de registro_asistencias, que esa regla no conocía. La
-- comprobación del 14/12/2026 lo mostró: 1 documento de gestión no cuadraba.
-- Resultado: la empresa veía "Documentos del caso (1)" y no podía abrirlo, y
-- le pasaría lo mismo con cada documento nuevo de Seguridad Vial.
--
-- El arreglo: la función reconoce también <id>/gestion/... Solo amplía para
-- la propia empresa del caso (la misma regla de siempre: datos->>'EMPRESA').
-- La política archivos_caso_solo_su_empresa no se toca.
--
-- Repetible: se puede correr varias veces.

begin;

create or replace function public.archivo_es_de_empresas(p_ruta text, p_empresas text[])
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  -- Las carpetas del AppSheet son <TABLA>_Images (y <TABLA>_Files_ si hubiera
  -- archivos): el nombre empieza por la clave de la fila.
  select case
    when split_part(p_ruta, '/', 1) like 'REGISTRO ASISTENCIAS\_%' then exists (
      select 1 from public.registro_asistencias a
       where a.key = split_part(split_part(p_ruta, '/', 2), '.', 1)
         and (a.datos ->> 'EMPRESA') = any (p_empresas))
    when split_part(p_ruta, '/', 1) like 'TERCEROS\_%' then exists (
      select 1 from public.registro_terceros t
        join public.registro_asistencias a on a.key = t.key
       where t.id_registro = split_part(split_part(p_ruta, '/', 2), '.', 1)
         and (a.datos ->> 'EMPRESA') = any (p_empresas))
    -- Gestión de Seguridad Vial: <id interno>/gestion/...
    when split_part(p_ruta, '/', 2) = 'gestion'
     and split_part(p_ruta, '/', 1) ~ '^[0-9]+$' then exists (
      select 1 from public.registro_asistencias a
       where a.id::text = split_part(p_ruta, '/', 1)
         and (a.datos ->> 'EMPRESA') = any (p_empresas))
    else exists (
      select 1 from public.registro_asistencias a
       where (a.numero_caso = split_part(p_ruta, '/', 1)
              or a.key = split_part(p_ruta, '/', 1))
         and (a.datos ->> 'EMPRESA') = any (p_empresas))
  end
$$;

-- Sigue sin exponerse a los usuarios (create or replace conserva los permisos,
-- pero se repite por si acaso).
revoke all on function public.archivo_es_de_empresas(text, text[]) from public;
revoke all on function public.archivo_es_de_empresas(text, text[]) from anon;
revoke all on function public.archivo_es_de_empresas(text, text[]) from authenticated;

commit;

-- Verificación (el SQL Editor muestra solo esto). Repite la revisión de rutas
-- de la migración anterior:
--   documentos_gestion_que_no_cuadran  debe ser 0
--   rutas_que_no_cuadran_en_total      debe ser 3 (las fotos viejas de un tercero del AppSheet)
with fuentes as (
  select a.datos ->> 'EMPRESA' as empresa, a.datos
    from public.registro_asistencias a
   where jsonb_typeof(a.datos) = 'object'
  union all
  select a.datos ->> 'EMPRESA', t.datos
    from public.registro_terceros t
    join public.registro_asistencias a on a.key = t.key
   where jsonb_typeof(t.datos) = 'object'
),
valores as (
  select f.empresa, kv.value as v
    from fuentes f, jsonb_each(f.datos) kv
),
rutas as (
  select empresa, v #>> '{}' as ruta
    from valores
   where jsonb_typeof(v) = 'string'
  union all
  select empresa, coalesce(e ->> 'ruta', e #>> '{}')
    from valores,
         jsonb_array_elements(case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end) e
),
revisadas as (
  select ruta, public.archivo_es_de_empresas(ruta, array[empresa]) as cuadra
    from rutas
   where empresa is not null and btrim(empresa) <> ''
     and ruta like '%/%'
     and ruta !~ '^[a-zA-Z][a-zA-Z0-9+.-]*:'
     and ruta ~* '\.(jpe?g|png|webp|gif|heic|pdf|webm|ogg|oga|mp3|m4a|mp4|wav|aac|docx?|xlsx?)$'
)
select
  count(*) filter (where split_part(ruta, '/', 2) = 'gestion')                 as documentos_gestion_revisados,
  count(*) filter (where split_part(ruta, '/', 2) = 'gestion' and not cuadra)  as documentos_gestion_que_no_cuadran,
  count(*) filter (where not cuadra)                                          as rutas_que_no_cuadran_en_total,
  count(*)                                                                     as rutas_revisadas
from revisadas;
