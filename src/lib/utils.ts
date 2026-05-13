import { Expense, Category, CATEGORY_COLORS } from "@/types/expense";
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from "date-fns";

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), "MMM d, yyyy");
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getTotalSpending(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function getMonthlySpending(expenses: Expense[]): number {
  const now = new Date();
  const start = startOfMonth(now);
  const end = endOfMonth(now);
  return expenses
    .filter((e) => {
      const d = parseISO(e.date);
      return isWithinInterval(d, { start, end });
    })
    .reduce((sum, e) => sum + e.amount, 0);
}

export function getSpendingByCategory(
  expenses: Expense[]
): { name: Category; value: number; color: string }[] {
  const map: Partial<Record<Category, number>> = {};
  for (const e of expenses) {
    map[e.category] = (map[e.category] ?? 0) + e.amount;
  }
  return Object.entries(map)
    .map(([name, value]) => ({
      name: name as Category,
      value: value as number,
      color: CATEGORY_COLORS[name as Category],
    }))
    .sort((a, b) => b.value - a.value);
}

export function getMonthlyTrend(
  expenses: Expense[]
): { month: string; amount: number }[] {
  const map: Record<string, number> = {};
  for (const e of expenses) {
    const key = format(parseISO(e.date), "MMM yyyy");
    map[key] = (map[key] ?? 0) + e.amount;
  }
  const sorted = Object.entries(map)
    .map(([month, amount]) => ({ month, amount }))
    .sort((a, b) => {
      const da = new Date(a.month);
      const db = new Date(b.month);
      return da.getTime() - db.getTime();
    });
  return sorted.slice(-6);
}

export function exportToCSV(expenses: Expense[]): void {
  const headers = ["Date", "Category", "Amount", "Description"];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toFixed(2),
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `expenses-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
