"use client";

import { Expense } from "@/types/expense";
import {
  formatCurrency,
  getTotalSpending,
  getMonthlySpending,
  getSpendingByCategory,
} from "@/lib/utils";
import { TrendingUp, Calendar, Tag, Receipt } from "lucide-react";

export default function SummaryCards({ expenses }: { expenses: Expense[] }) {
  const total = getTotalSpending(expenses);
  const monthly = getMonthlySpending(expenses);
  const byCategory = getSpendingByCategory(expenses);
  const topCategory = byCategory[0];

  const cards = [
    {
      label: "Total Spending",
      value: formatCurrency(total),
      sub: `${expenses.length} expense${expenses.length !== 1 ? "s" : ""}`,
      icon: Receipt,
      color: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "This Month",
      value: formatCurrency(monthly),
      sub: new Date().toLocaleString("default", { month: "long", year: "numeric" }),
      icon: Calendar,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Top Category",
      value: topCategory?.name ?? "—",
      sub: topCategory ? formatCurrency(topCategory.value) : "No data",
      icon: Tag,
      color: "text-violet-600 bg-violet-50",
    },
    {
      label: "Avg per Expense",
      value: expenses.length ? formatCurrency(total / expenses.length) : "—",
      sub: "across all time",
      icon: TrendingUp,
      color: "text-amber-600 bg-amber-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, sub, icon: Icon, color }) => (
        <div key={label} className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-gray-500">{label}</p>
            <div className={`p-2 rounded-lg ${color}`}>
              <Icon className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-gray-900 truncate">{value}</p>
          <p className="text-xs text-gray-400 mt-1">{sub}</p>
        </div>
      ))}
    </div>
  );
}
