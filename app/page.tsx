"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const DEPOTS = [
  "Depo Balikpapan",
  "Depo Banjarmasin",
  "Depo Barabai",
  "Depo Batulicin",
  "Depo Grogot",
  "Depo Kutai Kartanegara",
  "Depo Palangkaraya",
  "Depo Pangkalanbun",
  "Depo Samarinda",
  "Depo Sampit",
  "Depo Sangatta",
  "Depo Tanjung",
  "SP Barito Kuala"
];

const COACHING_TYPES = ["BH", "SAC", "Salesman"];
const SAC_TYPES = ["SAC Arjuna", "SAC BIMA", "SAC Yudistira", "SAC MT"];
const SALESMAN_TYPES = [
  "Sales Representative Wholesaler Arjuna",
  "Sales Representative Wholesaler Bima",
  "Sales Representative Retailer Arjuna",
  "Sales Representative Retailer Bima",
  "Sales Representative Retailer Yudistira",
  "Sales Executive Modern Trade"
];
const OUTLET_TYPES = ["Retail", "Grosir", "MTI"];

const INDICATORS = [
  { key: "display", label: "Display", group: "March" },
  { key: "pop", label: "POP", group: "March" },
  { key: "ada", label: "Ada", group: "Bar Code" },
  { key: "scan", label: "Scan", group: "Bar Code" },
  { key: "hub_baik", label: "Hub Baik", group: "Kualitas Kunjungan" },
  { key: "check", label: "Check", group: "Stock Toko" },
  { key: "pajang", label: "Pajang", group: "Stock Toko" },
  { key: "promo", label: "Promo", group: "Presentasi Penjualan" },
  { key: "all", label: "All", group: "Presentasi Penjualan" },
  { key: "ho", label: "HO", group: "Presentasi Penjualan" },
  { key: "active", label: "Active", group: "Closing Sales" },
  { key: "confirm", label: "Confirm", group: "Closing Sales" },
  { key: "sl_under_2_minutes", label: "SL < 2 Menit", group: "Lain-Lain" },
  { key: "vs_target", label: "Vs Target", group: "Lain-Lain" }
] as const;

type IndicatorKey = (typeof INDICATORS)[number]["key"];
type Indicators = Record<IndicatorKey, "1" | "0" | "">;

type FormState = {
  coaching_date: string;
  depo: string;
  depo_other: string;
  coaching_type: string;
  bh_name: string;
  sac_name: string;
  sac_id: string;
  sac_type: string;
  sac_type_other: string;
  salesman_name: string;
  salesman_id: string;
  salesman_type: string;
  salesman_type_other: string;
  outlet_name: string;
  outlet_code: string;
  outlet_type: string;
  outlet_type_other: string;
  target: string;
  start_selling: string;
  notes: string;
  website_url: string;
};

const emptyIndicators = (): Indicators => ({
  display: "", pop: "", ada: "", scan: "", hub_baik: "", check: "", pajang: "",
  promo: "", all: "", ho: "", active: "", confirm: "", sl_under_2_minutes: "", vs_target: ""
});

const initialForm: FormState = {
  coaching_date: new Date().toLocaleDateString("en-CA"),
  depo: "",
  depo_other: "",
  coaching_type: "",
  bh_name: "",
  sac_name: "",
  sac_id: "",
  sac_type: "",
  sac_type_other: "",
  salesman_name: "",
  salesman_id: "",
  salesman_type: "",
  salesman_type_other: "",
  outlet_name: "",
  outlet_code: "",
  outlet_type: "",
  outlet_type_other: "",
  target: "",
  start_selling: "",
  notes: "",
  website_url: ""
};

let supabaseClient: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!supabaseClient) supabaseClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  return supabaseClient;
}

function Field({
  label,
  required,
  hint,
  children
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label className="field-label">
        {label}{required ? <span className="required"> *</span> : null}
      </label>
      {hint ? <p className="field-hint">{hint}</p> : null}
      {children}
    </div>
  );
}

function SelectField({
  value,
  onChange,
  options,
  placeholder = "Pilih jawaban",
  required
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <select value={value} required={required} onChange={(event) => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((option) => <option value={option} key={option}>{option}</option>)}
      <option value="__other__">Other</option>
    </select>
  );
}

function OtherInput({
  selected,
  value,
  onChange,
  placeholder = "Masukkan pilihan lain"
}: {
  selected: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  if (selected !== "__other__") return null;
  return (
    <input
      className="other-input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      required
      maxLength={120}
    />
  );
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<"form" | "data" | "dashboard">("form");
  const [form, setForm] = useState<FormState>(initialForm);
  const [indicators, setIndicators] = useState<Indicators>(emptyIndicators());
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  const supabaseReady = useMemo(() => Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ), []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) { setAuthReady(true); return; }
    let active = true;
    client.auth.getSession().then(async ({ data }) => {
      const allowed = data.session?.user.id === "610ff81f-7f23-4230-b9e1-834fd2162c35";
      if (data.session && !allowed) await client.auth.signOut();
      if (active) { setIsAdmin(allowed); setAuthReady(true); }
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (active) setIsAdmin(session?.user.id === "610ff81f-7f23-4230-b9e1-834fd2162c35");
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginError("");
    if (loginId.trim().toLowerCase() !== "admin") { setLoginError("ID atau password tidak valid."); return; }
    const client = getSupabaseClient();
    if (!client) { setLoginError("Koneksi database belum tersedia."); return; }
    setLoginBusy(true);
    try {
      const { data, error } = await client.auth.signInWithPassword({ email: "rh.kal@coaching.invalid", password: loginPassword });
      if (error || data.user?.id !== "610ff81f-7f23-4230-b9e1-834fd2162c35") {
        await client.auth.signOut(); setLoginError("ID atau password tidak valid."); return;
      }
      setIsAdmin(true); setLoginPassword("");
    } catch { setLoginError("Login gagal. Periksa koneksi lalu coba kembali."); }
    finally { setLoginBusy(false); }
  }

  async function handleLogout() {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    setIsAdmin(false); setActiveTab("form");
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateIndicator(key: IndicatorKey, value: "1" | "0") {
    setIndicators((current) => ({ ...current, [key]: value }));
  }

  function getOption(selected: string, other: string) {
    return selected === "__other__" ? other.trim() : selected;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    // Honeypot field: normal visitors never see or fill this field.
    if (form.website_url.trim()) {
      setStatus({ type: "success", message: "Data coaching berhasil dikirim." });
      return;
    }

    if (INDICATORS.some((item) => indicators[item.key] === "")) {
      setStatus({ type: "error", message: "Lengkapi seluruh 14 indikator penilaian." });
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setStatus({
        type: "error",
        message: "Database belum terhubung. Konfigurasi Supabase diperlukan sebelum data dapat disimpan."
      });
      return;
    }

    const depo = getOption(form.depo, form.depo_other);
    const sacType = getOption(form.sac_type, form.sac_type_other);
    const salesmanType = getOption(form.salesman_type, form.salesman_type_other);
    const outletType = getOption(form.outlet_type, form.outlet_type_other);

    setSubmitting(true);
    try {
      const payload = {
        coaching_date: form.coaching_date,
        depo,
        coaching_type: form.coaching_type || null,
        bh_name: form.coaching_type === "BH" ? form.bh_name.trim() : null,
        sac_name: form.coaching_type === "SAC" ? form.sac_name.trim() : null,
        sac_id: form.coaching_type === "SAC" ? (form.sac_id.trim() || null) : null,
        sac_type: form.coaching_type === "SAC" ? sacType : null,
        salesman_name: form.coaching_type === "Salesman" ? form.salesman_name.trim() : null,
        salesman_id: form.coaching_type === "Salesman" ? (form.salesman_id.trim() || null) : null,
        salesman_type: form.coaching_type === "Salesman" ? (salesmanType || null) : null,
        outlet_name: form.outlet_name.trim(),
        outlet_code: form.outlet_code.trim() || null,
        outlet_type: outletType || null,
        target: Number(form.target),
        start_selling: form.start_selling,
        indicators: Object.fromEntries(
          Object.entries(indicators).map(([key, value]) => [key, Number(value)])
        ),
        notes: form.notes.trim() || null
      };

      const { error } = await client.from("coaching_entries").insert(payload);
      if (error) throw error;

      setStatus({ type: "success", message: "Data coaching berhasil disimpan." });
      setForm({ ...initialForm, coaching_date: new Date().toLocaleDateString("en-CA") });
      setIndicators(emptyIndicators());
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan data.";
      setStatus({ type: "error", message });
    } finally {
      setSubmitting(false);
    }
  }

  const indicatorGroups = useMemo(() => {
    return [...new Set(INDICATORS.map((item) => item.group))].map((group) => ({
      name: group,
      items: INDICATORS.filter((item) => item.group === group)
    }));
  }, []);

  return (
    <main className="app-shell">
      <header className="hero">
        <div className="hero-topline">
          <div className="brand">
            <div className="brand-symbol">C</div>
            <div>
              <span className="eyebrow">SALES PERFORMANCE</span>
              <p className="brand-name">COACHING MANAGEMENT</p>
            </div>
          </div>
          <span className="region-chip">REGION KALIMANTAN</span>
        </div>
        <div className="hero-copy">
          <p className="hero-kicker">DIGITAL COACHING FORM</p>
          <h1>Form Coaching</h1>
          <p>Form khusus RH yang melakukan coaching pada SAC, BH, atau Salesman.</p>
        </div>
        <div className="hero-meta">
          <span><i className="live-dot" /> Form input kunjungan</span>
          <span>30 pertanyaan</span>
        </div>
      </header>

      <nav className="main-nav" aria-label="Navigasi utama">
        {([{ id: "form", label: "Form", icon: "＋" }, { id: "data", label: "Data", icon: "▤" }, { id: "dashboard", label: "Dashboard", icon: "▥" }] as const).map((item) => (
          <button key={item.id} type="button" className={"nav-item " + (activeTab === item.id ? "active" : "")} aria-current={activeTab === item.id ? "page" : undefined} onClick={() => setActiveTab(item.id)}>
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </button>
        ))}
      </nav>

      <section className="page-content">
        {activeTab === "form" ? (
          <>
        {status ? (
          <div className={"status " + status.type} role="status" aria-live="polite">
            <span className="status-icon">{status.type === "success" ? "✓" : status.type === "info" ? "i" : "!"}</span>
            <span>{status.message}</span>
          </div>
        ) : null}

        {!supabaseReady ? (
          <div className="setup-notice">
            <div className="notice-icon">i</div>
            <div>
              <strong>Database belum dikonfigurasi</strong>
              <p>Form dan validasi sudah tersedia. Pengiriman data akan aktif setelah project Supabase khusus Coaching dibuat dan environment variable dipasang di Vercel.</p>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <section className="form-section">
            <div className="section-heading">
              <div className="section-number">01</div>
              <div>
                <p className="section-overline">INFORMASI DASAR</p>
                <h2>Identitas Coaching</h2>
                <p>Informasi tanggal dan lokasi pelaksanaan coaching.</p>
              </div>
            </div>
            <div className="form-grid two-col">
              <Field label="Tanggal Coaching" required>
                <input type="date" value={form.coaching_date} onChange={(event) => update("coaching_date", event.target.value)} required />
              </Field>
              <Field label="Pilih Depo" required>
                <SelectField value={form.depo} onChange={(value) => update("depo", value)} options={DEPOTS} required />
                <OtherInput selected={form.depo} value={form.depo_other} onChange={(value) => update("depo_other", value)} />
              </Field>
            </div>
          </section>

          <section className="form-section">
            <div className="section-heading">
              <div className="section-number">02</div>
              <div>
                <p className="section-overline">JENIS COACHING</p>
                <h2>Siapa yang di-coaching?</h2>
                <p>Pilih kategori untuk menampilkan detail identitas yang sesuai.</p>
              </div>
            </div>
            <Field label="Tipe Coaching">
              <div className="choice-grid">
                {COACHING_TYPES.map((type) => (
                  <label className={"choice-card " + (form.coaching_type === type ? "selected" : "")} key={type}>
                    <input type="radio" name="coaching_type" value={type} checked={form.coaching_type === type} onChange={() => update("coaching_type", type)} />
                    <span className="choice-indicator" />
                    <span className="choice-title">{type}</span>
                    <span className="choice-description">{type === "BH" ? "Business Head" : type === "SAC" ? "Salesman Arjuna / Bima / Yudistira / MT" : "Salesman outlet"}</span>
                  </label>
                ))}
              </div>
            </Field>

            {form.coaching_type === "BH" ? (
              <div className="conditional-panel">
                <div className="conditional-title"><span className="mini-number">04</span><div><strong>Coaching BH</strong><small>Identitas Business Head</small></div></div>
                <Field label="Nama BH" required>
                  <input value={form.bh_name} onChange={(event) => update("bh_name", event.target.value)} placeholder="Masukkan nama BH" required maxLength={120} />
                </Field>
              </div>
            ) : null}

            {form.coaching_type === "SAC" ? (
              <div className="conditional-panel">
                <div className="conditional-title"><span className="mini-number">05–07</span><div><strong>Coaching SAC</strong><small>Identitas dan tipe SAC</small></div></div>
                <div className="form-grid two-col">
                  <Field label="Nama SAC" required>
                    <input value={form.sac_name} onChange={(event) => update("sac_name", event.target.value)} placeholder="Masukkan nama SAC" required maxLength={120} />
                  </Field>
                  <Field label="ID SAC" hint="Bisa di-skip">
                    <input inputMode="numeric" value={form.sac_id} onChange={(event) => update("sac_id", event.target.value.replace(/[^0-9]/g, ""))} placeholder="ID SAC (opsional)" maxLength={30} />
                  </Field>
                  <Field label="Tipe SAC" required>
                    <SelectField value={form.sac_type} onChange={(value) => update("sac_type", value)} options={SAC_TYPES} required />
                    <OtherInput selected={form.sac_type} value={form.sac_type_other} onChange={(value) => update("sac_type_other", value)} />
                  </Field>
                </div>
              </div>
            ) : null}

            {form.coaching_type === "Salesman" ? (
              <div className="conditional-panel">
                <div className="conditional-title"><span className="mini-number">08–10</span><div><strong>Coaching Salesman</strong><small>Identitas salesman</small></div></div>
                <div className="form-grid two-col">
                  <Field label="Nama" hint="Nama yang di-coaching" required>
                    <input value={form.salesman_name} onChange={(event) => update("salesman_name", event.target.value)} placeholder="Masukkan nama salesman" required maxLength={120} />
                  </Field>
                  <Field label="ID Salesman" hint="Jika ingat diisi, jika tidak lewati">
                    <input inputMode="numeric" value={form.salesman_id} onChange={(event) => update("salesman_id", event.target.value.replace(/[^0-9]/g, ""))} placeholder="ID Salesman (opsional)" maxLength={30} />
                  </Field>
                  <Field label="Tipe Salesman">
                    <SelectField value={form.salesman_type} onChange={(value) => update("salesman_type", value)} options={SALESMAN_TYPES} required={false} />
                    <OtherInput selected={form.salesman_type} value={form.salesman_type_other} onChange={(value) => update("salesman_type_other", value)} />
                  </Field>
                </div>
              </div>
            ) : null}
          </section>

          <section className="form-section">
            <div className="section-heading">
              <div className="section-number">03</div>
              <div>
                <p className="section-overline">DETAIL OUTLET</p>
                <h2>Informasi Kunjungan</h2>
                <p>Masukkan outlet, target, dan waktu mulai penjualan.</p>
              </div>
            </div>
            <div className="form-grid two-col">
              <Field label="Nama Outlet" required>
                <input value={form.outlet_name} onChange={(event) => update("outlet_name", event.target.value)} placeholder="Masukkan nama outlet" required maxLength={160} />
              </Field>
              <Field label="Kode Outlet" hint="Boleh diskip">
                <input inputMode="numeric" value={form.outlet_code} onChange={(event) => update("outlet_code", event.target.value.replace(/[^0-9]/g, ""))} placeholder="Kode outlet (opsional)" maxLength={30} />
              </Field>
              <Field label="Tipe Outlet">
                <SelectField value={form.outlet_type} onChange={(value) => update("outlet_type", value)} options={OUTLET_TYPES} />
                <OtherInput selected={form.outlet_type} value={form.outlet_type_other} onChange={(value) => update("outlet_type_other", value)} />
              </Field>
              <Field label="Target" required>
                <input type="number" min="0" step="0.01" value={form.target} onChange={(event) => update("target", event.target.value)} placeholder="Masukkan target" required />
              </Field>
              <Field label="Start Selling" required hint="Format waktu">
                <input type="time" value={form.start_selling} onChange={(event) => update("start_selling", event.target.value)} required />
              </Field>
            </div>
          </section>

          <section className="form-section">
            <div className="section-heading">
              <div className="section-number">04</div>
              <div>
                <p className="section-overline">PENILAIAN KUNJUNGAN</p>
                <h2>Start Coaching</h2>
                <p>Pilih nilai 1 atau 0 untuk setiap indikator. Semua indikator wajib diisi.</p>
              </div>
            </div>
            <div className="indicator-groups">
              {indicatorGroups.map((group, index) => (
                <div className="indicator-group" key={group.name}>
                  <div className="indicator-group-head">
                    <span className="group-index">{String(index + 1).padStart(2, "0")}</span>
                    <strong>{group.name}</strong>
                  </div>
                  <div className="indicator-list">
                    {group.items.map((item) => (
                      <div className="indicator-row" key={item.key}>
                        <div className="indicator-info">
                          <strong>{item.label}</strong>
                          <small>{item.group}</small>
                        </div>
                        <div className="binary-options" role="radiogroup" aria-label={item.label}>
                          {(["1", "0"] as const).map((value) => (
                            <label className={"binary-option " + (indicators[item.key] === value ? "active" : "")} key={value}>
                              <input
                                type="radio"
                                name={"indicator_" + item.key}
                                value={value}
                                checked={indicators[item.key] === value}
                                onChange={() => updateIndicator(item.key, value)}
                                required
                              />
                              <span>{value}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="completion-row">
              <span>Indikator terisi</span>
              <strong>{INDICATORS.filter((item) => indicators[item.key] !== "").length} / 14</strong>
            </div>
            <div className="completion-track"><span style={{ width: ((INDICATORS.filter((item) => indicators[item.key] !== "").length / 14) * 100) + "%" }} /></div>
          </section>

          <section className="form-section">
            <div className="section-heading">
              <div className="section-number">05</div>
              <div>
                <p className="section-overline">TINDAK LANJUT</p>
                <h2>Catatan Coaching</h2>
                <p>Tambahkan catatan atau hasil coaching bila diperlukan.</p>
              </div>
            </div>
            <Field label="Catatan">
              <textarea value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Tuliskan hasil coaching, evaluasi, atau tindak lanjut..." rows={4} maxLength={2000} />
              <span className="character-count">{form.notes.length} / 2000</span>
            </Field>
          </section>

          <div className="honeypot" aria-hidden="true">
            <label htmlFor="website_url">Website</label>
            <input id="website_url" tabIndex={-1} autoComplete="off" value={form.website_url} onChange={(event) => update("website_url", event.target.value)} />
          </div>

          <div className="submit-panel">
            <div>
              <strong>Periksa kembali data Anda</strong>
              <p>Pastikan seluruh informasi dan indikator sudah sesuai sebelum disimpan.</p>
            </div>
            <button className="submit-button" type="submit" disabled={submitting || !supabaseReady}>
              {submitting ? "Menyimpan..." : "Simpan Data Coaching"}
              <span aria-hidden="true">→</span>
            </button>
            {!supabaseReady ? <small className="submit-help">Tombol aktif setelah konfigurasi Supabase selesai.</small> : null}
          </div>
        </form>

        </> ) : !isAdmin ? (
          <section className="workspace-placeholder login-panel">
            <div className="placeholder-icon">🔐</div>
            <p className="section-overline">ADMIN ACCESS</p>
            <h2>Login Admin</h2>
            <p>Masuk untuk membuka data dan dashboard coaching.</p>
            {!authReady ? <p>Memeriksa sesi login...</p> : (
              <form className="login-form" onSubmit={handleLogin}>
                <label htmlFor="login-id">ID</label>
                <input id="login-id" value={loginId} onChange={(event) => setLoginId(event.target.value)} autoComplete="username" placeholder="Masukkan ID" required />
                <label htmlFor="login-password">Password</label>
                <input id="login-password" type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} autoComplete="current-password" placeholder="Masukkan password" required />
                {loginError ? <p className="login-error" role="alert">{loginError}</p> : null}
                <button className="submit-button" type="submit" disabled={loginBusy || !authReady}>{loginBusy ? "Memeriksa..." : "Masuk"}</button>
              </form>
            )}
          </section>
        ) : (
          <section className="workspace-placeholder">
            <div className="placeholder-icon">{activeTab === "data" ? "▤" : "▥"}</div>
            <p className="section-overline">{activeTab === "data" ? "DATA COACHING" : "ANALYTICS"}</p>
            <h2>{activeTab === "data" ? "Data Coaching" : "Dashboard Coaching"}</h2>
            <p>{activeTab === "data" ? "Halaman pengelolaan data sedang disiapkan. Data hanya akan ditampilkan setelah akses admin diaktifkan." : "Ringkasan KPI, tren, dan analisis coaching akan ditampilkan setelah akses admin diaktifkan."}</p>
            <div className="access-note"><strong>Akses admin aktif</strong><span>Autentikasi berhasil. Konten {activeTab === "data" ? "Data Coaching" : "Dashboard Coaching"} akan dilanjutkan pada tahap berikutnya.</span></div>
            <button type="button" className="logout-button" onClick={handleLogout}>Keluar</button>
          </section>
        )}

        <footer className="footer">
          <span>COACHING MANAGEMENT</span>
          <span>Region Kalimantan · Digital Form</span>
        </footer>
      </section>
    </main>
  );
}
