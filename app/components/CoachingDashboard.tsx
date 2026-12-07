"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type PersonIndicator = { key: string; label: string; average: number; rate: number };
type Person = {
  coaching_type: string;
  person_key: string;
  person_name: string;
  role_name: string | null;
  visits: number;
  total_target: number;
  latest_date: string | null;
  depots: string | null;
  total_score: number;
  grade: "A" | "B" | "C";
  indicators: PersonIndicator[];
  outlets: OutletHistory[];
};
type OutletRecord = {
  id: string;
  date: string;
  depo: string;
  outlet_code: string | null;
  outlet_type: string | null;
  target: number;
  start_selling: string;
  notes: string | null;
};
type OutletHistory = {
  outlet_name: string;
  visits: number;
  latest_date: string;
  records: OutletRecord[];
};
type DashboardData = { total_people: number; total_records: number; people: Person[] };

const TYPES = ["BH", "SAC", "Salesman"];
const count = (n: number) => new Intl.NumberFormat("id-ID").format(n || 0);
const money = (n: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(n || 0);
const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const shift = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function CoachingDashboard({
  supabase, depots, onLogout
}: { supabase: SupabaseClient; depots: string[]; onLogout: () => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [start, setStart] = useState(shift(29));
  const [end, setEnd] = useState(today());
  const [depo, setDepo] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(async () => {
      try {
        const { data: result, error: requestError } = await supabase.rpc(
          "get_coaching_people_dashboard",
          {
            p_start_date: start || null,
            p_end_date: end || null,
            p_depo: depo || null,
            p_coaching_type: type || null,
            p_search: search.trim() || null
          }
        );
        if (!alive) return;
        if (requestError) {
          setError(requestError.message);
          setData(null);
        } else {
          setData(result as DashboardData);
        }
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : "Gagal mengambil data dashboard.");
          setData(null);
        }
      } finally {
        if (alive) setLoading(false);
      }
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [supabase, start, end, depo, type, search, refresh]);

  function period(days: number) {
    setStart(shift(days - 1));
    setEnd(today());
  }

  const people = data?.people || [];
  const gradeCounts = people.reduce(
    (acc, person) => ({ ...acc, [person.grade]: acc[person.grade] + 1 }),
    { A: 0, B: 0, C: 0 }
  );

  return (
    <section className="coaching-dashboard">
      <header className="dashboard-heading">
        <div>
          <p className="section-overline">SALES PERFORMANCE</p>
          <h2>Dashboard Coaching</h2>
          <p>Grade dan rata-rata indikator untuk setiap BH, SAC, dan Salesman.</p>
        </div>
        <button className="logout-button" onClick={onLogout}>Keluar</button>
      </header>

      <div className="dashboard-filters">
        <div className="period-choices">
          <button className={start === shift(6) ? "selected" : ""} onClick={() => period(7)}>7 Hari</button>
          <button className={start === shift(29) ? "selected" : ""} onClick={() => period(30)}>30 Hari</button>
          <button className={start === shift(89) ? "selected" : ""} onClick={() => period(90)}>90 Hari</button>
          <button className={!start && !end ? "selected" : ""} onClick={() => { setStart(""); setEnd(""); }}>Semua</button>
        </div>
        <label>Dari<input type="date" value={start} max={end || undefined} onChange={e => setStart(e.target.value)} /></label>
        <label>Sampai<input type="date" value={end} min={start || undefined} max={today()} onChange={e => setEnd(e.target.value)} /></label>
        <select aria-label="Filter depo" value={depo} onChange={e => setDepo(e.target.value)}>
          <option value="">Semua depo</option>
          {depots.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <select aria-label="Filter tipe coaching" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Semua tipe</option>
          {TYPES.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <input
          className="people-search"
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cari nama / ID / outlet..."
          aria-label="Cari nama, ID, atau outlet"
        />
        <button className="dashboard-refresh" onClick={() => setRefresh(v => v + 1)} disabled={loading}>↻ Refresh</button>
      </div>

      {error ? <div className="status error" role="alert">{error}<p>Pastikan login admin aktif dan fungsi dashboard tersedia.</p></div> : null}
      {loading ? <div className="dashboard-loading">Memuat penilaian per orang...</div> : null}
      {!loading && data ? (
        <>
          <div className="dashboard-kpis people-kpis">
            <article className="kpi-card"><span>Total Orang</span><strong>{count(data.total_people)}</strong><small>BH, SAC, dan Salesman</small></article>
            <article className="kpi-card"><span>Total Kunjungan</span><strong>{count(data.total_records)}</strong><small>Record sesuai filter</small></article>
            <article className="kpi-card"><span>Grade A</span><strong>{count(gradeCounts.A)}</strong><small>Skor 12–14</small></article>
            <article className="kpi-card"><span>Grade B</span><strong>{count(gradeCounts.B)}</strong><small>Skor 9 hingga kurang dari 12</small></article>
            <article className="kpi-card"><span>Grade C</span><strong>{count(gradeCounts.C)}</strong><small>Skor di bawah 9</small></article>
          </div>

          <div className="people-list-heading">
            <div><h3>Penilaian Per Orang</h3><p>Skor merupakan jumlah rata-rata 14 indikator dari seluruh kunjungan dalam filter aktif.</p></div>
            <span>{count(people.length)} orang</span>
          </div>

          {people.length ? (
            <div className="people-list">
              {people.map(person => (
                <details className="person-card" key={person.coaching_type + ":" + person.person_key}>
                  <summary>
                    <div className="person-identity">
                      <strong>{person.person_name}</strong>
                      <span>{person.coaching_type}{person.role_name && person.role_name !== person.coaching_type ? " · " + person.role_name : ""}</span>
                      <small>{person.depots || "Depo tidak tersedia"} · {count(person.visits)} kunjungan</small>
                    </div>
                    <div className="person-score">
                      <span className={"grade-pill grade-" + person.grade.toLowerCase()}>Grade {person.grade}</span>
                      <strong>{Number(person.total_score).toFixed(2)} <small>/ 14</small></strong>
                    </div>
                  </summary>
                  <div className="person-detail">
                    <div className="person-meta">
                      <span>Target: <strong>{money(person.total_target)}</strong></span>
                      <span>Coaching terakhir: <strong>{person.latest_date || "—"}</strong></span>
                    </div>
                    <div className="person-indicators">
                      {person.indicators.map(indicator => (
                        <div className="person-indicator" key={indicator.key}>
                          <div><span>{indicator.label}</span><strong>{Number(indicator.average).toFixed(2)}</strong></div>
                          <div className="breakdown-track"><span style={{ width: Math.max(0, Math.min(100, indicator.rate)) + "%" }} /></div>
                        </div>
                      ))}
                    </div>
                    <section className="outlet-notes-section" aria-label={`Catatan per outlet ${person.person_name}`}>
                      <div className="outlet-notes-heading">
                        <h4>Catatan per Outlet</h4>
                        <span>{count(person.outlets?.length || 0)} outlet · {count(person.visits)} kunjungan</span>
                      </div>
                      {person.outlets?.length ? (
                        <div className="outlet-history-list">
                          {person.outlets.map(outlet => (
                            <details className="outlet-history-card" key={outlet.outlet_name}>
                              <summary>
                                <div>
                                  <strong>{outlet.outlet_name}</strong>
                                  <small>{count(outlet.visits)} kunjungan · Terakhir {outlet.latest_date || "—"}</small>
                                </div>
                                <span>Lihat catatan⌄</span>
                              </summary>
                              <div className="outlet-record-list">
                                {outlet.records?.length ? outlet.records.map(record => (
                                  <article className="outlet-record" key={record.id}>
                                    <div className="outlet-record-meta">
                                      <strong>{record.date || "Tanggal tidak tersedia"}</strong>
                                      <span>{record.depo || "Depo —"}{record.outlet_type ? " · " + record.outlet_type : ""}</span>
                                      <span>Target: {money(Number(record.target) || 0)}</span>
                                    </div>
                                    {record.outlet_code ? <div className="outlet-record-meta"><span>Kode outlet: {record.outlet_code}</span></div> : null}
                                    <p>{record.notes?.trim() || "Tidak ada catatan untuk kunjungan ini."}</p>
                                  </article>
                                )) : <p className="chart-empty">Belum ada riwayat kunjungan untuk outlet ini.</p>}
                              </div>
                            </details>
                          ))}
                        </div>
                      ) : <p className="chart-empty">Data catatan per outlet belum tersedia dari server.</p>}
                    </section>
                  </div>
                </details>
              ))}
            </div>
          ) : <p className="chart-empty">Tidak ada data orang pada filter yang dipilih.</p>}
          <p className="dashboard-footnote">Grade A: 12–14 · Grade B: 9 hingga kurang dari 12 · Grade C: di bawah 9. Nilai setiap indikator adalah rata-rata nilai 0–1 dari seluruh kunjungan orang tersebut.</p>
        </>
      ) : null}
    </section>
  );
}
