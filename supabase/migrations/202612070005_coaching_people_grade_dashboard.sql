create or replace function public.get_coaching_people_dashboard(
  p_start_date date default null,
  p_end_date date default null,
  p_depo text default null,
  p_coaching_type text default null,
  p_search text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with filtered as materialized (
  select
    id, coaching_date, depo, coaching_type, outlet_name, target, indicators,
    coalesce(nullif(trim(bh_name), ''), nullif(trim(sac_name), ''), nullif(trim(salesman_name), '')) as person_name,
    coalesce(nullif(trim(sac_id), ''), nullif(trim(salesman_id), ''),
      coalesce(nullif(trim(bh_name), ''), nullif(trim(sac_name), ''), nullif(trim(salesman_name), ''))) as person_key,
    coalesce(nullif(trim(sac_type), ''), nullif(trim(salesman_type), ''),
      case when coaching_type = 'BH' then 'BH' else coaching_type end) as role_name
  from public.coaching_entries
  where (select auth.uid()) = '610ff81f-7f23-4230-b9e1-834fd2162c35'::uuid
    and (p_start_date is null or coaching_date >= p_start_date)
    and (p_end_date is null or coaching_date <= p_end_date)
    and (p_depo is null or depo = p_depo)
    and (p_coaching_type is null or coaching_type = p_coaching_type)
    and (
      p_search is null or
      coalesce(bh_name, sac_name, salesman_name, '') ilike '%' || p_search || '%' or
      coalesce(sac_id, salesman_id, '') ilike '%' || p_search || '%' or
      outlet_name ilike '%' || p_search || '%'
    )
),
person_indicators as (
  select
    f.coaching_type, f.person_key, f.person_name, f.role_name,
    v.key, v.label,
    avg(nullif(f.indicators->>v.key, '')::numeric) as average_value
  from filtered f
  cross join lateral (values
    ('display','Display'),('pop','POP'),('ada','Ada'),('scan','Scan'),
    ('hub_baik','Hub Baik'),('check','Check'),('pajang','Pajang'),
    ('promo','Promo'),('all','All'),('ho','HO'),('active','Active'),
    ('confirm','Confirm'),('sl_under_2_minutes','SL < 2 Menit'),('vs_target','Vs Target')
  ) as v(key,label)
  where f.person_name is not null and f.person_key is not null
  group by f.coaching_type, f.person_key, f.person_name, f.role_name, v.key, v.label
),
person_scores as (
  select
    coaching_type, person_key, person_name, role_name,
    sum(average_value) as total_score,
    jsonb_agg(jsonb_build_object(
      'key', key, 'label', label,
      'average', round(coalesce(average_value,0),3),
      'rate', round(coalesce(average_value,0)*100,1)
    ) order by label) as indicators
  from person_indicators
  group by coaching_type, person_key, person_name, role_name
),
person_stats as (
  select
    coaching_type, person_key, person_name, role_name,
    count(*)::integer as visits,
    coalesce(sum(target),0)::numeric(18,2) as total_target,
    max(coaching_date) as latest_date,
    string_agg(distinct depo, ', ' order by depo) as depots
  from filtered
  where person_name is not null and person_key is not null
  group by coaching_type, person_key, person_name, role_name
),
people as (
  select
    s.coaching_type, s.person_key, s.person_name, s.role_name,
    s.visits, s.total_target, s.latest_date, s.depots,
    round(coalesce(ps.total_score,0),2) as total_score,
    case when coalesce(ps.total_score,0) >= 12 then 'A'
         when coalesce(ps.total_score,0) >= 9 then 'B'
         else 'C' end as grade,
    coalesce(ps.indicators,'[]'::jsonb) as indicators
  from person_stats s
  left join person_scores ps using (coaching_type,person_key,person_name,role_name)
)
select jsonb_build_object(
  'total_people',(select count(*)::integer from people),
  'total_records',(select count(*)::integer from filtered),
  'people',coalesce((
    select jsonb_agg(jsonb_build_object(
      'coaching_type',coaching_type,'person_key',person_key,
      'person_name',person_name,'role_name',role_name,
      'visits',visits,'total_target',total_target,'latest_date',latest_date,
      'depots',depots,'total_score',total_score,'grade',grade,'indicators',indicators
    ) order by case grade when 'A' then 1 when 'B' then 2 else 3 end, total_score desc, person_name)
    from people
  ),'[]'::jsonb)
);
$$;
revoke all on function public.get_coaching_people_dashboard(date,date,text,text,text) from public, anon;
grant execute on function public.get_coaching_people_dashboard(date,date,text,text,text) to authenticated;
