-- Cada empresa solo puede abrir las fotos, documentos y audios de SUS casos.
--
-- El hueco: la política de lectura del bucket `fotos-casos` (fotos_select) es
-- solo `bucket_id = 'fotos-casos'`. Cualquier usuario con sesión, incluido el
-- de una empresa cliente, podía pedir la foto de un caso de OTRA empresa si
-- conocía la ruta, e incluso listar el bucket entero. Desde la app no se veía,
-- porque el portal solo pide las rutas de sus propios casos; pero llamando a la
-- API directamente sí se podía. Lo mismo vale para `documentos-casos` y
-- `versiones-audio`, que el portal de empresa también abre.
--
-- El arreglo: una política RESTRICTIVA de lectura. Las restrictivas se cumplen
-- además de las que ya existen (AND), así que:
--   · no hace falta saber ni tocar las políticas actuales de esos buckets;
--   · no amplía nada: solo puede quitar acceso, nunca darlo;
--   · al personal interno (admin, gestor, asistente, seguridad vial,
--     reclamaciones, consulta) no le cambia nada: la función les dice que sí.
--
-- Para el rol empresa, el archivo se atribuye a un caso por su ruta. Hay tres
-- formas, todas ya en uso:
--   REGISTRO ASISTENCIAS_Images/<key del caso>.<CAMPO>.<hhmmss>.jpg  (AppSheet)
--   TERCEROS_Images/<id_registro del tercero>.<CAMPO>.<hhmmss>.jpg    (AppSheet)
--   <numero_caso o key>/...  (lo que sube la app: fotos, firmas, terceros,
--                             docs/ y audios; ver carpetaCaso() en js/casos.js)
-- y el caso tiene que ser de una de sus empresas (la misma regla que
-- empresa_select_asistencias: datos->>'EMPRESA' = any(empresas_actual())).
--
-- SE COMPRUEBA SOLA antes de aplicar: toma cada ruta de archivo guardada en
-- los casos y sus terceros y verifica que la función la reconozca como de la
-- empresa de ese caso. Si más del 1 % no cuadra, aborta y NO cambia nada; el
-- mensaje de error dice cuántas fallaron y muestra ejemplos.
--
-- PARA DESHACERLO (si algo deja de verse), basta una línea:
--   drop policy if exists archivos_caso_solo_su_empresa on storage.objects;
--
-- Repetible: se puede correr varias veces.

begin;

-- ------------------------------------------------------------ 1) funciones

-- ¿La ruta es de un caso de alguna de estas empresas? Uso interno: NO se
-- expone a los usuarios (ver los revoke de abajo), porque con ella se podría
-- preguntar por casos de otras empresas.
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
    else exists (
      select 1 from public.registro_asistencias a
       where (a.numero_caso = split_part(p_ruta, '/', 1)
              or a.key = split_part(p_ruta, '/', 1))
         and (a.datos ->> 'EMPRESA') = any (p_empresas))
  end
$$;

revoke all on function public.archivo_es_de_empresas(text, text[]) from public;
revoke all on function public.archivo_es_de_empresas(text, text[]) from anon;
revoke all on function public.archivo_es_de_empresas(text, text[]) from authenticated;

-- ¿Puede el usuario actual abrir este archivo? La usa la política.
--   · sin perfil (sin rol)      -> no (igual que en las tablas de casos)
--   · personal interno          -> sí, como hasta hoy
--   · empresa                   -> solo si el archivo es de un caso suyo
create or replace function public.puede_ver_archivo_caso(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select case
    when r.rol is null       then false
    when r.rol <> 'empresa'  then true
    else public.archivo_es_de_empresas(p_ruta, public.empresas_actual())
  end
  from (select public.rol_actual() as rol) r
$$;

revoke all on function public.puede_ver_archivo_caso(text) from public;
revoke all on function public.puede_ver_archivo_caso(text) from anon;
grant execute on function public.puede_ver_archivo_caso(text) to authenticated;

-- Las fotos de terceros del AppSheet se buscan por id_registro. key y
-- numero_caso ya tienen índice único; id_registro se indexa si no lo tiene.
do $$
begin
  if not exists (
    select 1
      from pg_index i
      join pg_attribute att on att.attrelid = i.indrelid and att.attnum = i.indkey[0]
     where i.indrelid = 'public.registro_terceros'::regclass
       and att.attname = 'id_registro'
  ) then
    create index idx_reg_ter_id_registro on public.registro_terceros (id_registro);
  end if;
end $$;

-- ------------------------------------------- 2) comprobación antes de aplicar

-- Cada ruta de archivo que guardan los casos (y sus terceros), en cualquier
-- campo: texto suelto, arreglo de textos o arreglo de objetos {ruta, ...}.
drop table if exists _rutas_casos;
create temp table _rutas_casos as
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
)
select empresa, ruta,
       public.archivo_es_de_empresas(ruta, array[empresa]) as cuadra
  from rutas
 where empresa is not null and btrim(empresa) <> ''
   and ruta like '%/%'
   and ruta !~ '^[a-zA-Z][a-zA-Z0-9+.-]*:'          -- URLs (https:, data:)
   and ruta ~* '\.(jpe?g|png|webp|gif|heic|pdf|webm|ogg|oga|mp3|m4a|mp4|wav|aac|docx?|xlsx?)$';

do $$
declare
  v_total int;
  v_malas int;
  v_ejemplos text;
begin
  select count(*), count(*) filter (where not cuadra)
    into v_total, v_malas
    from _rutas_casos;
  select string_agg(ruta, '  |  ')
    into v_ejemplos
    from (select ruta from _rutas_casos where not cuadra limit 5) s;

  if v_total = 0 then
    raise exception 'NO SE APLICÓ NADA: no encontré rutas de archivos en los casos. Algo no está como se esperaba.';
  end if;
  if v_malas > v_total * 0.01 then
    raise exception 'NO SE APLICÓ NADA: % de % rutas no cuadran con su caso. Ejemplos: %',
      v_malas, v_total, v_ejemplos;
  end if;
end $$;

-- ------------------------------------------------------------- 3) la política

drop policy if exists archivos_caso_solo_su_empresa on storage.objects;
create policy archivos_caso_solo_su_empresa on storage.objects
  as restrictive
  for select
  to authenticated
  using (
    bucket_id not in ('fotos-casos', 'documentos-casos', 'versiones-audio')
    or public.puede_ver_archivo_caso(name)
  );

commit;

-- ------------------------------------------------------------ 4) verificación
-- Se toma el usuario de empresa con más casos y se entra "como él" (su rol y
-- su identidad, igual que cuando abre la app) para contar las fotos que el
-- servidor le deja ver. Debe dar EXACTAMENTE las de sus casos
-- (fotos_de_sus_casos = fotos_que_ve) y mucho menos que el total. Solo lee.

drop table if exists _verificacion;
create temp table _verificacion (
  politica_creada_debe_ser_1 int,
  rutas_revisadas            int,
  rutas_que_no_cuadran       int,
  fotos_en_total             int,
  fotos_de_sus_casos         int,
  fotos_que_ve               int
);

do $$
declare
  v_usuario  uuid;
  v_empresas text[];
  v_politica int;
  v_rutas    int;
  v_rutas_no int;
  v_total    int;
  v_suyas    int;
  v_ve       int;
begin
  select p.id into v_usuario
    from public.perfiles p
   where p.rol = 'empresa'
   order by (select count(*) from public.registro_asistencias a
              where a.datos ->> 'EMPRESA' = p.empresa) desc, p.id
   limit 1;

  select count(*) into v_politica
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and policyname = 'archivos_caso_solo_su_empresa'
     and permissive = 'RESTRICTIVE';

  select count(*), count(*) filter (where not cuadra)
    into v_rutas, v_rutas_no
    from _rutas_casos;

  select count(*) into v_total
    from storage.objects where bucket_id = 'fotos-casos';

  v_empresas := array(
    select empresa from public.perfiles where id = v_usuario
    union
    select empresa from public.perfil_empresas where perfil_id = v_usuario);

  select count(*) into v_suyas
    from storage.objects o
   where o.bucket_id = 'fotos-casos'
     and public.archivo_es_de_empresas(o.name, v_empresas);

  -- Ahora como ese usuario: pasa por las mismas políticas que su sesión.
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_usuario, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_ve
    from storage.objects where bucket_id = 'fotos-casos';
  reset role;
  perform set_config('request.jwt.claims', '', true);

  insert into _verificacion
  values (v_politica, v_rutas, v_rutas_no, v_total, v_suyas, v_ve);
end $$;

select * from _verificacion;
