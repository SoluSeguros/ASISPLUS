-- Constancia de que cada usuario leyó y confirmó un aviso obligatorio de la app.
--
-- POR QUÉ: cuando cambia algo que los asistentes DEBEN hacer distinto (v2.42.0:
-- los daños de los terceros y su valor pasan a ser obligatorios), la empresa
-- necesita constancia de que todos recibieron la actualización y entendieron
-- qué hacer. La app les muestra el aviso, marcan cada punto obligatorio y
-- confirman; aquí queda una fila por usuario y por aviso.
--
-- La constancia NO se puede alterar desde la app:
--   · solo se inserta (no hay políticas de UPDATE ni DELETE);
--   · quién confirmó, su nombre, su rol y la hora los pone la base (trigger),
--     no el teléfono: no se puede confirmar a nombre de otro ni cambiar la hora;
--   · cada usuario ve solo la suya; el admin (y "solo consulta") ven todas.
--
-- Repetible: se puede correr varias veces.

-- 1) La tabla.
create table if not exists public.confirmaciones_aviso (
  id               uuid primary key default gen_random_uuid(),
  aviso            text not null,                       -- id del aviso (js/aviso-obligatorio.js)
  usuario          uuid not null default auth.uid(),    -- quién confirmó (lo fija el trigger)
  nombre           text,                                -- su nombre en perfiles (lo fija el trigger)
  rol              text,                                -- su rol en perfiles (lo fija el trigger)
  confirmado_en    timestamptz not null default now(),  -- cuándo llegó a la base (lo fija el trigger)
  confirmado_local timestamptz,                         -- cuándo tocó "Confirmo" en el teléfono (sin señal puede ser antes)
  version_app      text,                                -- versión de la app con la que confirmó
  puntos           jsonb not null default '[]'::jsonb,  -- los puntos obligatorios que marcó como entendidos
  dispositivo      text,                                -- navegador / teléfono (informativo)
  unique (aviso, usuario)
);

comment on table public.confirmaciones_aviso is
  'Constancia de lectura de avisos obligatorios de la app: una fila por usuario y aviso. Solo inserción.';

-- 2) Sello: usuario, nombre, rol y hora los pone la base.
create or replace function public.confirmaciones_aviso_sellar()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  new.usuario := auth.uid();
  new.confirmado_en := now();
  select p.nombre, p.rol into new.nombre, new.rol
    from public.perfiles p where p.id = new.usuario;
  -- La hora del teléfono no puede ser del futuro.
  if new.confirmado_local is null or new.confirmado_local > now() then
    new.confirmado_local := now();
  end if;
  return new;
end
$$;

drop trigger if exists sellar on public.confirmaciones_aviso;
create trigger sellar before insert on public.confirmaciones_aviso
  for each row execute function public.confirmaciones_aviso_sellar();

-- 3) Permisos: nada para anónimos; con sesión, leer e insertar (la RLS acota).
alter table public.confirmaciones_aviso enable row level security;
revoke all on public.confirmaciones_aviso from anon;
revoke all on public.confirmaciones_aviso from authenticated;
grant select, insert on public.confirmaciones_aviso to authenticated;

drop policy if exists confirmaciones_insert_propia on public.confirmaciones_aviso;
create policy confirmaciones_insert_propia on public.confirmaciones_aviso
  for insert to authenticated
  with check (usuario = auth.uid() and public.rol_actual() is not null);

drop policy if exists confirmaciones_select on public.confirmaciones_aviso;
create policy confirmaciones_select on public.confirmaciones_aviso
  for select to authenticated
  using (usuario = auth.uid() or public.rol_actual() in ('admin', 'consulta'));

-- 4) "Solo consulta" no escribe aquí tampoco (ver 20261204_rol_consulta.sql:
--    toda tabla nueva de public necesita su trigger).
drop trigger if exists solo_consulta on public.confirmaciones_aviso;
create trigger solo_consulta before insert or update or delete on public.confirmaciones_aviso
  for each statement execute function public.bloquear_solo_consulta();

-- 5) Verificación (el SQL Editor muestra solo esto): debe decir 1, 2, 2 y 0.
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename = 'confirmaciones_aviso') as tabla_creada_debe_ser_1,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'confirmaciones_aviso') as politicas_debe_ser_2,
  (select count(*) from pg_trigger where tgrelid = 'public.confirmaciones_aviso'::regclass and tgname in ('sellar', 'solo_consulta')) as triggers_debe_ser_2,
  (select count(*) from public.confirmaciones_aviso) as confirmaciones_hasta_ahora;
