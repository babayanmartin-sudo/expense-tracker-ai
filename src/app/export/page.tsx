"use client";

import { useExpenses } from "@/hooks/useExpenses";
import ExportHub from "@/components/ExportHub";

export default function ExportPage() {
  const { expenses, loaded } = useExpenses();

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-gray-400">Loading…</div>
      </div>
    );
  }

  return <ExportHub expenses={expenses} />;
}
