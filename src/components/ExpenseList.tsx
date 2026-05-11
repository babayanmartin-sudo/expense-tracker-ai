"use client";

import { useState } from "react";
import Link from "next/link";
import { Expense, CATEGORIES, Category, ExpenseFilters } from "@/types/expense";
import { formatCurrency, formatDate, exportToCSV } from "@/lib/utils";
import CategoryBadge from "./CategoryBadge";
import { Pencil, Trash2, Download, Search, X } from "lucide-react";
import { format } from "date-fns";

interface Props {
  expenses: Expense[];
  onDelete: (id: string) => void;
}

const defaultFilters: ExpenseFilters = {
  dateFrom: "",
  dateTo: "",
  category: "",
  search: "",
};

export default function ExpenseList({ expenses, onDelete }: Props) {
  const [filters, setFilters] = useState<ExpenseFilters>(defaultFilters);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  function setFilter<K extends keyof ExpenseFilters>(key: K, value: ExpenseFilters[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  const filtered = expenses.filter((e) => {
    if (filters.category && e.category !== filters.category) return false;
    if (filters.dateFrom && e.date < filters.dateFrom) return false;
    if (filters.dateTo && e.date > filters.dateTo) return false;
    if (
      filters.search &&
      !e.description.toLowerCase().includes(filters.search.toLowerCase())
    )
      return false;
    return true;
  });

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search description…"
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={filters.category}
            onChange={(e) => setFilter("category", e.target.value as Category | "")}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            placeholder="From"
            value={filters.dateFrom}
            max={filters.dateTo || format(new Date(), "yyyy-MM-dd")}
            onChange={(e) => setFilter("dateFrom", e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="date"
            placeholder="To"
            value={filters.dateTo}
            min={filters.dateFrom}
            max={format(new Date(), "yyyy-MM-dd")}
            onChange={(e) => setFilter("dateTo", e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        {hasFilters && (
          <button
            onClick={() => setFilters(defaultFilters)}
            className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900"
          >
            <X className="h-3 w-3" /> Clear filters
          </button>
        )}
      </div>

      {/* Results header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {filtered.length} expense{filtered.length !== 1 ? "s" : ""}
          {hasFilters && " (filtered)"}
        </p>
        <button
          onClick={() => exportToCSV(filtered)}
          disabled={filtered.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center shadow-sm">
          <p className="text-gray-400 text-sm">No expenses found</p>
          {!hasFilters && (
            <Link
              href="/expenses/new"
              className="mt-3 inline-block text-indigo-600 text-sm font-medium hover:underline"
            >
              Add your first expense →
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <ul className="divide-y divide-gray-100">
            {filtered.map((expense) => (
              <li key={expense.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{expense.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <CategoryBadge category={expense.category} />
                    <span className="text-xs text-gray-400">{formatDate(expense.date)}</span>
                  </div>
                </div>
                <p className="text-base font-semibold text-gray-900 shrink-0">
                  {formatCurrency(expense.amount)}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <Link
                    href={`/expenses/${expense.id}/edit`}
                    className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  {confirmDelete === expense.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          onDelete(expense.id);
                          setConfirmDelete(null);
                        }}
                        className="px-2 py-1 text-xs rounded-md bg-red-600 text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="px-2 py-1 text-xs rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(expense.id)}
                      className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
