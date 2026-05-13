"use client";

import { useState } from "react";
import Link from "next/link";
import { useExpenses } from "@/hooks/useExpenses";
import SummaryCards from "@/components/SummaryCards";
import SpendingCharts from "@/components/SpendingCharts";
import CategoryBadge from "@/components/CategoryBadge";
import ExportModal from "@/components/ExportModal";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PlusCircle, Upload } from "lucide-react";

export default function DashboardPage() {
  const { expenses, loaded } = useExpenses();
  const [showExport, setShowExport] = useState(false);
  const recent = expenses.slice(0, 5);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-gray-400">Loading…</div>
      </div>
    );
  }

  return (
    <>
      {showExport && (
        <ExportModal expenses={expenses} onClose={() => setShowExport(false)} />
      )}
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Overview of your spending</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowExport(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Upload className="h-4 w-4" />
            Export Data
          </button>
          <Link
            href="/expenses/new"
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            Add Expense
          </Link>
        </div>
      </div>

      <SummaryCards expenses={expenses} />
      <SpendingCharts expenses={expenses} />

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">Recent Expenses</h2>
          <Link href="/expenses" className="text-xs text-indigo-600 hover:underline font-medium">
            View all →
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 text-sm mb-3">No expenses yet</p>
            <Link
              href="/expenses/new"
              className="inline-block text-indigo-600 text-sm font-medium hover:underline"
            >
              Add your first expense →
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {recent.map((expense) => (
              <li key={expense.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{expense.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <CategoryBadge category={expense.category} />
                    <span className="text-xs text-gray-400">{formatDate(expense.date)}</span>
                  </div>
                </div>
                <span className="text-sm font-semibold text-gray-900 shrink-0">
                  {formatCurrency(expense.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
    </>
  );
}
