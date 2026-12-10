import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  Clipboard,
  Clock3,
  FileText,
  Inbox,
  LayoutDashboard,
  LoaderCircle,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Table2,
  Upload,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

type View = "overview" | "inbox" | "capture" | "followups";
type Ticket = {
  id: number;
  customerName: string;
  customerEmail: string | null;
  channel: string;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "waiting" | "resolved";
  priority: "low" | "normal" | "high" | "urgent";
  category: string;
  sentiment: string;
  aiSummary: string | null;
  aiReply: string | null;
  createdAt: string;
};
type Lead = {
  id: number;
  name: string;
  company: string;
  email: string;
  context: string;
  stage: "new" | "contacted" | "qualified" | "won" | "lost";
  nextAction: string;
  aiDraft: string;
  createdAt: string;
};
type RecordItem = {
  id: number;
  recordType: string;
  title: string;
  sourceText: string;
  fields: Array<{ label: string; value: string; confidence: number }>;
  status: "ready" | "needs_review";
  createdAt: string;
};
type Overview = {
  counts: { openTickets: number; urgentTickets: number; followUps: number; records: number; reviewRecords: number };
  tickets: Ticket[];
  leads: Lead[];
  records: RecordItem[];
};

const emptyOverview: Overview = { counts: { openTickets: 0, urgentTickets: 0, followUps: 0, records: 0, reviewRecords: 0 }, tickets: [], leads: [], records: [] };
const navItems: Array<{ id: View; label: string; icon: LucideIcon; count?: (data: Overview) => number }> = [
  { id: "overview", label: "Command center", icon: LayoutDashboard },
  { id: "inbox", label: "Support inbox", icon: Inbox, count: data => data.counts.openTickets },
  { id: "capture", label: "Data capture", icon: Table2, count: data => data.counts.reviewRecords },
  { id: "followups", label: "Follow-ups", icon: Send, count: data => data.counts.followUps },
];

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "just now";
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "teal" | "coral" | "amber" | "lavender" }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

function Metric({ label, value, detail, icon: Icon, tone }: { label: string; value: string; detail: string; icon: LucideIcon; tone: string }) {
  return <div className={`metric metric-${tone}`}><div className="metric-label"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small></div>;
}

function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={19} /></span><h3>{title}</h3><p>{body}</p>{action}</div>;
}

function ExampleHint({ children }: { children: ReactNode }) {
  return <div className="example-hint"><span>Example</span><p>{children}</p></div>;
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [overview, setOverview] = useState<Overview>(emptyOverview);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"ticket" | "lead" | "record" | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [ticketForm, setTicketForm] = useState({ customerName: "", customerEmail: "", subject: "", message: "", channel: "email" });
  const [leadForm, setLeadForm] = useState({ name: "", company: "", email: "", context: "" });
  const [recordForm, setRecordForm] = useState({ recordType: "invoice", title: "", sourceText: "" });

  const refresh = async () => {
    try {
      const response = await fetch("/api/ops/overview", { cache: "no-store" });
      if (!response.ok) throw new Error("Workspace data is unavailable");
      const next = await response.json() as Overview;
      setOverview(next);
      setSelectedTicketId(current => current ?? next.tickets[0]?.id ?? null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load workspace data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedTicket = overview.tickets.find(ticket => ticket.id === selectedTicketId) ?? overview.tickets[0] ?? null;
  const filteredTickets = useMemo(() => {
    const query = search.toLowerCase().trim();
    return overview.tickets.filter(ticket => !query || `${ticket.customerName} ${ticket.subject} ${ticket.category}`.toLowerCase().includes(query));
  }, [overview.tickets, search]);

  const navigate = (next: View) => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const submit = async (event: FormEvent, path: string, body: object, kind: "ticket" | "lead" | "record", success: string) => {
    event.preventDefault();
    setBusy(kind);
    try {
      const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "The operation could not be saved");
      await refresh();
      toast.success(success, { description: "AI prepared the next step from the information you provided." });
      if (kind === "ticket") setTicketForm({ customerName: "", customerEmail: "", subject: "", message: "", channel: "email" });
      if (kind === "lead") setLeadForm({ name: "", company: "", email: "", context: "" });
      if (kind === "record") setRecordForm({ recordType: "invoice", title: "", sourceText: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The operation could not be saved");
    } finally {
      setBusy(null);
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setRecordForm(current => ({ ...current, title: current.title || file.name }));
    setRecordForm(current => ({ ...current, sourceText: "Reading file…" }));
    try { const content = await file.text(); setRecordForm(current => ({ ...current, sourceText: content })); }
    catch { toast.error("Could not read that file"); }
  };

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success("Copied to clipboard");
  };

  const renderOverview = () => <>
    <PageHeader eyebrow="Relay / command center" title="AI work that lands in the right place." description="Give Relay the raw message, note, or record. Get a clear next step without adding another tool your team has to learn." action={<button className="button button-primary" onClick={() => navigate("inbox")}><Plus size={16} />Add work</button>} />
    <div className="live-strip"><span className="live-indicator" /><strong>Live workspace</strong><span>Real company data only</span><span className="strip-rule" /><span>AI prepares the work. Your team approves the outcome.</span><button className="icon-button" onClick={refresh} aria-label="Refresh workspace"><RefreshCw size={15} /></button></div>
    <section className="metric-grid"><Metric label="Open support" value={String(overview.counts.openTickets)} detail={`${overview.counts.urgentTickets} need attention now`} icon={Inbox} tone="teal" /><Metric label="Follow-ups due" value={String(overview.counts.followUps)} detail="leads waiting for a next touch" icon={Send} tone="coral" /><Metric label="Records captured" value={String(overview.counts.records)} detail={`${overview.counts.reviewRecords} ready for review`} icon={Table2} tone="amber" /><Metric label="AI actions" value={String(overview.counts.openTickets + overview.counts.followUps + overview.counts.records)} detail="saved from this workspace" icon={Sparkles} tone="lavender" /></section>
    <section className="lead-layout"><div className="panel queue-panel"><div className="panel-heading"><div><span className="eyebrow">Needs a decision</span><h2>Move the next item forward.</h2></div><button className="text-button" onClick={() => navigate("inbox")}>Open queue <ArrowRight size={14} /></button></div>{overview.tickets.length ? overview.tickets.slice(0, 4).map(ticket => <button className="queue-row" key={ticket.id} onClick={() => { setSelectedTicketId(ticket.id); navigate("inbox"); }}><span className={`queue-marker priority-${ticket.priority}`} /><span className="queue-copy"><strong>{ticket.subject}</strong><small>{ticket.customerName} · {ticket.category}</small></span><Badge tone={ticket.priority === "urgent" || ticket.priority === "high" ? "coral" : "neutral"}>{ticket.priority}</Badge><ChevronRight size={15} /></button>) : <EmptyState icon={Inbox} title="Your queue is clear." body="Paste a real customer message to start the support workflow." action={<button className="button button-secondary" onClick={() => navigate("inbox")}><Plus size={14} />Add a support request</button>} />}</div><div className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">How Relay works</span><h2>AI prepares. You decide.</h2></div><WandSparkles size={18} className="spark-icon" /></div><div className="activity-line"><div><span className="activity-dot teal" /><strong>Bring the real input</strong><p>Paste a support message, lead note, invoice, or order detail.</p></div><div><span className="activity-dot coral" /><strong>Relay makes it usable</strong><p>AI labels urgency, pulls out fields, and writes the next draft.</p></div><div><span className="activity-dot amber" /><strong>Your team approves</strong><p>Copy, edit, send, or export the result on your terms.</p></div></div></div></section>
    <section className="action-grid"><button className="action-card action-teal" onClick={() => navigate("inbox")}><span className="action-icon"><MessageSquare size={19} /></span><span><strong>Handle a customer</strong><small>Classify the issue and draft a reply.</small></span><ArrowRight size={16} /></button><button className="action-card action-amber" onClick={() => navigate("capture")}><span className="action-icon"><FileText size={19} /></span><span><strong>Capture a record</strong><small>Turn messy text into fields your team can use.</small></span><ArrowRight size={16} /></button><button className="action-card action-coral" onClick={() => navigate("followups")}><span className="action-icon"><Mail size={19} /></span><span><strong>Follow up with a lead</strong><small>Turn meeting notes into a specific email.</small></span><ArrowRight size={16} /></button></section>
  </>;

  const renderInbox = () => <>
    <PageHeader eyebrow="Support / inbox" title="Keep every customer request moving." description="Drop in the message as it arrived. Relay adds a category, urgency, summary, and a reply your team can edit." action={<button className="button button-primary" onClick={() => document.getElementById("ticket-form")?.scrollIntoView({ behavior: "smooth" })}><Plus size={16} />New request</button>} />
    <div className="split-layout"><div className="panel list-panel"><div className="list-toolbar"><div className="search-box"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search customers or subjects" /></div><span className="list-count">{filteredTickets.length} requests</span></div>{loading ? <div className="loading"><LoaderCircle size={17} className="spin" />Loading workspace</div> : filteredTickets.length ? filteredTickets.map(ticket => <button className={`ticket-row ${selectedTicket?.id === ticket.id ? "selected" : ""}`} key={ticket.id} onClick={() => setSelectedTicketId(ticket.id)}><span className={`avatar avatar-${ticket.priority}`}>{ticket.customerName.slice(0, 1).toUpperCase()}</span><span className="ticket-copy"><strong>{ticket.subject}</strong><small>{ticket.customerName} · {formatWhen(ticket.createdAt)}</small></span><span className="ticket-meta"><Badge tone={ticket.priority === "urgent" || ticket.priority === "high" ? "coral" : ticket.priority === "normal" ? "teal" : "neutral"}>{ticket.priority}</Badge><small>{ticket.category}</small></span></button>) : <EmptyState icon={Inbox} title="No customer requests yet." body="Start with a real email, chat message, or phone note. Nothing is preloaded." action={<button className="button button-secondary" onClick={() => document.getElementById("ticket-form")?.scrollIntoView({ behavior: "smooth" })}><Plus size={14} />Add the first request</button>} />}</div><div className="panel detail-panel">{selectedTicket ? <><div className="detail-heading"><div><span className="eyebrow">Request #{selectedTicket.id}</span><h2>{selectedTicket.subject}</h2><p>{selectedTicket.customerName}{selectedTicket.customerEmail ? ` · ${selectedTicket.customerEmail}` : ""}</p></div><Badge tone={selectedTicket.priority === "urgent" || selectedTicket.priority === "high" ? "coral" : "teal"}>{selectedTicket.priority}</Badge></div><div className="detail-tags"><Badge tone="neutral">{selectedTicket.category}</Badge><Badge tone="neutral">{selectedTicket.sentiment}</Badge><span className="source-label">via {selectedTicket.channel}</span></div><div className="source-block"><span className="eyebrow">Original message</span><p>{selectedTicket.message}</p></div><div className="ai-block"><div className="ai-block-heading"><span><Sparkles size={15} />Relay draft</span><button className="icon-button" aria-label="Copy draft" onClick={() => copy(selectedTicket.aiReply || "")}><Clipboard size={14} /></button></div><p>{selectedTicket.aiSummary}</p><textarea value={selectedTicket.aiReply || ""} readOnly rows={6} /></div><button className="button button-primary full-width" onClick={() => copy(selectedTicket.aiReply || "")}><Clipboard size={15} />Copy reply draft</button></> : <EmptyState icon={MessageSquare} title="Select a request" body="AI-generated drafts will appear here next to the original message." />}</div></div>
    <form id="ticket-form" className="panel form-panel" onSubmit={event => submit(event, "/api/ops/tickets", ticketForm, "ticket", "Support request added")}><div className="form-heading"><div><span className="eyebrow">Add real support work</span><h2>Paste the message as it arrived.</h2></div><Badge tone="teal"><Sparkles size={12} />AI triage on save</Badge></div><ExampleHint>“The amount on our latest invoice is different from the quote. Can you check it?”</ExampleHint><div className="form-grid"><label>Customer name<input required value={ticketForm.customerName} onChange={event => setTicketForm({ ...ticketForm, customerName: event.target.value })} placeholder="Asha Rao" /></label><label>Email <span className="optional">optional</span><input type="email" value={ticketForm.customerEmail} onChange={event => setTicketForm({ ...ticketForm, customerEmail: event.target.value })} placeholder="asha@company.com" /></label><label>Channel<select value={ticketForm.channel} onChange={event => setTicketForm({ ...ticketForm, channel: event.target.value })}><option>email</option><option>chat</option><option>phone note</option><option>web form</option></select></label><label className="wide">Subject<input required value={ticketForm.subject} onChange={event => setTicketForm({ ...ticketForm, subject: event.target.value })} placeholder="Invoice shows the wrong amount" /></label><label className="wide">Message<textarea required rows={5} value={ticketForm.message} onChange={event => setTicketForm({ ...ticketForm, message: event.target.value })} placeholder="Paste the customer's exact message here…" /></label></div><div className="form-actions"><span>Source text is stored with the AI result for review.</span><button className="button button-primary" disabled={busy === "ticket"}>{busy === "ticket" ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}Triage and save</button></div></form>
  </>;

  const renderCapture = () => <>
    <PageHeader eyebrow="Capture / records" title="Make messy information usable." description="Paste an invoice, order, intake note, or meeting transcript. Relay pulls out the fields your team needs to enter once and reuse." action={<label className="button button-secondary"><Upload size={15} />Load a text file<input type="file" accept=".txt,.csv,.md,.json" onChange={handleFile} hidden /></label>} />
    <div className="capture-layout"><form className="panel form-panel capture-form" onSubmit={event => submit(event, "/api/ops/records", recordForm, "record", "Record captured")}><div className="form-heading"><div><span className="eyebrow">Real source text</span><h2>What are you entering?</h2></div><Badge tone="amber"><Table2 size={12} />Stored for review</Badge></div><ExampleHint>Invoice #1048 · Vendor: Northline Office · Due: 2026-12-18 · Total: ₹48,200</ExampleHint><label>Record type<select value={recordForm.recordType} onChange={event => setRecordForm({ ...recordForm, recordType: event.target.value })}><option value="invoice">Invoice</option><option value="order">Order</option><option value="customer intake">Customer intake</option><option value="meeting note">Meeting note</option><option value="other">Other</option></select></label><label>Title <span className="optional">optional</span><input value={recordForm.title} onChange={event => setRecordForm({ ...recordForm, title: event.target.value })} placeholder="March office supply invoice" /></label><label>Paste or load the source<textarea required rows={13} value={recordForm.sourceText} onChange={event => setRecordForm({ ...recordForm, sourceText: event.target.value })} placeholder={'Invoice #1048\nVendor: Northline Office\nDue: 2026-12-18\nTotal: ₹48,200\nItems: 12 ergonomic chairs'} /></label><div className="form-actions"><span>{recordForm.sourceText.length.toLocaleString()} characters</span><button className="button button-primary" disabled={busy === "record"}>{busy === "record" ? <LoaderCircle size={15} className="spin" /> : <WandSparkles size={15} />}Extract fields</button></div></form><div className="panel records-panel"><div className="panel-heading"><div><span className="eyebrow">Recent captures</span><h2>Review before it leaves Relay.</h2></div><FileText size={18} className="muted-icon" /></div>{overview.records.length ? overview.records.slice(0, 5).map(record => <div className="record-row" key={record.id}><div className="record-top"><span className="record-title"><strong>{record.title}</strong><small>{record.recordType} · {formatWhen(record.createdAt)}</small></span><Badge tone={record.status === "needs_review" ? "amber" : "teal"}>{record.status === "needs_review" ? "review" : "ready"}</Badge></div><div className="field-preview">{record.fields.slice(0, 4).map(field => <span key={`${record.id}-${field.label}`}><b>{field.label}</b>{field.value}</span>)}</div></div>) : <EmptyState icon={Table2} title="No records captured yet." body="Use the form to turn an actual document or note into reviewable fields." />}</div></div>
  </>;

  const renderFollowups = () => <>
    <PageHeader eyebrow="Sales / follow-ups" title="Turn conversations into a next step." description="Add the lead context you already have. Relay writes a specific follow-up instead of a generic sales email." action={<button className="button button-primary" onClick={() => document.getElementById("lead-form")?.scrollIntoView({ behavior: "smooth" })}><Plus size={16} />Add a lead</button>} />
    <div className="followup-layout"><div className="panel lead-list"><div className="panel-heading"><div><span className="eyebrow">Your pipeline</span><h2>Follow-ups that have context.</h2></div><span className="list-count">{overview.leads.length} leads</span></div>{overview.leads.length ? overview.leads.map(lead => <div className="lead-row" key={lead.id}><span className="avatar avatar-lead">{lead.name.slice(0, 1).toUpperCase()}</span><div className="lead-copy"><strong>{lead.name} <small>{lead.company}</small></strong><p>{lead.nextAction}</p><span>{lead.email} · {formatWhen(lead.createdAt)}</span></div><Badge tone={lead.stage === "qualified" ? "teal" : "neutral"}>{lead.stage}</Badge><button className="icon-button" aria-label="Copy follow-up" onClick={() => copy(lead.aiDraft)}><Clipboard size={14} /></button></div>) : <EmptyState icon={Users} title="No leads yet." body="Add a real lead or meeting note and Relay will prepare the follow-up." />}</div><form id="lead-form" className="panel form-panel" onSubmit={event => submit(event, "/api/ops/leads", leadForm, "lead", "Follow-up prepared")}><div className="form-heading"><div><span className="eyebrow">Add real sales context</span><h2>Give the next email a reason.</h2></div><Badge tone="coral"><Sparkles size={12} />AI draft on save</Badge></div><ExampleHint>“Maya asked for pricing for 40 seats and wants the security overview before next week’s finance review.”</ExampleHint><label>Name<input required value={leadForm.name} onChange={event => setLeadForm({ ...leadForm, name: event.target.value })} placeholder="Rohan Mehta" /></label><label>Company<input required value={leadForm.company} onChange={event => setLeadForm({ ...leadForm, company: event.target.value })} placeholder="Northstar Foods" /></label><label>Work email<input required type="email" value={leadForm.email} onChange={event => setLeadForm({ ...leadForm, email: event.target.value })} placeholder="rohan@northstar.com" /></label><label>What happened? <span className="optional">meeting note, referral, request</span><textarea required rows={7} value={leadForm.context} onChange={event => setLeadForm({ ...leadForm, context: event.target.value })} placeholder="They asked about the onboarding timeline and said their operations lead will join the next call." /></label><div className="form-actions"><span>Relay uses only the context you provide.</span><button className="button button-primary" disabled={busy === "lead"}>{busy === "lead" ? <LoaderCircle size={15} className="spin" /> : <Send size={15} />}Draft follow-up</button></div></form></div>
    {overview.leads.length ? <div className="panel draft-strip"><div><span className="eyebrow">Latest draft</span><h2>{overview.leads[0].name} · {overview.leads[0].company}</h2><p>{overview.leads[0].aiDraft}</p></div><button className="button button-secondary" onClick={() => copy(overview.leads[0].aiDraft)}><Clipboard size={15} />Copy draft</button></div> : null}
  </>;

  return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark"><span /><span /></span><div><strong>relay</strong><small>AI operations</small></div></div><div className="workspace-switch"><span className="workspace-avatar">W</span><div><strong>Workspace</strong><small>real data only</small></div><ChevronRight size={14} /></div><nav><span className="nav-label">Workspaces</span>{navItems.map(item => { const Icon = item.icon; const count = item.count?.(overview) ?? 0; return <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => navigate(item.id)}><Icon size={17} /><span>{item.label}</span>{count > 0 ? <em>{count}</em> : null}</button>; })}</nav><div className="sidebar-note"><Sparkles size={15} /><p>AI prepares the work.<br /><b>You approve the outcome.</b></p></div><div className="sidebar-footer"><span className="online-dot" />Connected to managed data</div></aside><main className="main"><header className="topbar"><div className="crumb"><span>relay</span><ChevronRight size={13} /><strong>{navItems.find(item => item.id === view)?.label}</strong></div><div className="top-actions"><span className="top-status"><span className="online-dot" />Live workspace</span><button className="icon-button" aria-label="Notifications"><Bell size={17} /></button><span className="user-chip">YOU</span></div></header><div className="content">{view === "overview" ? renderOverview() : view === "inbox" ? renderInbox() : view === "capture" ? renderCapture() : renderFollowups()}</div></main></div>;
}
