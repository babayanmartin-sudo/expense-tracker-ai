"use client";

import { useState, useEffect, useCallback } from "react";
import { Expense, Category } from "@/types/expense";
import { loadExpenses, saveExpenses } from "@/lib/storage";
import { generateId } from "@/lib/utils";

export type ExpenseInput = Omit<Expense, "id" | "createdAt">;

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setExpenses(loadExpenses());
    setLoaded(true);
  }, []);

  const persist = useCallback((updated: Expense[]) => {
    setExpenses(updated);
    saveExpenses(updated);
  }, []);

  const addExpense = useCallback(
    (input: ExpenseInput) => {
      const expense: Expense = {
        ...input,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      persist([expense, ...expenses]);
      return expense;
    },
    [expenses, persist]
  );

  const updateExpense = useCallback(
    (id: string, input: ExpenseInput) => {
      persist(
        expenses.map((e) => (e.id === id ? { ...e, ...input } : e))
      );
    },
    [expenses, persist]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist(expenses.filter((e) => e.id !== id));
    },
    [expenses, persist]
  );

  return { expenses, loaded, addExpense, updateExpense, deleteExpense };
}
