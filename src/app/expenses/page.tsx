"use client";

import Link from "next/link";
import { useExpenses } from "@/hooks/useExpenses";
import ExpenseList from "@/components/ExpenseList";
import { PlusCircle } from "lucide-react";

export default function ExpensesPage() {
  const { expenses, loaded, deleteExpense } = useExpenses();

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-gray-400">Loading…</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage and filter all your expenses</p>
        </div>
        <Link
          href="/expenses/new"
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <PlusCircle className="h-4 w-4" />
          Add Expense
        </Link>
      </div>

      <ExpenseList expenses={expenses} onDelete={deleteExpense} />
    </div>
  );
}
