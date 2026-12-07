create or replace function public.get_coaching_people_dashboard(
  p_start_date date default null,
  p_end_date date default null,
  p_depo text default null,
  p_coaching_type text default null,
  p_search text default null
)
returns jsonb language sql stable security invoker set search_path = public
as $$
with filtered as materialized (
  select id, coaching_date, depo, coaching_type, outlet_name, outlet_code,
    outlet_type, target, start_selling, indicators, notes,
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
),
person_base as (
  select distinct coaching_type, person_key, person_name, role_name
  from filtered where person_name is not null and person_key is not null
),
eligible_people as (
  select pb.* from person_base pb
  where p_search is null or pb.person_name ilike '%' || p_search || '%'
    or pb.person_key ilike '%' || p_search || '%'
    or exists (
      select 1 from filtered f
      where f.coaching_type=pb.coaching_type and f.person_key=pb.person_key
        and f.person_name=pb.person_name and f.role_name is not distinct from pb.role_name
        and (f.outlet_name ilike '%' || p_search || '%' or coalesce(f.outlet_code,'') ilike '%' || p_search || '%')
    )
),
person_indicators as (
  select f.coaching_type,f.person_key,f.person_name,f.role_name,v.key,v.label,
    avg(nullif(f.indicators->>v.key,'')::numeric) as average_value
  from filtered f join eligible_people ep using (coaching_type,person_key,person_name,role_name)
  cross join lateral (values
    ('display','Display'),('pop','POP'),('ada','Ada'),('scan','Scan'),
    ('hub_baik','Hub Baik'),('check','Check'),('pajang','Pajang'),
    ('promo','Promo'),('all','All'),('ho','HO'),('active','Active'),
    ('confirm','Confirm'),('sl_under_2_minutes','SL < 2 Menit'),('vs_target','Vs Target')
  ) as v(key,label)
  group by f.coaching_type,f.person_key,f.person_name,f.role_name,v.key,v.label
),
person_scores as (
  select coaching_type,person_key,person_name,role_name,sum(average_value) as total_score,
    jsonb_agg(jsonb_build_object('key',key,'label',label,
      'average',round(coalesce(average_value,0),3),
      'rate',round(coalesce(average_value,0)*100,1)) order by label) as indicators
  from person_indicators group by coaching_type,person_key,person_name,role_name
),
person_stats as (
  select f.coaching_type,f.person_key,f.person_name,f.role_name,count(*)::integer as visits,
    coalesce(sum(f.target),0)::numeric(18,2) as total_target,
    max(f.coaching_date) as latest_date,string_agg(distinct f.depo,', ' order by f.depo) as depots
  from filtered f join eligible_people ep using (coaching_type,person_key,person_name,role_name)
  group by f.coaching_type,f.person_key,f.person_name,f.role_name
),
outlet_history as (
  select f.coaching_type,f.person_key,f.person_name,f.role_name,f.outlet_name,
    count(*)::integer as visits,max(f.coaching_date) as latest_date,
    jsonb_agg(jsonb_build_object('id',f.id,'date',f.coaching_date,'depo',f.depo,
      'outlet_code',f.outlet_code,'outlet_type',f.outlet_type,'target',f.target,
      'start_selling',f.start_selling,'notes',f.notes) order by f.coaching_date desc,f.id) as records
  from filtered f join eligible_people ep using (coaching_type,person_key,person_name,role_name)
  group by f.coaching_type,f.person_key,f.person_name,f.role_name,f.outlet_name
),
outlets as (
  select coaching_type,person_key,person_name,role_name,
    jsonb_agg(jsonb_build_object('outlet_name',outlet_name,'visits',visits,
      'latest_date',latest_date,'records',records) order by latest_date desc,outlet_name) as outlets
  from outlet_history group by coaching_type,person_key,person_name,role_name
),
people as (
  select s.coaching_type,s.person_key,s.person_name,s.role_name,s.visits,s.total_target,
    s.latest_date,s.depots,round(coalesce(ps.total_score,0),2) as total_score,
    case when coalesce(ps.total_score,0)>=12 then 'A'
         when coalesce(ps.total_score,0)>=9 then 'B' else 'C' end as grade,
    coalesce(ps.indicators,'[]'::jsonb) as indicators,coalesce(o.outlets,'[]'::jsonb) as outlets
  from person_stats s
  left join person_scores ps using (coaching_type,person_key,person_name,role_name)
  left join outlets o using (coaching_type,person_key,person_name,role_name)
)
select jsonb_build_object(
  'total_people',(select count(*)::integer from people),
  'total_records',(select count(*)::integer from filtered f join eligible_people ep using (coaching_type,person_key,person_name,role_name)),
  'people',coalesce((select jsonb_agg(jsonb_build_object(
    'coaching_type',coaching_type,'person_key',person_key,'person_name',person_name,
    'role_name',role_name,'visits',visits,'total_target',total_target,'latest_date',latest_date,
    'depots',depots,'total_score',total_score,'grade',grade,'indicators',indicators,'outlets',outlets
  ) order by case grade when 'A' then 1 when 'B' then 2 else 3 end,total_score desc,person_name)
  from people),'[]'::jsonb)
);
$$;
revoke all on function public.get_coaching_people_dashboard(date,date,text,text,text) from public,anon;
grant execute on function public.get_coaching_people_dashboard(date,date,text,text,text) to authenticated;
