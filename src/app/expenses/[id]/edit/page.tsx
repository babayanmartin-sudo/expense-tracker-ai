"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useExpenses } from "@/hooks/useExpenses";
import ExpenseForm from "@/components/ExpenseForm";

interface Props {
  params: Promise<{ id: string }>;
}

export default function EditExpensePage({ params }: Props) {
  const { id } = use(params);
  const router = useRouter();
  const { expenses, loaded, updateExpense } = useExpenses();

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-gray-400">Loading…</div>
      </div>
    );
  }

  const expense = expenses.find((e) => e.id === id);

  if (!expense) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <p className="text-gray-500 mb-4">Expense not found.</p>
        <button
          onClick={() => router.push("/expenses")}
          className="text-indigo-600 text-sm font-medium hover:underline"
        >
          ← Back to expenses
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Edit Expense</h1>
        <p className="text-sm text-gray-500 mt-0.5">Update the expense details</p>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <ExpenseForm
          initial={{
            date: expense.date,
            amount: expense.amount,
            category: expense.category,
            description: expense.description,
          }}
          onSubmit={(input) => updateExpense(id, input)}
          submitLabel="Save Changes"
        />
      </div>
    </div>
  );
}
