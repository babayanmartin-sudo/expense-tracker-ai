"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Category, CATEGORIES } from "@/types/expense";
import { ExpenseInput } from "@/hooks/useExpenses";
import { format } from "date-fns";

interface Props {
  initial?: ExpenseInput;
  onSubmit: (input: ExpenseInput) => void;
  submitLabel?: string;
}

const empty: ExpenseInput = {
  date: format(new Date(), "yyyy-MM-dd"),
  amount: 0,
  category: "Food",
  description: "",
};

export default function ExpenseForm({ initial, onSubmit, submitLabel = "Save Expense" }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<ExpenseInput>(initial ?? empty);
  const [errors, setErrors] = useState<Partial<Record<keyof ExpenseInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.date) e.date = "Date is required";
    if (!form.amount || form.amount <= 0) e.amount = "Amount must be greater than 0";
    if (form.amount > 1_000_000) e.amount = "Amount is too large";
    if (!form.description.trim()) e.description = "Description is required";
    if (form.description.trim().length > 200) e.description = "Max 200 characters";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    onSubmit({ ...form, description: form.description.trim() });
    router.push("/expenses");
  }

  function field(key: keyof ExpenseInput, value: string | number) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Date */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
        <input
          type="date"
          value={form.date}
          max={format(new Date(), "yyyy-MM-dd")}
          onChange={(e) => field("date", e.target.value)}
          className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
            errors.date ? "border-red-400" : "border-gray-300"
          }`}
        />
        {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
      </div>

      {/* Amount */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Amount (USD)</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={form.amount || ""}
            onChange={(e) => field("amount", parseFloat(e.target.value) || 0)}
            className={`w-full rounded-lg border pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.amount ? "border-red-400" : "border-gray-300"
            }`}
          />
        </div>
        {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
        <select
          value={form.category}
          onChange={(e) => field("category", e.target.value as Category)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          rows={3}
          placeholder="What was this expense for?"
          value={form.description}
          onChange={(e) => field("description", e.target.value)}
          className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none ${
            errors.description ? "border-red-400" : "border-gray-300"
          }`}
        />
        <div className="flex justify-between mt-1">
          {errors.description ? (
            <p className="text-xs text-red-600">{errors.description}</p>
          ) : (
            <span />
          )}
          <p className="text-xs text-gray-400">{form.description.length}/200</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
