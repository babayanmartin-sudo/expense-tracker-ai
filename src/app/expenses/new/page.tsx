"use client";

import { useExpenses } from "@/hooks/useExpenses";
import ExpenseForm from "@/components/ExpenseForm";

export default function NewExpensePage() {
  const { addExpense } = useExpenses();

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Add Expense</h1>
        <p className="text-sm text-gray-500 mt-0.5">Record a new expense entry</p>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <ExpenseForm onSubmit={addExpense} submitLabel="Add Expense" />
      </div>
    </div>
  );
}
