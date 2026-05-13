import { Expense, Category } from "@/types/expense";
import { format, parseISO, isWithinInterval, startOfDay, endOfDay } from "date-fns";

export type ExportFormat = "csv" | "json" | "pdf";

export function filterExpenses(
  expenses: Expense[],
  dateFrom: string,
  dateTo: string,
  categories: Category[]
): Expense[] {
  return expenses.filter((e) => {
    const d = parseISO(e.date);
    if (dateFrom && dateTo) {
      if (!isWithinInterval(d, { start: startOfDay(parseISO(dateFrom)), end: endOfDay(parseISO(dateTo)) }))
        return false;
    } else if (dateFrom) {
      if (d < startOfDay(parseISO(dateFrom))) return false;
    } else if (dateTo) {
      if (d > endOfDay(parseISO(dateTo))) return false;
    }
    if (categories.length > 0 && !categories.includes(e.category)) return false;
    return true;
  });
}

export function exportCSV(expenses: Expense[], filename: string): void {
  const headers = ["Date", "Category", "Amount", "Description"];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toFixed(2),
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
  triggerDownload(csv, `${filename}.csv`, "text/csv");
}

export function exportJSON(expenses: Expense[], filename: string): void {
  const data = expenses.map(({ date, category, amount, description }) => ({
    date,
    category,
    amount,
    description,
  }));
  triggerDownload(JSON.stringify(data, null, 2), `${filename}.json`, "application/json");
}

export function exportPDF(expenses: Expense[], filename: string): void {
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const rows = expenses
    .map(
      (e) => `<tr>
        <td>${e.date}</td>
        <td>${e.category}</td>
        <td class="right">$${e.amount.toFixed(2)}</td>
        <td>${e.description.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${filename}</title>
  <style>
    body { font-family: -apple-system, Arial, sans-serif; padding: 40px; color: #111; margin: 0; }
    h1 { font-size: 22px; font-weight: 700; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #6b7280; margin-bottom: 28px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; padding: 8px 12px; font-size: 10px; text-transform: uppercase;
         letter-spacing: .05em; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
    td { padding: 9px 12px; border-bottom: 1px solid #f3f4f6; }
    .right { text-align: right; }
    .total-row { margin-top: 20px; text-align: right; font-size: 14px; font-weight: 700; }
    @media print { @page { margin: 1cm; } body { padding: 0; } }
  </style>
</head>
<body>
  <h1>Expense Report</h1>
  <p class="meta">Generated ${format(new Date(), "MMMM d, yyyy")} &nbsp;·&nbsp; ${expenses.length} record${expenses.length !== 1 ? "s" : ""}</p>
  <table>
    <thead>
      <tr><th>Date</th><th>Category</th><th class="right">Amount</th><th>Description</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="total-row">Total: $${total.toFixed(2)}</div>
  <script>window.onload = () => window.print();<\/script>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
