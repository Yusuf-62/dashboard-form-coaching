create or replace function public.get_coaching_dashboard(
  p_start_date date default null,
  p_end_date date default null,
  p_depo text default null,
  p_coaching_type text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with filtered as materialized (
  select coaching_date, depo, coaching_type, target, indicators
  from public.coaching_entries
  where (select auth.uid()) = '610ff81f-7f23-4230-b9e1-834fd2162c35'::uuid
    and (p_start_date is null or coaching_date >= p_start_date)
    and (p_end_date is null or coaching_date <= p_end_date)
    and (p_depo is null or depo = p_depo)
    and (p_coaching_type is null or coaching_type = p_coaching_type)
),
summary as (
  select count(*)::integer as total_records,
    coalesce(sum(target),0)::numeric(18,2) as total_target,
    coalesce(avg(target),0)::numeric(18,2) as average_target,
    coalesce(avg((
      coalesce((indicators->>'display')::numeric,0)+coalesce((indicators->>'pop')::numeric,0)+
      coalesce((indicators->>'ada')::numeric,0)+coalesce((indicators->>'scan')::numeric,0)+
      coalesce((indicators->>'hub_baik')::numeric,0)+coalesce((indicators->>'check')::numeric,0)+
      coalesce((indicators->>'pajang')::numeric,0)+coalesce((indicators->>'promo')::numeric,0)+
      coalesce((indicators->>'all')::numeric,0)+coalesce((indicators->>'ho')::numeric,0)+
      coalesce((indicators->>'active')::numeric,0)+coalesce((indicators->>'confirm')::numeric,0)+
      coalesce((indicators->>'sl_under_2_minutes')::numeric,0)+coalesce((indicators->>'vs_target')::numeric,0)
    )/14.0)*100,0)::numeric(6,2) as average_indicator_score,
    count(*) filter(where coalesce((indicators->>'vs_target')::integer,0)=1)::integer as vs_target_count
  from filtered
),
trend as (
  select coaching_date as date,count(*)::integer as total,coalesce(sum(target),0)::numeric(18,2) as target
  from filtered group by coaching_date
),
depots as (
  select depo,count(*)::integer as total,coalesce(sum(target),0)::numeric(18,2) as target
  from filtered group by depo
),
types as (
  select coalesce(coaching_type,'Tidak diisi') as coaching_type,count(*)::integer as total
  from filtered group by coaching_type
),
indicators as (
  select key,label,
    count(*) filter(where coalesce((f.indicators->>key)::integer,0)=1)::integer as achieved,
    count(*)::integer as total
  from filtered f
  cross join (values
    ('display','Display'),('pop','POP'),('ada','Ada'),('scan','Scan'),('hub_baik','Hub Baik'),
    ('check','Check'),('pajang','Pajang'),('promo','Promo'),('all','All'),('ho','HO'),
    ('active','Active'),('confirm','Confirm'),('sl_under_2_minutes','SL < 2 Menit'),('vs_target','Vs Target')
  ) as v(key,label)
  group by key,label
)
select jsonb_build_object(
  'kpis',(select to_jsonb(summary) from summary),
  'trend',coalesce((select jsonb_agg(to_jsonb(t) order by date) from trend t),'[]'::jsonb),
  'by_depo',coalesce((select jsonb_agg(to_jsonb(d) order by total desc,depo) from depots d),'[]'::jsonb),
  'by_type',coalesce((select jsonb_agg(to_jsonb(t) order by total desc,coaching_type) from types t),'[]'::jsonb),
  'indicators',coalesce((select jsonb_agg(jsonb_build_object('key',key,'label',label,'achieved',achieved,'total',total,'rate',case when total=0 then 0 else round(achieved*100.0/total,1) end) order by achieved desc,label) from indicators),'[]'::jsonb)
);
$$;
revoke all on function public.get_coaching_dashboard(date,date,text,text) from public, anon;
grant execute on function public.get_coaching_dashboard(date,date,text,text) to authenticated;