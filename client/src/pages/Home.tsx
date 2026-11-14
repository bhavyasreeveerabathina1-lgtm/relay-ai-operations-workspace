import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Binary,
  Bolt,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  CircleHelp,
  Cloud,
  Code2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  GitCompare,
  Info,
  Layers3,
  Leaf,
  LineChart,
  Network,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Terminal,
  Timer,
  TrendingDown,
  TriangleAlert,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

type View = "overview" | "services" | "topology" | "findings" | "compare" | "methodology";
type SortKey = "name" | "energy" | "carbon" | "utilization" | "efficiency";

type Service = {
  id: string;
  name: string;
  team: string;
  runtime: string;
  energy: number;
  carbon: number;
  utilization: number;
  efficiency: number;
  trend: number;
  status: "stable" | "watch" | "hot";
  color: string;
  description: string;
  hotspot: string;
  codeRegion: string;
  requests: string;
};

type LiveSnapshot = {
  mode: "live" | "simulation";
  receivedAt: string | null;
  batchCount: number;
  metricCount: number;
  energyJoules: number;
  energyKwh: number;
  carbonGrams: number;
  carbonKg: number;
  carbonIntensityGPerKwh: number;
  requestCount: number;
  sampleCount: number;
  services: Array<{ id: string; name: string; energyJoules: number; energyKwh: number; carbonGrams: number; requestCount: number; sampleCount: number; utilization: number; efficiency: number; trend: number; hotspot: string; functions: Array<{ name: string; energyJoules: number; carbonGrams: number; samples: number }> }>;
  functions: Array<{ name: string; service: string; energyJoules: number; carbonGrams: number; samples: number }>;
  trend: Array<{ time: string; energy: number; carbon: number; requests: number }>;
};

const services: Service[] = [
  {
    id: "edge-router",
    name: "edge-router",
    team: "Platform",
    runtime: "Rust 1.82",
    energy: 18.4,
    carbon: 5.9,
    utilization: 62,
    efficiency: 94,
    trend: -8.2,
    status: "stable",
    color: "#b6dcff",
    description: "Request fan-out and policy enforcement at the public edge.",
    hotspot: "header_parse::normalize",
    codeRegion: "src/headers.rs:118–146",
    requests: "42.8M req",
  },
  {
    id: "catalog-api",
    name: "catalog-api",
    team: "Commerce",
    runtime: "Go 1.23",
    energy: 31.7,
    carbon: 10.2,
    utilization: 78,
    efficiency: 81,
    trend: 4.6,
    status: "watch",
    color: "#c8f169",
    description: "Product catalog reads with cache-backed availability checks.",
    hotspot: "hydrateProduct::decode",
    codeRegion: "internal/catalog/decode.go:64–109",
    requests: "26.1M req",
  },
  {
    id: "checkout-core",
    name: "checkout-core",
    team: "Payments",
    runtime: "C++20",
    energy: 45.1,
    carbon: 15.4,
    utilization: 84,
    efficiency: 63,
    trend: 12.8,
    status: "hot",
    color: "#ff966f",
    description: "Order validation and payment orchestration on the critical path.",
    hotspot: "RiskModel::score",
    codeRegion: "risk/model.cc:281–342",
    requests: "8.4M req",
  },
  {
    id: "fraud-scorer",
    name: "fraud-scorer",
    team: "Payments",
    runtime: "Python 3.12",
    energy: 36.9,
    carbon: 12.1,
    utilization: 71,
    efficiency: 68,
    trend: -2.4,
    status: "watch",
    color: "#d4b4ff",
    description: "Feature assembly and model inference for payment risk.",
    hotspot: "vectorize_features",
    codeRegion: "fraud/features.py:88–135",
    requests: "8.4M req",
  },
  {
    id: "inventory-sync",
    name: "inventory-sync",
    team: "Supply",
    runtime: "Java 21",
    energy: 21.3,
    carbon: 6.8,
    utilization: 54,
    efficiency: 88,
    trend: -14.1,
    status: "stable",
    color: "#8fe2c3",
    description: "Event-driven inventory reconciliation across regional stores.",
    hotspot: "BatchReconciler::merge",
    codeRegion: "sync/Reconciler.java:204–262",
    requests: "1.2M events",
  },
  {
    id: "recommendation",
    name: "recommendation",
    team: "Growth",
    runtime: "Rust 1.82",
    energy: 28.6,
    carbon: 9.4,
    utilization: 67,
    efficiency: 76,
    trend: 1.7,
    status: "watch",
    color: "#ffd36b",
    description: "Candidate retrieval and ranking for personalized storefronts.",
    hotspot: "rank_candidates::sort",
    codeRegion: "rank/src/candidates.rs:312–358",
    requests: "14.6M req",
  },
];

const trendData = [
  { time: "00:00", energy: 16.8, carbon: 5.4, requests: 9.4 },
  { time: "04:00", energy: 13.2, carbon: 4.3, requests: 7.7 },
  { time: "08:00", energy: 22.5, carbon: 7.9, requests: 16.8 },
  { time: "12:00", energy: 28.4, carbon: 10.2, requests: 24.4 },
  { time: "16:00", energy: 31.1, carbon: 11.6, requests: 27.3 },
  { time: "20:00", energy: 24.8, carbon: 8.8, requests: 21.2 },
  { time: "24:00", energy: 19.7, carbon: 6.4, requests: 13.9 },
];

const compareData = [
  { name: "edge", baseline: 18.4, optimized: 16.9 },
  { name: "catalog", baseline: 31.7, optimized: 25.4 },
  { name: "checkout", baseline: 45.1, optimized: 35.2 },
  { name: "fraud", baseline: 36.9, optimized: 31.8 },
  { name: "inventory", baseline: 21.3, optimized: 18.7 },
  { name: "recommend", baseline: 28.6, optimized: 24.2 },
];

const findings = [
  {
    id: "F-024",
    severity: "high",
    service: "checkout-core",
    title: "Hoist invariant risk features out of the payment loop",
    detail: "12 feature transforms are recomputed for every candidate. LLVM IR shows no aliasing barrier after the model context is sealed.",
    impact: "−9.9 kWh / 24h",
    carbon: "−3.4 kg CO₂e",
    region: "risk/model.cc:281–342",
    source: "LLVM pass · loop-vectorize",
  },
  {
    id: "F-019",
    severity: "medium",
    service: "catalog-api",
    title: "Decode product payload into a reused arena",
    detail: "Short-lived allocations in hydrateProduct account for 18% of catalog CPU samples and increase allocator wakeups.",
    impact: "−6.3 kWh / 24h",
    carbon: "−2.0 kg CO₂e",
    region: "internal/catalog/decode.go:64–109",
    source: "pprof · alloc_space",
  },
  {
    id: "F-011",
    severity: "medium",
    service: "recommendation",
    title: "Replace comparator closure with branchless rank key",
    detail: "The hot sort path captures a request-scoped closure, blocking inlining and adding 2.4 ns per candidate comparison.",
    impact: "−4.4 kWh / 24h",
    carbon: "−1.5 kg CO₂e",
    region: "rank/src/candidates.rs:312–358",
    source: "LLVM IR · inline-cost",
  },
  {
    id: "F-008",
    severity: "low",
    service: "fraud-scorer",
    title: "Batch feature normalization before Python boundary",
    detail: "Vectorization is available upstream of the FFI boundary; the current path normalizes one feature group at a time.",
    impact: "−3.1 kWh / 24h",
    carbon: "−1.0 kg CO₂e",
    region: "fraud/features.py:88–135",
    source: "eBPF uprobe · py_call",
  },
];

const navItems: Array<{ id: View; label: string; icon: typeof Activity }> = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "services", label: "Services", icon: Layers3 },
  { id: "topology", label: "Topology", icon: Network },
  { id: "findings", label: "Findings", icon: Target },
  { id: "compare", label: "Compare runs", icon: GitCompare },
];

const formatNumber = (value: number, digits = 1) => value.toFixed(digits);

function MetricCard({
  label,
  value,
  unit,
  delta,
  icon: Icon,
  tone = "lime",
  note,
}: {
  label: string;
  value: string;
  unit: string;
  delta: string;
  icon: typeof Activity;
  tone?: "lime" | "blue" | "amber" | "coral";
  note: string;
}) {
  const positive = delta.startsWith("−") || delta.startsWith("-");
  return (
    <div className={`metric-card metric-${tone}`}>
      <div className="metric-topline">
        <span className="eyebrow">{label}</span>
        <span className="metric-icon"><Icon size={15} strokeWidth={1.8} /></span>
      </div>
      <div className="metric-value-row">
        <strong>{value}</strong>
        <span className="metric-unit">{unit}</span>
      </div>
      <div className="metric-bottomline">
        <span className={positive ? "delta positive" : "delta negative"}>
          {positive ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
          {delta}
        </span>
        <span className="metric-note">{note}</span>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: Service["status"] }) {
  const label = status === "hot" ? "hot path" : status === "watch" ? "watch" : "stable";
  return <span className={`status-pill status-${status}`}><span className="status-dot" />{label}</span>;
}

function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <div className="eyebrow lime-text">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="page-header-action">{action}</div> : null}
    </div>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [range, setRange] = useState("24 hours");
  const [environment, setEnvironment] = useState("production");
  const [run, setRun] = useState("run-042");
  const [selectedServiceId, setSelectedServiceId] = useState("checkout-core");
  const [sortKey, setSortKey] = useState<SortKey>("energy");
  const [sortDesc, setSortDesc] = useState(true);
  const [serviceSearch, setServiceSearch] = useState("");
  const [showAllFindings, setShowAllFindings] = useState(false);
  const [dataMode, setDataMode] = useState<"simulation" | "live">("simulation");
  const [liveSnapshot, setLiveSnapshot] = useState<LiveSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const refreshLiveSnapshot = () => fetch("/api/metrics/live", { cache: "no-store" })
      .then(response => response.ok ? response.json() as Promise<LiveSnapshot> : null)
      .then(snapshot => {
        if (!active || !snapshot) return;
        setLiveSnapshot(snapshot.mode === "live" ? snapshot : null);
        setDataMode(snapshot.mode === "live" ? "live" : "simulation");
      })
      .catch(() => { if (active) setDataMode("simulation"); });
    refreshLiveSnapshot();
    const timer = window.setInterval(refreshLiveSnapshot, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const displayedServices: Service[] = liveSnapshot?.services.length ? liveSnapshot.services.map((service, index) => ({
    id: service.id,
    name: service.name,
    team: "Live telemetry",
    runtime: "eBPF / OTLP",
    energy: service.energyKwh,
    carbon: service.carbonGrams / 1000,
    utilization: service.utilization,
    efficiency: service.efficiency,
    trend: service.trend,
    status: index === 0 ? "hot" : service.energyKwh > (liveSnapshot.energyKwh / 3) ? "watch" : "stable",
    color: ["#c8f169", "#8db9ff", "#ff966f", "#d4b4ff", "#8fe2c3", "#ffd36b"][index % 6],
    description: "Service aggregate normalized from the incoming eBPF telemetry stream.",
    hotspot: service.hotspot,
    codeRegion: "live telemetry / normalized",
    requests: `${formatNumber(service.requestCount / 1_000_000, 2)}M events`,
  })) : services;
  const displayedTrend = liveSnapshot?.trend.length ? liveSnapshot.trend : trendData;
  const displayedFunctions = liveSnapshot?.functions ?? [];
  const selectedService = displayedServices.find(service => service.id === selectedServiceId) ?? displayedServices[0];
  const filteredServices = useMemo(() => {
    const query = serviceSearch.toLowerCase().trim();
    return displayedServices
      .filter(service => !query || `${service.name} ${service.team} ${service.runtime}`.toLowerCase().includes(query))
      .sort((a, b) => {
        const aValue = sortKey === "name" ? a.name : a[sortKey];
        const bValue = sortKey === "name" ? b.name : b[sortKey];
        if (typeof aValue === "string" && typeof bValue === "string") return sortDesc ? bValue.localeCompare(aValue) : aValue.localeCompare(bValue);
        return sortDesc ? Number(bValue) - Number(aValue) : Number(aValue) - Number(bValue);
      });
  }, [displayedServices, serviceSearch, sortDesc, sortKey]);

  const selectView = (nextView: View) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc(value => !value);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const handleExport = () => {
    toast.success("Analysis snapshot queued", { description: "A CSV export will include the active filters and selected run." });
  };

  const renderOverview = () => (
    <>
      <PageHeader
        eyebrow="Overview / production"
        title="Where does the watt go?"
        description="A compiler-aware read on the distributed workload, from request traces to estimated carbon intensity."
        action={<button className="button button-primary" onClick={handleExport}><Download size={15} />Export snapshot</button>}
      />

      <div className="context-strip">
        <div className="context-primary"><span className="live-dot" />{dataMode === "live" ? "Profiling live" : "Waiting for telemetry"} <span className="context-divider" /> {liveSnapshot?.receivedAt ? `Last sample ${new Date(liveSnapshot.receivedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Simulation fallback"}</div>
        <div className="context-secondary"><span className="context-label">RUN</span><select value={run} onChange={event => setRun(event.target.value)}><option value="run-042">run-042 · optimized candidate</option><option value="run-041">run-041 · baseline</option><option value="run-038">run-038 · canary</option></select><span className="context-label">WINDOW</span><select value={range} onChange={event => setRange(event.target.value)}><option>24 hours</option><option>7 days</option><option>30 days</option></select></div>
      </div>

      <section className="metric-grid">
        <MetricCard label="Estimated energy" value={liveSnapshot ? formatNumber(liveSnapshot.energyKwh) : "182.0"} unit="kWh / live window" delta={liveSnapshot ? "LIVE" : "−11.8%"} note={liveSnapshot ? `${liveSnapshot.energyJoules.toLocaleString()} J normalized` : "vs. previous run"} icon={Bolt} tone="lime" />
        <MetricCard label="Carbon emissions" value={liveSnapshot ? formatNumber(liveSnapshot.carbonKg) : "59.8"} unit="kg CO₂e" delta={liveSnapshot ? `${formatNumber(liveSnapshot.carbonIntensityGPerKwh, 0)} g/kWh` : "−8.4%"} note={liveSnapshot ? "derived from live energy" : "grid mix adjusted"} icon={Leaf} tone="blue" />
        <MetricCard label="Workload volume" value={liveSnapshot ? formatNumber(liveSnapshot.requestCount / 1_000_000, 2) : "101.8"} unit="M events" delta={liveSnapshot ? `${liveSnapshot.sampleCount.toLocaleString()} samples` : "+6.2%"} note={liveSnapshot ? `across ${displayedServices.length} live services` : "across 6 services"} icon={Activity} tone="amber" />
        <MetricCard label="Function hotspots" value={liveSnapshot ? String(displayedFunctions.length) : "24.6"} unit={liveSnapshot ? "functions profiled" : "% projected"} delta={liveSnapshot ? "LIVE" : "+4.1 pts"} note={liveSnapshot ? "ranked by normalized Joules" : "9 findings open"} icon={Sparkles} tone="coral" />
      </section>

      <section className="overview-grid">
        <div className="panel trend-panel">
          <div className="panel-heading">
            <div><span className="eyebrow">Workload signal</span><h2>Energy follows traffic — not always linearly.</h2></div>
            <div className="legend"><span><i className="legend-swatch lime" />energy kWh</span><span><i className="legend-swatch blue" />carbon kg</span></div>
          </div>
          <div className="chart-wrap large-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={displayedTrend} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
            <defs><linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c8f169" stopOpacity={0.28} /><stop offset="100%" stopColor="#c8f169" stopOpacity={0} /></linearGradient><linearGradient id="carbonFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8db9ff" stopOpacity={0.2} /><stop offset="100%" stopColor="#8db9ff" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="2 6" stroke="#25322d" vertical={false} /><XAxis dataKey="time" tick={{ fill: "#71817a", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "#71817a", fontSize: 11 }} axisLine={false} tickLine={false} /><RechartsTooltip contentStyle={{ background: "#15201d", border: "1px solid #35443e", borderRadius: 8, color: "#e9f0eb", fontSize: 12 }} labelStyle={{ color: "#91a29a" }} /><Area type="monotone" dataKey="energy" stroke="#c8f169" strokeWidth={2.5} fill="url(#energyFill)" /><Area type="monotone" dataKey="carbon" stroke="#8db9ff" strokeWidth={1.8} fill="url(#carbonFill)" /></AreaChart></ResponsiveContainer></div>
          <div className="chart-footnote"><span><span className="telemetry-mark" />Peak load at 16:00 UTC</span><span>Source: eBPF sample + regional grid factor</span></div>
        </div>

        <div className="panel run-panel">
          <div className="panel-heading compact"><div><span className="eyebrow">Selected run</span><h2>{run}</h2></div><span className="run-badge"><Check size={13} />ready</span></div>
          <div className="run-meta"><div><span>scenario</span><strong>Optimized candidate</strong></div><div><span>captured</span><strong>13 Nov 2026 · 06:12 UTC</strong></div><div><span>sample size</span><strong>12.4M spans / 6 services</strong></div></div>
          <div className="run-score"><div className="score-ring"><span>86</span><small>/ 100</small></div><div><span className="eyebrow">Efficiency score</span><p>Healthy baseline. <b>checkout-core</b> is the largest opportunity.</p></div></div>
          <button className="button button-quiet full-width" onClick={() => selectView("compare")}>Open run comparison <ExternalLink size={14} /></button>
        </div>
      </section>

      <section className="panel function-panel">
        <div className="panel-heading"><div><span className="eyebrow">Function profiler</span><h2>Where the Joules accumulate.</h2></div><div className="legend"><span><i className="legend-swatch coral" />energy kWh</span><span><i className="legend-swatch blue" />carbon kg</span></div></div>
        {displayedFunctions.length ? <div className="chart-wrap function-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={displayedFunctions.slice(0, 8).map(fn => ({ name: fn.name.length > 20 ? `${fn.name.slice(0, 20)}…` : fn.name, energy: fn.energyJoules / 3_600_000, carbon: fn.carbonGrams / 1000 }))} layout="vertical" margin={{ top: 4, right: 12, left: 12, bottom: 0 }}><CartesianGrid strokeDasharray="2 6" stroke="#25322d" horizontal={false} /><XAxis type="number" tick={{ fill: "#71817a", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="name" width={150} tick={{ fill: "#aab8b0", fontSize: 10 }} axisLine={false} tickLine={false} /><RechartsTooltip contentStyle={{ background: "#15201d", border: "1px solid #35443e", borderRadius: 8, color: "#e9f0eb", fontSize: 12 }} /><Bar dataKey="energy" name="kWh" fill="#ff966f" radius={[0, 3, 3, 0]} barSize={12} /></BarChart></ResponsiveContainer></div> : <div className="empty-live-state"><Radio size={16} /><span>Send an authenticated OTLP batch to populate function-level energy and carbon charts.</span></div>}
        <div className="chart-footnote"><span><span className="telemetry-mark" />Normalized from incoming metric attributes such as <span className="mono">code.function</span></span><span>{liveSnapshot ? `${liveSnapshot.metricCount} metric points · ${liveSnapshot.carbonIntensityGPerKwh} gCO₂e/kWh` : "simulation fallback"}</span></div>
      </section>

      <section className="lower-grid">
        <div className="panel panel-table">
          <div className="panel-heading"><div><span className="eyebrow">Service readout</span><h2>Largest energy contributors</h2></div><button className="text-button" onClick={() => selectView("services")}>View all services <ArrowUpRight size={14} /></button></div>
          <div className="mini-service-list">{displayedServices.slice(0, 4).map(service => <button className="mini-service-row" key={service.id} onClick={() => { setSelectedServiceId(service.id); selectView("services"); }}><span className="service-dot" style={{ background: service.color }} /><span className="mini-service-name">{service.name}<small>{service.team} · {service.runtime}</small></span><span className="mini-service-value">{formatNumber(service.energy)} <small>kWh</small></span><span className={service.trend < 0 ? "delta positive" : "delta negative"}>{service.trend < 0 ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{Math.abs(service.trend).toFixed(1)}%</span></button>)}</div>
        </div>
        <div className="panel queue-panel"><div className="panel-heading"><div><span className="eyebrow">Compiler queue</span><h2>Next best intervention</h2></div><span className="priority-tag">P1</span></div><div className="queue-item"><div className="queue-icon"><Code2 size={17} /></div><div><strong>Hoist invariant risk features</strong><p>checkout-core · <span className="mono">risk/model.cc:281</span></p></div></div><div className="queue-impact"><div><span>Projected reduction</span><strong>9.9 kWh <small>/ 24h</small></strong></div><div><span>Confidence</span><strong>0.87</strong></div></div><button className="button button-primary full-width" onClick={() => selectView("findings")}>Trace finding <ArrowUpRight size={14} /></button></div>
      </section>
    </>
  );

  const renderServices = () => (
    <>
      <PageHeader eyebrow="Services / inventory" title="The workload, decomposed." description="Rank every service by what it costs to move one request through the system." action={<button className="button button-quiet" onClick={() => toast.info("Collector boundary", { description: "Future ingestion will replace this demo dataset through the profiling API." })}><Radio size={15} />Ingestion boundary</button>} />
      <div className="service-toolbar"><div className="search-field"><Search size={15} /><input value={serviceSearch} onChange={event => setServiceSearch(event.target.value)} placeholder="Filter services, teams, runtimes" /></div><div className="toolbar-controls"><label className="select-control"><span>Environment</span><select value={environment} onChange={event => setEnvironment(event.target.value)}><option>production</option><option>staging</option><option>canary</option></select><ChevronDown size={13} /></label><button className="button button-quiet" onClick={() => toast.success("Inventory refreshed", { description: "Demo samples are current as of 06:12 UTC." })}><RefreshCw size={14} />Refresh</button></div></div>
      <div className="services-layout"><div className="panel table-panel"><div className="table-header-row"><span>service</span><button onClick={() => handleSort("energy")}>energy <ChevronDown size={12} /></button><button onClick={() => handleSort("carbon")}>carbon <ChevronDown size={12} /></button><button onClick={() => handleSort("utilization")}>utilization <ChevronDown size={12} /></button><button onClick={() => handleSort("efficiency")}>efficiency <ChevronDown size={12} /></button><span>state</span></div>{filteredServices.map(service => <button className={`service-table-row ${selectedService.id === service.id ? "selected" : ""}`} key={service.id} onClick={() => setSelectedServiceId(service.id)}><span className="service-identity"><span className="service-dot" style={{ background: service.color }} /><span><strong>{service.name}</strong><small>{service.team} · {service.runtime}</small></span></span><span><b>{formatNumber(service.energy)}</b><small>kWh</small></span><span><b>{formatNumber(service.carbon)}</b><small>kg</small></span><span><b>{service.utilization}</b><small>%</small></span><span className="efficiency-cell"><b>{service.efficiency}</b><span className="micro-progress"><i style={{ width: `${service.efficiency}%` }} /></span></span><StatusPill status={service.status} /></button>)}</div>
        <div className="panel service-detail"><div className="detail-top"><div><span className="eyebrow">Selected service</span><h2><span className="service-dot" style={{ background: selectedService.color }} />{selectedService.name}</h2><p>{selectedService.description}</p></div><StatusPill status={selectedService.status} /></div><div className="detail-stats"><div><span>24h energy</span><strong>{formatNumber(selectedService.energy)} <small>kWh</small></strong></div><div><span>carbon share</span><strong>{((selectedService.carbon / (liveSnapshot?.carbonKg || 59.8)) * 100).toFixed(1)}<small>%</small></strong></div><div><span>request volume</span><strong>{selectedService.requests}</strong></div></div><div className="detail-section"><span className="eyebrow">Hot path</span><div className="code-callout"><Terminal size={15} /><div><strong>{selectedService.hotspot}</strong><span>{selectedService.codeRegion}</span></div><ExternalLink size={14} /></div></div><div className="detail-section"><span className="eyebrow">Energy profile</span><div className="sparkline"><ResponsiveContainer width="100%" height="100%"><RechartsLineChart data={displayedTrend}><Line type="monotone" dataKey="energy" stroke={selectedService.color} strokeWidth={2.3} dot={false} /></RechartsLineChart></ResponsiveContainer></div></div><button className="button button-primary full-width" onClick={() => selectView("findings")}>Open linked findings <ArrowUpRight size={14} /></button></div></div>
    </>
  );

  const renderTopology = () => (
    <>
      <PageHeader eyebrow="Topology / request graph" title="Follow the carbon path." description="The hottest route is not always the busiest route. Trace system edges back to the code that shapes them." action={<div className="topology-legend"><span><i className="legend-swatch lime" />selected path</span><span><i className="legend-swatch coral" />high carbon</span></div>} />
      <div className="topology-layout"><div className="panel topology-panel"><div className="topology-toolbar"><div className="topology-toolbar-copy"><span className="eyebrow">Production graph · 6 services</span><p>Request volume thickness <span className="route-line thick" /> · estimated carbon <span className="route-line coral" /></p></div><button className="icon-button" aria-label="Topology settings" onClick={() => toast.info("Topology controls", { description: "More graph filters will arrive with live trace ingestion." })}><SlidersHorizontal size={16} /></button></div><div className="topology-canvas"><svg className="topology-lines" viewBox="0 0 900 490" preserveAspectRatio="none"><path d="M135 238 C 230 180, 225 120, 310 112" className="route-path blue-path" /><path d="M135 238 C 230 245, 240 250, 330 252" className="route-path lime-path" /><path d="M135 238 C 250 345, 270 380, 355 385" className="route-path" /><path d="M395 112 C 510 112, 520 180, 605 183" className="route-path coral-path" /><path d="M420 252 C 500 245, 528 205, 605 183" className="route-path lime-path" /><path d="M445 385 C 545 380, 550 250, 605 183" className="route-path" /><path d="M685 183 C 745 183, 755 235, 810 235" className="route-path coral-path" /></svg><button className="topology-node node-gateway" onClick={() => setSelectedServiceId("edge-router")}><span className="node-icon"><Cloud size={17} /></span><strong>edge-router</strong><small>18.4 kWh · 5.9 kg</small></button><button className="topology-node node-catalog" onClick={() => setSelectedServiceId("catalog-api")}><span className="node-icon"><Database size={17} /></span><strong>catalog-api</strong><small>31.7 kWh · 10.2 kg</small></button><button className={`topology-node node-checkout ${selectedServiceId === "checkout-core" ? "node-selected" : ""}`} onClick={() => setSelectedServiceId("checkout-core")}><span className="node-icon"><Bolt size={17} /></span><strong>checkout-core</strong><small>45.1 kWh · 15.4 kg</small><em>HOT PATH</em></button><button className="topology-node node-inventory" onClick={() => setSelectedServiceId("inventory-sync")}><span className="node-icon"><RefreshCw size={17} /></span><strong>inventory-sync</strong><small>21.3 kWh · 6.8 kg</small></button><button className="topology-node node-fraud" onClick={() => setSelectedServiceId("fraud-scorer")}><span className="node-icon"><ShieldCheck size={17} /></span><strong>fraud-scorer</strong><small>36.9 kWh · 12.1 kg</small></button><button className="topology-node node-reco" onClick={() => setSelectedServiceId("recommendation")}><span className="node-icon"><Sparkles size={17} /></span><strong>recommendation</strong><small>28.6 kWh · 9.4 kg</small></button><div className="topology-endpoint endpoint-a"><span className="endpoint-dot" />mobile web</div><div className="topology-endpoint endpoint-b"><span className="endpoint-dot" />payment queue</div></div><div className="topology-foot"><span><span className="telemetry-mark" />Selected: <b>{selectedService.name}</b></span><span>Click a node to inspect service detail</span></div></div><div className="panel path-panel"><span className="eyebrow">Selected path</span><h2>checkout / score</h2><div className="path-stack"><div><span className="path-index">01</span><strong>edge-router</strong><small>42.8M req</small></div><span className="path-arrow">↓</span><div><span className="path-index">02</span><strong>checkout-core</strong><small>8.4M req</small></div><span className="path-arrow">↓</span><div><span className="path-index">03</span><strong>fraud-scorer</strong><small>8.4M req</small></div></div><div className="path-callout"><TriangleAlert size={15} /><span><b>15.4 kg CO₂e</b> on this path today. The risk model accounts for 64% of checkout-core energy.</span></div><button className="button button-quiet full-width" onClick={() => selectView("findings")}>Inspect hot path <ArrowUpRight size={14} /></button></div></div>
    </>
  );

  const renderFindings = () => {
    const visibleFindings = showAllFindings ? findings : findings.slice(0, 3);
    return <>
      <PageHeader eyebrow="Findings / compiler lens" title="Turn samples into decisions." description="Optimization opportunities grounded in code regions, runtime evidence, and a projected resource delta." action={<button className="button button-primary" onClick={() => toast.success("Finding triage saved", { description: "The current queue is now your active working set." })}><Check size={15} />Save triage</button>} />
      <div className="finding-summary"><div className="finding-summary-copy"><span className="eyebrow">Highest impact</span><h2>Hoist invariant risk features out of the payment loop.</h2><p>One compiler-level change can reclaim the largest block of energy in the current production graph.</p></div><div className="finding-summary-metric"><strong>9.9</strong><span>kWh saved / 24h</span><em>0.87 confidence</em></div><div className="finding-summary-visual"><div className="impact-bar"><span style={{ width: "82%" }} /></div><div><span>projected impact</span><b>−3.4 kg CO₂e</b></div></div></div>
      <div className="findings-list">{visibleFindings.map((finding, index) => <div className={`panel finding-card severity-${finding.severity}`} key={finding.id}><div className="finding-index">{String(index + 1).padStart(2, "0")}</div><div className="finding-main"><div className="finding-card-top"><span className={`severity-label ${finding.severity}`}>{finding.severity}</span><span className="finding-id">{finding.id} · {finding.source}</span></div><h2>{finding.title}</h2><p>{finding.detail}</p><div className="finding-code"><Code2 size={14} /><span>{finding.service}</span><span className="mono">{finding.region}</span></div></div><div className="finding-impact"><span>estimated impact</span><strong>{finding.impact}</strong><b>{finding.carbon}</b><button className="text-button" onClick={() => { setSelectedServiceId(finding.service); selectView("services"); }}>Trace service <ArrowUpRight size={13} /></button></div></div>)}</div><button className="button button-quiet center-button" onClick={() => setShowAllFindings(value => !value)}>{showAllFindings ? "Show fewer findings" : "Load 6 more findings"}<ChevronDown size={14} /></button>
    </>;
  };

  const renderCompare = () => (
    <>
      <PageHeader eyebrow="Compare / run delta" title="Baseline versus better." description="Make the projected win legible before it becomes an infrastructure change." action={<div className="compare-toggle"><button className="active">baseline</button><button>optimized</button></div>} />
      <div className="compare-hero"><div><span className="eyebrow">run-041 → run-042</span><h2>Compiler-informed candidate</h2><p>Same workload replay. Different code shape.</p></div><div className="compare-delta"><span>projected total reduction</span><strong>−24.6%</strong><small>44.7 kWh · 14.8 kg CO₂e</small></div></div>
      <div className="compare-grid"><div className="panel compare-chart-panel"><div className="panel-heading"><div><span className="eyebrow">Service energy</span><h2>Where the delta lands</h2></div><span className="chart-annotation"><i className="legend-swatch muted" />baseline <i className="legend-swatch lime" />optimized</span></div><div className="chart-wrap compare-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={compareData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}><CartesianGrid strokeDasharray="2 6" stroke="#25322d" vertical={false} /><XAxis dataKey="name" tick={{ fill: "#71817a", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "#71817a", fontSize: 11 }} axisLine={false} tickLine={false} /><RechartsTooltip contentStyle={{ background: "#15201d", border: "1px solid #35443e", borderRadius: 8, color: "#e9f0eb", fontSize: 12 }} /><Bar dataKey="baseline" fill="#50605a" radius={[3, 3, 0, 0]} barSize={12} /><Bar dataKey="optimized" fill="#c8f169" radius={[3, 3, 0, 0]} barSize={12} /></BarChart></ResponsiveContainer></div></div><div className="panel compare-table-panel"><div className="panel-heading compact"><div><span className="eyebrow">Run delta</span><h2>What changed</h2></div><GitCompare size={17} /></div><div className="delta-table"><div><span>energy / 24h</span><b>182.0 <i>→</i> 137.3 kWh</b><strong>−24.6%</strong></div><div><span>carbon output</span><b>59.8 <i>→</i> 45.0 kg</b><strong>−24.7%</strong></div><div><span>p95 latency</span><b>84 <i>→</i> 79 ms</b><strong>−6.0%</strong></div><div><span>compiler findings</span><b>9 <i>→</i> 4 open</b><strong>−5</strong></div></div><div className="compare-note"><Sparkles size={14} /><span>Best projected win: <b>checkout-core</b> after loop-invariant code motion.</span></div></div></div>
      <div className="panel comparison-method"><div className="method-icon"><GitCompare size={18} /></div><div><span className="eyebrow">Controlled comparison</span><h2>Same traffic. One variable at a time.</h2><p>Baseline and optimized runs use the same 24-hour request replay, regional carbon inputs, and sample weighting. The only changed inputs are the compiler and runtime interventions listed in the findings queue.</p></div><button className="button button-quiet" onClick={() => selectView("methodology")}>Read methodology <ArrowUpRight size={14} /></button></div>
    </>
  );

  const renderMethodology = () => (
    <>
      <PageHeader eyebrow="Methodology / provenance" title="Know what the number means." description="Every estimate carries its assumptions. The profiler is only useful when the boundary is visible." action={<button className="button button-quiet" onClick={() => toast.info("Methodology copied", { description: "The active assumptions are ready to share with your team." })}><ExternalLink size={15} />Share assumptions</button>} />
      <div className="methodology-banner"><div className="banner-mark"><Info size={18} /></div><div><strong>{dataMode === "live" ? "Live OTLP data / normalized values" : "Simulation fallback / waiting for telemetry"}</strong><p>{dataMode === "live" ? "Energy and carbon charts are calculated from accepted eBPF/OTLP samples. Cloud provider and public grid adapters remain separately controlled." : "This workspace is using representative values until the first authenticated OTLP batch arrives."}</p></div><span className={`status-pill ${dataMode === "live" ? "status-stable" : "status-watch"}`}><span className="status-dot" />{dataMode === "live" ? "live boundary" : "explicit boundary"}</span></div>
      <div className="method-grid"><div className="panel method-card"><div className="method-card-icon"><Bolt size={17} /></div><span className="eyebrow">01 / Energy estimate</span><h2>Samples × residency × draw</h2><p>CPU samples are weighted by observed residency and a runtime-specific draw coefficient. I/O and idle power are modeled separately to avoid treating request count as a proxy for energy.</p><div className="formula">E = Σ(samples × residency × P<sub>runtime</sub>)</div></div><div className="panel method-card"><div className="method-card-icon blue"><Leaf size={17} /></div><span className="eyebrow">02 / Carbon input</span><h2>Regional grid mix</h2><p>Carbon output applies hourly regional intensity to the estimated energy window. The demo uses a blended US-East factor with a visible adjustment for renewable coverage.</p><div className="method-meta"><span>input</span><b>328 gCO₂e / kWh</b></div></div><div className="panel method-card"><div className="method-card-icon amber"><Radio size={17} /></div><span className="eyebrow">03 / Evidence chain</span><h2>Runtime + compiler signals</h2><p>Findings combine eBPF-style samples, allocator events, pprof profiles, and LLVM pass output. Each recommendation keeps its originating code region.</p><div className="evidence-chips"><span>eBPF sample</span><span>LLVM IR</span><span>pprof</span></div></div></div>
      <div className="panel ingestion-panel"><div className="ingestion-header"><div><span className="eyebrow">Live boundary / collector API</span><h2>Bring your own signal.</h2><p>The dashboard normalizes authenticated OTLP/eBPF telemetry into energy, carbon, service, and function-level views.</p></div><span className="api-chip"><Binary size={14} />POST /v1/metrics</span></div><div className="ingestion-grid"><div><span className="eyebrow">accepted source</span><strong>static-analysis.json</strong><small>LLVM pass findings, code regions, projected deltas</small></div><div><span className="eyebrow">accepted source</span><strong>ebpf-stream</strong><small>service samples, residency, allocator and wakeup events</small></div><div><span className="eyebrow">calculation</span><strong>J → kWh → gCO₂e</strong><small>CPU-time fallback uses PROFILER_CPU_WATTS</small></div></div><button className="button button-primary" onClick={() => toast.success("Collector contract copied", { description: "POST /v1/metrics with an OTLP resourceMetrics payload and EBPF_OTLP_TOKEN." })}><Download size={15} />Copy collector contract</button></div>
    </>
  );

  const content = view === "overview" ? renderOverview() : view === "services" ? renderServices() : view === "topology" ? renderTopology() : view === "findings" ? renderFindings() : view === "compare" ? renderCompare() : renderMethodology();

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="brand-mark"><span className="brand-glyph">C<span>→</span></span><span className="brand-name">carbonprof</span><span className="brand-version">beta</span></div>
        <div className="rail-label">LIVE TRACE</div>
        <nav className="main-nav" aria-label="Primary navigation">{navItems.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => selectView(item.id)}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.id === "findings" ? <b className="nav-count">9</b> : null}</button>; })}</nav>
        <div className="sidebar-section"><span className="sidebar-heading">Context</span><button className="nav-item" onClick={() => selectView("methodology")}><BookOpen size={17} strokeWidth={1.8} /><span>Methodology</span></button><button className="nav-item" onClick={() => toast.info("Integrations", { description: "Collector integrations are available in the next release." })}><Radio size={17} strokeWidth={1.8} /><span>Integrations</span><span className="nav-soon">soon</span></button></div>
        <div className="sidebar-bottom"><div className="workspace-card"><div className="workspace-avatar">CP</div><div><strong>cloud-microservices</strong><span>workspace / default</span></div><ChevronDown size={14} /></div><button className="nav-item" onClick={() => toast.info("Settings", { description: "Workspace settings are not connected in demo mode." })}><Settings2 size={17} strokeWidth={1.8} /><span>Settings</span></button><div className="sidebar-footer"><span className="status-dot online" />pipeline healthy <span>v0.4.2</span></div></div>
      </aside>
      <main className="app-main">
        <header className="topbar"><div className="breadcrumb"><span>cloud-microservices</span><span className="breadcrumb-slash">/</span><strong>{navItems.find(item => item.id === view)?.label ?? "Methodology"}</strong></div><div className="topbar-actions"><span className="topbar-status"><span className={`status-dot ${dataMode === "live" ? "online" : ""}`} />{dataMode === "live" ? "live sources" : "simulation fallback"}</span><button className="icon-button" aria-label="Notifications" onClick={() => toast.info("No new alerts", { description: "The profiling pipeline is healthy." })}><Bell size={16} /></button><button className="icon-button" aria-label="Help" onClick={() => selectView("methodology")}><CircleHelp size={16} /></button><div className="user-avatar">AL</div></div></header>
        <div className="content-wrap">{content}</div>
      </main>
    </div>
  );
}
