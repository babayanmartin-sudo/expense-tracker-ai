import { Expense, Category } from "@/types/expense";
import { format as dateFormat, parseISO, startOfMonth, endOfMonth } from "date-fns";

export type ExportFormat = "csv" | "json" | "pdf";
export type Destination = "email" | "google-sheets" | "dropbox" | "onedrive";
export type ScheduleFrequency = "daily" | "weekly" | "monthly";
export type FilterPreset = "all" | "current-month" | "last-month";

export interface ExportTemplate {
  id: string;
  name: string;
  description: string;
  format: ExportFormat;
  filterPreset: FilterPreset;
  categories: Category[];
  emoji: string;
  colorClass: string;
}

export interface ExportRecord {
  id: string;
  templateId: string;
  templateName: string;
  destination: Destination | "download";
  format: ExportFormat;
  recordCount: number;
  totalAmount: number;
  timestamp: string;
  filename: string;
  status: "success" | "failed";
}

export interface ScheduledExport {
  id: string;
  templateId: string;
  destination: Destination;
  frequency: ScheduleFrequency;
  enabled: boolean;
  nextRun: string;
}

export interface SharedLink {
  id: string;
  token: string;
  templateId: string;
  templateName: string;
  createdAt: string;
  expiresAt: string | null;
  accessCount: number;
}

export const TEMPLATES: ExportTemplate[] = [
  {
    id: "tax-report",
    name: "Tax Report",
    description: "Full transaction history formatted for tax filing. Every expense, every category.",
    format: "csv",
    filterPreset: "all",
    categories: [],
    emoji: "🧾",
    colorClass: "emerald",
  },
  {
    id: "monthly-summary",
    name: "Monthly Summary",
    description: "Current month's expenses as a polished PDF — great for team review or personal budget check-ins.",
    format: "pdf",
    filterPreset: "current-month",
    categories: [],
    emoji: "📊",
    colorClass: "blue",
  },
  {
    id: "category-analysis",
    name: "Category Analysis",
    description: "Structured JSON grouped by category, ready to feed into dashboards or analytics pipelines.",
    format: "json",
    filterPreset: "all",
    categories: [],
    emoji: "🏷️",
    colorClass: "purple",
  },
  {
    id: "business-expenses",
    name: "Business Expenses",
    description: "Bills & Transportation only — perfect for reimbursement reports or employer submissions.",
    format: "csv",
    filterPreset: "all",
    categories: ["Bills", "Transportation"],
    emoji: "💼",
    colorClass: "orange",
  },
];

export const DESTINATIONS: { id: Destination; name: string; logo: string; tagline: string }[] = [
  { id: "email",         name: "Email",         logo: "✉️",  tagline: "Deliver exports directly to your inbox" },
  { id: "google-sheets", name: "Google Sheets", logo: "📗",  tagline: "Sync to a live, collaborative spreadsheet" },
  { id: "dropbox",       name: "Dropbox",       logo: "📦",  tagline: "Auto-save to your Dropbox on every export" },
  { id: "onedrive",      name: "OneDrive",      logo: "☁️",  tagline: "Keep exports in sync with Microsoft 365" },
];

// ── localStorage helpers ──────────────────────────────────────────────────────

const read = <T>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const getHistory     = (): ExportRecord[]   => read("v3_history", []);
export const getSchedules   = (): ScheduledExport[] => read("v3_schedules", []);
export const getConnections = (): Destination[]     => read("v3_connections", []);
export const getSharedLinks = (): SharedLink[]      => read("v3_shared_links", []);

export const saveHistory     = (v: ExportRecord[])   => write("v3_history", v);
export const saveSchedules   = (v: ScheduledExport[]) => write("v3_schedules", v);
export const saveConnections = (v: Destination[])     => write("v3_connections", v);
export const saveSharedLinks = (v: SharedLink[])      => write("v3_shared_links", v);

export const pushHistory = (record: ExportRecord) =>
  saveHistory([record, ...getHistory()].slice(0, 100));

// ── Utilities ─────────────────────────────────────────────────────────────────

export function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function generateToken(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

export function applyTemplate(expenses: Expense[], template: ExportTemplate): Expense[] {
  let result = expenses;
  if (template.filterPreset === "current-month") {
    const start = startOfMonth(new Date());
    const end   = endOfMonth(new Date());
    result = result.filter((e) => { const d = parseISO(e.date); return d >= start && d <= end; });
  } else if (template.filterPreset === "last-month") {
    const prev  = new Date(); prev.setMonth(prev.getMonth() - 1);
    const start = startOfMonth(prev);
    const end   = endOfMonth(prev);
    result = result.filter((e) => { const d = parseISO(e.date); return d >= start && d <= end; });
  }
  if (template.categories.length > 0) {
    result = result.filter((e) => template.categories.includes(e.category));
  }
  return result;
}

export function buildCSV(expenses: Expense[]): string {
  const headers = ["Date", "Category", "Amount", "Description"];
  const rows = expenses.map((e) => [e.date, e.category, e.amount.toFixed(2), `"${e.description.replace(/"/g, '""')}"`]);
  return [headers, ...rows].map((r) => r.join(",")).join("\n");
}

export function buildJSON(expenses: Expense[]): string {
  return JSON.stringify(
    expenses.map(({ date, category, amount, description }) => ({ date, category, amount, description })),
    null, 2
  );
}

export function buildPDFWindow(expenses: Expense[], title: string): void {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const rows  = expenses.map((e) =>
    `<tr><td>${e.date}</td><td>${e.category}</td><td class="r">$${e.amount.toFixed(2)}</td><td>${e.description.replace(/</g, "&lt;")}</td></tr>`
  ).join("");
  const html = `<!DOCTYPE html><html><head><title>${title}</title>
<style>body{font-family:-apple-system,Arial,sans-serif;padding:40px;color:#111}
h1{font-size:20px;margin:0 0 4px}p.s{font-size:12px;color:#6b7280;margin-bottom:24px}
table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;padding:8px 12px;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#6b7280;border-bottom:2px solid #e5e7eb}
td{padding:8px 12px;border-bottom:1px solid #f3f4f6}.r{text-align:right}
.t{margin-top:16px;text-align:right;font-weight:700;font-size:14px}
@media print{body{padding:0}}</style></head>
<body><h1>${title}</h1>
<p class="s">Generated ${dateFormat(new Date(), "MMMM d, yyyy")} · ${expenses.length} records</p>
<table><thead><tr><th>Date</th><th>Category</th><th class="r">Amount</th><th>Description</th></tr></thead>
<tbody>${rows}</tbody></table>
<div class="t">Total: $${total.toFixed(2)}</div>
<script>window.onload=()=>window.print()<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}

export function triggerDownload(content: string, filename: string, mime: string): void {
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([content], { type: mime })),
    download: filename,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

export function nextRunDate(freq: ScheduleFrequency): string {
  const d = new Date();
  if (freq === "daily")   { d.setDate(d.getDate() + 1); }
  else if (freq === "weekly")  { d.setDate(d.getDate() + 7); }
  else                         { d.setMonth(d.getMonth() + 1); d.setDate(1); }
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

export function expiryDate(option: "never" | "7d" | "30d"): string | null {
  if (option === "never") return null;
  const d = new Date();
  d.setDate(d.getDate() + (option === "7d" ? 7 : 30));
  return d.toISOString();
}

export const COLOR_CLASSES: Record<string, { border: string; bg: string; text: string; badge: string }> = {
  emerald: { border: "border-emerald-400", bg: "bg-emerald-50", text: "text-emerald-700", badge: "bg-emerald-100 text-emerald-700" },
  blue:    { border: "border-blue-400",    bg: "bg-blue-50",    text: "text-blue-700",    badge: "bg-blue-100 text-blue-700" },
  purple:  { border: "border-purple-400",  bg: "bg-purple-50",  text: "text-purple-700",  badge: "bg-purple-100 text-purple-700" },
  orange:  { border: "border-orange-400",  bg: "bg-orange-50",  text: "text-orange-700",  badge: "bg-orange-100 text-orange-700" },
};
