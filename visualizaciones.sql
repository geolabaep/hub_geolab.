-- Ejecutar una sola vez en el proyecto Supabase del HUB GEOLab.
-- No modifica las tablas ni las políticas existentes.
begin;

create table if not exists public.geolab_visit_intervals (
  visitor_id uuid not null,
  interval_start timestamptz not null,
  visit_day date not null,
  primary key (visitor_id, interval_start)
);
create index if not exists geolab_visit_intervals_day_idx
  on public.geolab_visit_intervals (visit_day);
alter table public.geolab_visit_intervals enable row level security;
revoke all on table public.geolab_visit_intervals from public, anon, authenticated;

-- La fecha y el intervalo se determinan en el servidor.
-- Se acepta una visita por navegador e intervalo fijo de 30 minutos.
create or replace function public.geolab_record_visit(p_visitor_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
begin
  if p_visitor_id is null then return; end if;
  insert into public.geolab_visit_intervals (visitor_id, interval_start, visit_day)
  values (
    p_visitor_id,
    pg_catalog.date_bin('30 minutes'::interval, v_now, '2000-01-01 00:00:00+00'::timestamptz),
    pg_catalog.timezone('America/Asuncion', v_now)::date
  )
  on conflict (visitor_id, interval_start) do nothing;
end;
$$;

revoke all on function public.geolab_record_visit(uuid) from public, anon, authenticated;
grant execute on function public.geolab_record_visit(uuid) to anon, authenticated;

-- Solo devuelve métricas agrupadas. La comprobación del rol ocurre en la BD.
create or replace function public.geolab_visit_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := pg_catalog.timezone('America/Asuncion', pg_catalog.now())::date;
  v_result jsonb;
begin
  if auth.uid() is null or coalesce(public.geolab_role()::text, '') not in ('admin', 'member') then
    raise exception 'Acceso no autorizado' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'total', count(*),
    'unique_browsers', count(distinct visitor_id),
    'today', count(*) filter (where visit_day = v_today),
    'last_7_days', count(*) filter (where visit_day between v_today - 6 and v_today),
    'first_day', min(visit_day)
  )
  into v_result
  from public.geolab_visit_intervals;

  return v_result || pg_catalog.jsonb_build_object(
    'daily', (
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('day', d.day, 'visits', coalesce(a.visits, 0))
        order by d.day
      )
      from (
        select v_today - n as day from pg_catalog.generate_series(0, 6) as g(n)
      ) d
      left join (
        select visit_day, count(*) as visits
        from public.geolab_visit_intervals
        where visit_day between v_today - 6 and v_today
        group by visit_day
      ) a on a.visit_day = d.day
    )
  );
end;
$$;

revoke all on function public.geolab_visit_stats() from public, anon, authenticated;
grant execute on function public.geolab_visit_stats() to authenticated;

commit;
