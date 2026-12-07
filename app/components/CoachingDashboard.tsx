"use client";
import {useEffect,useMemo,useState} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
type Kpis={total_records:number;total_target:number;average_target:number;average_indicator_score:number;vs_target_count:number};
type Trend={date:string;total:number;target:number};
type Depot={depo:string;total:number;target:number};
type CoachingType={coaching_type:string;total:number};
type Indicator={key:string;label:string;achieved:number;total:number;rate:number};
type DashboardData={kpis:Kpis;trend:Trend[];by_depo:Depot[];by_type:CoachingType[];indicators:Indicator[]};
const TYPES=["BH","SAC","Salesman"];
const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n||0);
const count=(n:number)=>new Intl.NumberFormat("id-ID").format(n||0);
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const shift=(days:number)=>{const d=new Date();d.setDate(d.getDate()-days);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
export default function CoachingDashboard({supabase,depots,onLogout}:{supabase:SupabaseClient;depots:string[];onLogout:()=>void}){
const [data,setData]=useState<DashboardData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
const [start,setStart]=useState(shift(29)),[end,setEnd]=useState(today()),[depo,setDepo]=useState(""),[type,setType]=useState("");
const [refresh,setRefresh]=useState(0);
useEffect(()=>{let alive=true;setLoading(true);setError("");
async function fetchDashboard(){try{
const {data:result,error:e}=await supabase.rpc("get_coaching_dashboard",{p_start_date:start||null,p_end_date:end||null,p_depo:depo||null,p_coaching_type:type||null});
if(!alive)return;if(e){setError(e.message);setData(null)}else setData(result as DashboardData);
}catch(e){if(alive){setError(e instanceof Error?e.message:"Gagal mengambil ringkasan dashboard.");setData(null)}}
finally{if(alive)setLoading(false)}}
void fetchDashboard();
return()=>{alive=false};
},[supabase,start,end,depo,type,refresh]);
const trend=useMemo(()=>data?.trend.slice(-14)||[],[data]);
const maxTrend=Math.max(1,...trend.map(x=>x.total));
const maxDepot=Math.max(1,...(data?.by_depo||[]).map(x=>x.total));
const totalIndicator=useMemo(()=>data?.indicators.reduce((a,b)=>a+b.achieved,0)||0,[data]);
function period(days:number){setStart(shift(days-1));setEnd(today())}
return <section className="coaching-dashboard">
<header className="dashboard-heading"><div><p className="section-overline">ANALYTICS & PERFORMANCE</p><h2>Dashboard Coaching</h2><p>Ringkasan performa kunjungan dan pencapaian indikator coaching.</p></div><button className="logout-button" onClick={onLogout}>Keluar</button></header>
<div className="dashboard-filters">
<div className="period-choices"><button className={start===shift(6)?"selected":""} onClick={()=>period(7)}>7 Hari</button><button className={start===shift(29)?"selected":""} onClick={()=>period(30)}>30 Hari</button><button className={start===shift(89)?"selected":""} onClick={()=>period(90)}>90 Hari</button></div>
<label>Dari<input type="date" value={start} max={end} onChange={e=>setStart(e.target.value)}/></label><label>Sampai<input type="date" value={end} min={start} max={today()} onChange={e=>setEnd(e.target.value)}/></label>
<select aria-label="Filter depo dashboard" value={depo} onChange={e=>setDepo(e.target.value)}><option value="">Semua depo</option>{depots.map(x=><option key={x}>{x}</option>)}</select>
<select aria-label="Filter tipe coaching dashboard" value={type} onChange={e=>setType(e.target.value)}><option value="">Semua tipe</option>{TYPES.map(x=><option key={x}>{x}</option>)}</select>
<button className="dashboard-refresh" onClick={()=>setRefresh(v=>v+1)} disabled={loading}>↻ Refresh</button>
</div>
{error?<div className="status error" role="alert">{error}<p>Pastikan akun admin masih aktif dan fungsi analitik sudah tersedia.</p></div>:null}
{loading?<div className="dashboard-loading">Memuat analitik coaching...</div>:data?<>
<div className="dashboard-kpis">
<article className="kpi-card"><span>Total Coaching</span><strong>{count(data.kpis.total_records)}</strong><small>Record pada filter aktif</small></article>
<article className="kpi-card"><span>Total Target</span><strong>{money(data.kpis.total_target)}</strong><small>Akumulasi nilai target</small></article>
<article className="kpi-card"><span>Rata-rata Target</span><strong>{money(data.kpis.average_target)}</strong><small>Target per coaching</small></article>
<article className="kpi-card"><span>Skor Indikator</span><strong>{Number(data.kpis.average_indicator_score||0).toFixed(1)}%</strong><small>Rata-rata 14 indikator</small></article>
<article className="kpi-card"><span>Vs Target</span><strong>{count(data.kpis.vs_target_count)}</strong><small>{data.kpis.total_records?((data.kpis.vs_target_count/data.kpis.total_records)*100).toFixed(1):"0.0"}% coaching bernilai 1</small></article>
</div>
<div className="dashboard-grid">
<section className="dashboard-panel trend-panel"><div className="panel-heading"><div><h3>Tren Coaching</h3><p>Jumlah record per tanggal · 14 tanggal terakhir yang memiliki data</p></div><strong>{count(data.kpis.total_records)} total</strong></div>
{trend.length?<div className="trend-chart">{trend.map(x=><div className="trend-column" key={x.date} title={x.date+": "+x.total+" coaching"}><strong>{x.total}</strong><div className="trend-bar-track"><span style={{height:(x.total/maxTrend*100)+"%"}}/></div><small>{new Date(x.date+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short"})}</small></div>)}</div>:<p className="chart-empty">Belum ada data pada periode ini.</p>}</section>
<section className="dashboard-panel"><div className="panel-heading"><div><h3>Komposisi Coaching</h3><p>Berdasarkan kategori</p></div></div>
{data.by_type.length?<div className="type-breakdown">{data.by_type.map(x=><div key={x.coaching_type}><div className="breakdown-label"><span>{x.coaching_type}</span><strong>{count(x.total)} · {data.kpis.total_records?(x.total/data.kpis.total_records*100).toFixed(1):"0"}%</strong></div><div className="breakdown-track"><span style={{width:(x.total/Math.max(1,data.kpis.total_records)*100)+"%"}}/></div></div>)}</div>:<p className="chart-empty">Belum ada data.</p>}</section>
<section className="dashboard-panel depot-panel"><div className="panel-heading"><div><h3>Performa per Depo</h3><p>Jumlah coaching dan akumulasi target</p></div></div>
{data.by_depo.length?<div className="depot-chart">{data.by_depo.map(x=><div className="depot-row" key={x.depo}><div className="depot-row-head"><strong>{x.depo}</strong><span>{count(x.total)} coaching · {money(x.target)}</span></div><div className="breakdown-track"><span style={{width:(x.total/maxDepot*100)+"%"}}/></div></div>)}</div>:<p className="chart-empty">Belum ada data.</p>}</section>
<section className="dashboard-panel indicator-panel"><div className="panel-heading"><div><h3>Pencapaian 14 Indikator</h3><p>{count(totalIndicator)} indikator bernilai 1 dari {count(data.kpis.total_records*14)} evaluasi</p></div></div>
{data.indicators.length?<div className="indicator-rates">{data.indicators.map(x=><div className="indicator-rate" key={x.key}><div><span>{x.label}</span><strong>{Number(x.rate).toFixed(1)}%</strong></div><div className="breakdown-track"><span style={{width:x.rate+"%"}}/></div><small>{count(x.achieved)} / {count(x.total)} coaching</small></div>)}</div>:<p className="chart-empty">Belum ada data.</p>}</section>
</div>
<div className="dashboard-footnote">Seluruh ringkasan mengikuti filter periode, depo, dan tipe coaching. Skor indikator dihitung sebagai persentase nilai 1 dari 14 indikator pada seluruh record.</div>
</>:null}
</section>
}