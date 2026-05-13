"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft, Zap, Cloud, Calendar, Clock, Share2,
  Download, Mail, CheckCircle2, Loader2, Trash2, RefreshCw,
  Copy, Link as LinkIcon, Globe, Plus, X,
} from "lucide-react";
import { Expense } from "@/types/expense";
import { formatCurrency } from "@/lib/utils";
import { format as dateFormat, parseISO } from "date-fns";
import {
  TEMPLATES, DESTINATIONS, COLOR_CLASSES,
  ExportRecord, ScheduledExport, SharedLink,
  Destination, ScheduleFrequency,
  applyTemplate, buildCSV, buildJSON, buildPDFWindow, triggerDownload,
  generateId, generateToken, nextRunDate, expiryDate,
  getHistory, getSchedules, getConnections, getSharedLinks,
  pushHistory, saveHistory, saveSchedules, saveConnections, saveSharedLinks,
} from "@/lib/exportCloud";

type Tab = "templates" | "destinations" | "schedule" | "history" | "share";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "templates",    label: "Templates",    icon: <Zap className="h-4 w-4" /> },
  { id: "destinations", label: "Destinations", icon: <Cloud className="h-4 w-4" /> },
  { id: "schedule",     label: "Schedule",     icon: <Calendar className="h-4 w-4" /> },
  { id: "history",      label: "History",      icon: <Clock className="h-4 w-4" /> },
  { id: "share",        label: "Share",         icon: <Share2 className="h-4 w-4" /> },
];

interface Props { expenses: Expense[] }

// ── QR Code SVG ───────────────────────────────────────────────────────────────

function QRCode({ value }: { value: string }) {
  const N = 21;
  const cell = 8;
  const pad = 10;
  const grid: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));

  // Finder patterns
  const finder = (row: number, col: number) => {
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < 7; c++) {
        const outer = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        if (r + row < N && c + col < N) grid[r + row][c + col] = outer || inner;
      }
  };
  finder(0, 0); finder(0, 14); finder(14, 0);

  // Timing patterns
  for (let i = 8; i < 13; i++) { grid[6][i] = i % 2 === 0; grid[i][6] = i % 2 === 0; }

  // Data from value string
  let ci = 0, bi = 0;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const skip = (r < 9 && c < 9) || (r < 9 && c >= 13) || (r >= 13 && c < 9)
        || (r === 6 && c >= 8 && c <= 12) || (c === 6 && r >= 8 && r <= 12);
      if (skip || grid[r][c]) continue;
      grid[r][c] = Boolean((value.charCodeAt(ci % value.length) >> (bi % 8)) & 1);
      bi++; if (bi % 8 === 0) ci++;
    }

  const W = N * cell + pad * 2;
  return (
    <svg width={W} height={W} className="rounded-xl border border-gray-200">
      <rect width={W} height={W} fill="white" />
      {grid.flatMap((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c * cell + pad} y={r * cell + pad} width={cell} height={cell} fill="#111827" /> : null
        )
      )}
    </svg>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ExportHub({ expenses }: Props) {
  const [tab, setTab] = useState<Tab>("templates");

  // Persisted state — loaded after mount to avoid hydration mismatch
  const [history,     setHistory]     = useState<ExportRecord[]>([]);
  const [schedules,   setSchedules]   = useState<ScheduledExport[]>([]);
  const [connections, setConnections] = useState<Destination[]>([]);
  const [sharedLinks, setSharedLinks] = useState<SharedLink[]>([]);

  useEffect(() => {
    setHistory(getHistory());
    setSchedules(getSchedules());
    setConnections(getConnections());
    setSharedLinks(getSharedLinks());
  }, []);

  // ── Templates tab state ──────────────────────────────────────────────────
  const [exportingId,  setExportingId]  = useState<string | null>(null);
  const [successId,    setSuccessId]    = useState<string | null>(null);
  const [pickerOpen,   setPickerOpen]   = useState<string | null>(null); // template id
  const [emailTarget,  setEmailTarget]  = useState("");

  const runExport = useCallback(
    async (templateId: string, dest: Destination | "download") => {
      const template = TEMPLATES.find((t) => t.id === templateId)!;
      const filtered = applyTemplate(expenses, template);
      setPickerOpen(null);
      setExportingId(templateId);
      await new Promise((r) => setTimeout(r, 900));

      if (dest === "download" || dest === "email") {
        const filename = `${template.id}-${dateFormat(new Date(), "yyyy-MM-dd")}`;
        if (template.format === "csv")  triggerDownload(buildCSV(filtered), `${filename}.csv`, "text/csv");
        if (template.format === "json") triggerDownload(buildJSON(filtered), `${filename}.json`, "application/json");
        if (template.format === "pdf")  buildPDFWindow(filtered, template.name);
      }

      const record: ExportRecord = {
        id: generateId(),
        templateId: template.id,
        templateName: template.name,
        destination: dest,
        format: template.format,
        recordCount: filtered.length,
        totalAmount: filtered.reduce((s, e) => s + e.amount, 0),
        timestamp: new Date().toISOString(),
        filename: `${template.id}-${dateFormat(new Date(), "yyyy-MM-dd")}.${template.format}`,
        status: "success",
      };
      pushHistory(record);
      setHistory(getHistory());
      setExportingId(null);
      setSuccessId(templateId);
      setTimeout(() => setSuccessId(null), 2500);
    },
    [expenses]
  );

  // ── Destinations tab state ───────────────────────────────────────────────
  const [connectingId, setConnectingId] = useState<Destination | null>(null);
  const [emailAddr,    setEmailAddr]    = useState("");
  const [emailSaved,   setEmailSaved]   = useState(false);
  const [configuring,  setConfiguring]  = useState<Destination | null>(null);

  const connect = async (id: Destination) => {
    setConnectingId(id);
    await new Promise((r) => setTimeout(r, 1400));
    const updated = [...connections, id];
    saveConnections(updated);
    setConnections(updated);
    setConnectingId(null);
  };
  const disconnect = (id: Destination) => {
    const updated = connections.filter((c) => c !== id);
    saveConnections(updated);
    setConnections(updated);
  };

  // ── Schedule tab state ───────────────────────────────────────────────────
  const [newSched, setNewSched] = useState<{
    templateId: string; destination: Destination; frequency: ScheduleFrequency;
  }>({ templateId: TEMPLATES[0].id, destination: "email", frequency: "weekly" });
  const [savingSched, setSavingSched] = useState(false);

  const addSchedule = async () => {
    setSavingSched(true);
    await new Promise((r) => setTimeout(r, 700));
    const s: ScheduledExport = {
      id: generateId(),
      ...newSched,
      enabled: true,
      nextRun: nextRunDate(newSched.frequency),
    };
    const updated = [...schedules, s];
    saveSchedules(updated);
    setSchedules(updated);
    setSavingSched(false);
  };

  const toggleSchedule = (id: string) => {
    const updated = schedules.map((s) => s.id === id ? { ...s, enabled: !s.enabled } : s);
    saveSchedules(updated);
    setSchedules(updated);
  };

  const deleteSchedule = (id: string) => {
    const updated = schedules.filter((s) => s.id !== id);
    saveSchedules(updated);
    setSchedules(updated);
  };

  // ── Share tab state ──────────────────────────────────────────────────────
  const [shareTemplateId, setShareTemplateId] = useState(TEMPLATES[0].id);
  const [shareExpiry,     setShareExpiry]     = useState<"never" | "7d" | "30d">("7d");
  const [generatingLink,  setGeneratingLink]  = useState(false);
  const [newLink,         setNewLink]         = useState<SharedLink | null>(null);
  const [copied,          setCopied]          = useState(false);

  const generateLink = async () => {
    setGeneratingLink(true);
    await new Promise((r) => setTimeout(r, 1000));
    const template = TEMPLATES.find((t) => t.id === shareTemplateId)!;
    const link: SharedLink = {
      id: generateId(),
      token: generateToken(),
      templateId: shareTemplateId,
      templateName: template.name,
      createdAt: new Date().toISOString(),
      expiresAt: expiryDate(shareExpiry),
      accessCount: 0,
    };
    const updated = [link, ...sharedLinks];
    saveSharedLinks(updated);
    setSharedLinks(updated);
    setNewLink(link);
    setGeneratingLink(false);
  };

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`https://expenseai.app/share/${token}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const revokeLink = (id: string) => {
    const updated = sharedLinks.filter((l) => l.id !== id);
    saveSharedLinks(updated);
    setSharedLinks(updated);
    if (newLink?.id === id) setNewLink(null);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Link href="/" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors">
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Export Hub</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Connect your data to the tools you already use
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <RefreshCw className="h-3 w-3" />
          {expenses.length} records available
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.icon}
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* ── TEMPLATES ──────────────────────────────────────────────────────── */}
      {tab === "templates" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Pre-configured export profiles. One click to get the right data in the right format.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TEMPLATES.map((tpl) => {
              const colors = COLOR_CLASSES[tpl.colorClass];
              const count  = applyTemplate(expenses, tpl).length;
              const isExporting = exportingId === tpl.id;
              const isSuccess   = successId   === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className={`relative bg-white rounded-2xl border-2 ${colors.border} p-5 flex flex-col gap-3`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{tpl.emoji}</span>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">{tpl.name}</p>
                        <span className={`inline-block mt-0.5 text-xs px-2 py-0.5 rounded-full font-medium ${colors.badge}`}>
                          {tpl.format.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-gray-400">{count} records</span>
                  </div>

                  <p className="text-xs text-gray-500 leading-relaxed">{tpl.description}</p>

                  {tpl.categories.length > 0 && (
                    <p className="text-xs text-gray-400">
                      Filters: {tpl.categories.join(", ")}
                    </p>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 mt-auto">
                    <button
                      onClick={() => runExport(tpl.id, "download")}
                      disabled={isExporting || isSuccess}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                        isSuccess
                          ? "bg-green-100 text-green-700"
                          : `${colors.bg} ${colors.text} hover:opacity-80`
                      } disabled:cursor-not-allowed`}
                    >
                      {isExporting ? (
                        <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Exporting…</>
                      ) : isSuccess ? (
                        <><CheckCircle2 className="h-3.5 w-3.5" /> Exported!</>
                      ) : (
                        <><Download className="h-3.5 w-3.5" /> Download</>
                      )}
                    </button>
                    <div className="relative">
                      <button
                        onClick={() => setPickerOpen(pickerOpen === tpl.id ? null : tpl.id)}
                        disabled={isExporting}
                        className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
                      >
                        <Cloud className="h-3.5 w-3.5" /> Send to…
                      </button>
                      {pickerOpen === tpl.id && (
                        <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-10 overflow-hidden">
                          {DESTINATIONS.map((d) => (
                            <button
                              key={d.id}
                              onClick={() => {
                                if (d.id === "email") {
                                  setEmailTarget(tpl.id);
                                  setPickerOpen(null);
                                } else {
                                  runExport(tpl.id, d.id);
                                }
                              }}
                              className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs hover:bg-gray-50 transition-colors text-left ${
                                !connections.includes(d.id) && d.id !== "email" ? "opacity-40" : ""
                              }`}
                            >
                              <span>{d.logo}</span>
                              <span className="font-medium text-gray-700">{d.name}</span>
                              {!connections.includes(d.id) && d.id !== "email" && (
                                <span className="ml-auto text-gray-400">—</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline email compose */}
                  {emailTarget === tpl.id && (
                    <div className="mt-1 p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
                      <p className="text-xs font-medium text-gray-700">Send via Email</p>
                      <input
                        type="email"
                        placeholder="recipient@example.com"
                        value={emailAddr}
                        onChange={(e) => setEmailAddr(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => { runExport(tpl.id, "email"); setEmailTarget(""); }}
                          className="flex-1 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-1"
                        >
                          <Mail className="h-3 w-3" /> Send
                        </button>
                        <button onClick={() => setEmailTarget("")} className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700">
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── DESTINATIONS ───────────────────────────────────────────────────── */}
      {tab === "destinations" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Connect cloud services to send exports automatically. Connected services unlock the "Send to…" menu on every template.
          </p>
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
            {DESTINATIONS.map((d) => {
              const connected  = connections.includes(d.id);
              const connecting = connectingId === d.id;
              return (
                <div key={d.id} className="px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{d.logo}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{d.name}</p>
                          {connected && (
                            <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                              <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full" />
                              Connected
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{d.tagline}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {connected && d.id === "email" && (
                        <button
                          onClick={() => setConfiguring(configuring === d.id ? null : d.id)}
                          className="text-xs text-indigo-600 hover:underline font-medium"
                        >
                          Configure
                        </button>
                      )}
                      {connected ? (
                        <button
                          onClick={() => disconnect(d.id)}
                          className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                          Disconnect
                        </button>
                      ) : (
                        <button
                          onClick={() => connect(d.id)}
                          disabled={connecting}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-60"
                        >
                          {connecting ? <><Loader2 className="h-3 w-3 animate-spin" /> Connecting…</> : <><Plus className="h-3 w-3" /> Connect</>}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Email config form */}
                  {d.id === "email" && configuring === "email" && (
                    <div className="p-3 bg-gray-50 rounded-xl space-y-2">
                      <p className="text-xs font-medium text-gray-700">Default recipient address</p>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={emailAddr}
                          onChange={(e) => setEmailAddr(e.target.value)}
                          placeholder="you@example.com"
                          className="flex-1 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                        <button
                          onClick={() => { setEmailSaved(true); setConfiguring(null); setTimeout(() => setEmailSaved(false), 2500); }}
                          className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                          {emailSaved ? "Saved!" : "Save"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Google Sheets — connected state shows mock spreadsheet info */}
                  {d.id === "google-sheets" && connected && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                      <span>📄</span>
                      <span>Syncing to <span className="font-medium text-gray-700">ExpenseAI Tracker</span></span>
                      <span className="ml-auto text-emerald-600 font-medium">Live</span>
                    </div>
                  )}

                  {/* Dropbox / OneDrive — connected state shows mock folder */}
                  {(d.id === "dropbox" || d.id === "onedrive") && connected && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                      <span>📁</span>
                      <span>Saving to <span className="font-medium text-gray-700">/ExpenseAI/exports/</span></span>
                      <span className="ml-auto text-emerald-600 font-medium">Ready</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── SCHEDULE ───────────────────────────────────────────────────────── */}
      {tab === "schedule" && (
        <div className="space-y-6">
          <p className="text-sm text-gray-500">
            Set up recurring exports that run automatically. Requires at least one connected destination.
          </p>

          {/* New schedule form */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <p className="text-sm font-semibold text-gray-900">Create Schedule</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Template</label>
                <select
                  value={newSched.templateId}
                  onChange={(e) => setNewSched((s) => ({ ...s, templateId: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Destination</label>
                <select
                  value={newSched.destination}
                  onChange={(e) => setNewSched((s) => ({ ...s, destination: e.target.value as Destination }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {DESTINATIONS.map((d) => (
                    <option key={d.id} value={d.id} disabled={!connections.includes(d.id) && d.id !== "email"}>
                      {d.logo} {d.name}{!connections.includes(d.id) && d.id !== "email" ? " (not connected)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Frequency</label>
                <select
                  value={newSched.frequency}
                  onChange={(e) => setNewSched((s) => ({ ...s, frequency: e.target.value as ScheduleFrequency }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
            <button
              onClick={addSchedule}
              disabled={savingSched}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {savingSched ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><Plus className="h-4 w-4" /> Add Schedule</>}
            </button>
          </div>

          {/* Active schedules */}
          {schedules.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
              {schedules.map((s) => {
                const tpl  = TEMPLATES.find((t) => t.id === s.templateId);
                const dest = DESTINATIONS.find((d) => d.id === s.destination);
                return (
                  <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span>{tpl?.emoji}</span>
                        <p className="text-sm font-medium text-gray-900">{tpl?.name}</p>
                        <span className="text-xs text-gray-400">→ {dest?.logo} {dest?.name}</span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5 capitalize">
                        {s.frequency} · Next run {dateFormat(parseISO(s.nextRun), "MMM d 'at' h:mm a")}
                      </p>
                    </div>
                    {/* Toggle */}
                    <button
                      onClick={() => toggleSchedule(s.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${s.enabled ? "bg-indigo-600" : "bg-gray-200"}`}
                    >
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${s.enabled ? "translate-x-4" : "translate-x-0.5"}`} />
                    </button>
                    <button onClick={() => deleteSchedule(s.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {schedules.length === 0 && (
            <div className="text-center py-10 text-gray-400 text-sm bg-gray-50 rounded-2xl">
              No schedules yet. Create one above.
            </div>
          )}
        </div>
      )}

      {/* ── HISTORY ────────────────────────────────────────────────────────── */}
      {tab === "history" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">A log of every export run from this device.</p>
            {history.length > 0 && (
              <button
                onClick={() => { saveHistory([]); setHistory([]); }}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors"
              >
                Clear all
              </button>
            )}
          </div>

          {history.length > 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
              {history.map((r) => {
                const dest = DESTINATIONS.find((d) => d.id === r.destination);
                return (
                  <div key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="text-sm shrink-0 text-gray-400">
                      {dest ? dest.logo : "💾"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">{r.templateName}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {dateFormat(parseISO(r.timestamp), "MMM d, yyyy 'at' h:mm a")} · {r.recordCount} records · {formatCurrency(r.totalAmount)}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                      r.status === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"
                    }`}>
                      {r.format.toUpperCase()}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                      r.status === "success" ? "bg-gray-100 text-gray-600" : "bg-red-100 text-red-600"
                    }`}>
                      {r.status}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-400 text-sm bg-gray-50 rounded-2xl">
              No exports yet. Use a template to get started.
            </div>
          )}
        </div>
      )}

      {/* ── SHARE ──────────────────────────────────────────────────────────── */}
      {tab === "share" && (
        <div className="space-y-6">
          <p className="text-sm text-gray-500">
            Generate a shareable link for any export template. Anyone with the link can download a snapshot.
          </p>

          {/* Generator */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <p className="text-sm font-semibold text-gray-900">Generate Link</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Template</label>
                <select
                  value={shareTemplateId}
                  onChange={(e) => { setShareTemplateId(e.target.value); setNewLink(null); }}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Link expires</label>
                <select
                  value={shareExpiry}
                  onChange={(e) => { setShareExpiry(e.target.value as "never" | "7d" | "30d"); setNewLink(null); }}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="7d">In 7 days</option>
                  <option value="30d">In 30 days</option>
                  <option value="never">Never</option>
                </select>
              </div>
            </div>
            <button
              onClick={generateLink}
              disabled={generatingLink}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {generatingLink
                ? <><Loader2 className="h-4 w-4 animate-spin" /> Generating…</>
                : <><LinkIcon className="h-4 w-4" /> Generate Link</>}
            </button>

            {/* New link result */}
            {newLink && (
              <div className="mt-1 p-4 bg-indigo-50 rounded-xl border border-indigo-200 space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-indigo-500 shrink-0" />
                  <code className="flex-1 text-xs text-indigo-800 bg-white px-3 py-1.5 rounded-lg border border-indigo-200 truncate">
                    https://expenseai.app/share/{newLink.token}
                  </code>
                  <button
                    onClick={() => copyLink(newLink.token)}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
                  >
                    {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                <div className="flex items-start gap-6">
                  <QRCode value={`https://expenseai.app/share/${newLink.token}`} />
                  <div className="text-xs text-indigo-700 space-y-1.5 pt-1">
                    <p><span className="font-medium">Template:</span> {newLink.templateName}</p>
                    <p><span className="font-medium">Created:</span> {dateFormat(parseISO(newLink.createdAt), "MMM d, yyyy")}</p>
                    <p>
                      <span className="font-medium">Expires:</span>{" "}
                      {newLink.expiresAt ? dateFormat(parseISO(newLink.expiresAt), "MMM d, yyyy") : "Never"}
                    </p>
                    <p className="text-indigo-500 pt-1">
                      Scan the QR code or share the link above.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Existing links */}
          {sharedLinks.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Active Links</p>
              <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                {sharedLinks.map((l) => (
                  <div key={l.id} className="flex items-center gap-3 px-5 py-3.5">
                    <LinkIcon className="h-3.5 w-3.5 text-gray-300 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">{l.templateName}</p>
                      <p className="text-xs text-gray-400 mt-0.5 font-mono truncate">
                        /share/{l.token}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-gray-500">{l.accessCount} views</p>
                      <p className="text-xs text-gray-400">
                        {l.expiresAt ? `Exp. ${dateFormat(parseISO(l.expiresAt), "MMM d")}` : "No expiry"}
                      </p>
                    </div>
                    <button
                      onClick={() => copyLink(l.token)}
                      className="p-1.5 text-gray-300 hover:text-indigo-600 transition-colors"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => revokeLink(l.id)}
                      className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
