"use client";

import { useState, useMemo, useEffect } from "react";
import { X, FileText, Code, Printer, Download, Loader2, ChevronDown } from "lucide-react";
import { Expense, Category, CATEGORIES } from "@/types/expense";
import { formatCurrency, formatDate } from "@/lib/utils";
import { ExportFormat, filterExpenses, exportCSV, exportJSON, exportPDF } from "@/lib/exportUtils";
import { format } from "date-fns";
import CategoryBadge from "./CategoryBadge";

interface Props {
  expenses: Expense[];
  onClose: () => void;
}

const FORMAT_OPTIONS: {
  id: ExportFormat;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  { id: "csv", label: "CSV", description: "Spreadsheet compatible", icon: <FileText className="h-5 w-5" /> },
  { id: "json", label: "JSON", description: "Developer friendly", icon: <Code className="h-5 w-5" /> },
  { id: "pdf", label: "PDF", description: "Print ready report", icon: <Printer className="h-5 w-5" /> },
];

export default function ExportModal({ expenses, onClose }: Props) {
  const [exportFormat, setExportFormat] = useState<ExportFormat>("csv");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
  const [filename, setFilename] = useState(`expenses-${format(new Date(), "yyyy-MM-dd")}`);
  const [isExporting, setIsExporting] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const filtered = useMemo(
    () => filterExpenses(expenses, dateFrom, dateTo, selectedCategories),
    [expenses, dateFrom, dateTo, selectedCategories]
  );

  const totalAmount = useMemo(() => filtered.reduce((sum, e) => sum + e.amount, 0), [filtered]);

  const ext = exportFormat === "csv" ? ".csv" : exportFormat === "json" ? ".json" : ".pdf";

  const toggleCategory = (cat: Category) =>
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );

  const handleExport = async () => {
    setIsExporting(true);
    await new Promise((r) => setTimeout(r, 700));
    if (exportFormat === "csv") exportCSV(filtered, filename);
    else if (exportFormat === "json") exportJSON(filtered, filename);
    else exportPDF(filtered, filename);
    setIsExporting(false);
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Export Data</h2>
            <p className="text-xs text-gray-500 mt-0.5">Configure and download your expense records</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="h-4 w-4 text-gray-500" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">

          {/* Format */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Export Format
            </p>
            <div className="grid grid-cols-3 gap-3">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setExportFormat(opt.id)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center ${
                    exportFormat === opt.id
                      ? "border-indigo-500 bg-indigo-50"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <span className={exportFormat === opt.id ? "text-indigo-600" : "text-gray-400"}>
                    {opt.icon}
                  </span>
                  <span className={`text-sm font-semibold ${exportFormat === opt.id ? "text-indigo-700" : "text-gray-700"}`}>
                    {opt.label}
                  </span>
                  <span className="text-xs text-gray-400 leading-tight">{opt.description}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Date range */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Date Range
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">From</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">To</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
                />
              </div>
            </div>
            {dateFrom && dateTo && (
              <button
                onClick={() => { setDateFrom(""); setDateTo(""); }}
                className="mt-2 text-xs text-gray-400 hover:text-gray-600"
              >
                Clear dates
              </button>
            )}
          </section>

          {/* Categories */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Categories{" "}
              <span className="font-normal normal-case text-gray-400">
                — leave blank to include all
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all ${
                      active
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
              {selectedCategories.length > 0 && (
                <button
                  onClick={() => setSelectedCategories([])}
                  className="px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600"
                >
                  Clear
                </button>
              )}
            </div>
          </section>

          {/* Filename */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Filename
            </p>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-400">
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="flex-1 px-3 py-2 text-sm focus:outline-none"
              />
              <span className="px-3 py-2 text-sm text-gray-400 bg-gray-50 border-l border-gray-200 shrink-0">
                {ext}
              </span>
            </div>
          </section>

          {/* Summary bar */}
          <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-900">
                {filtered.length}{" "}
                <span className="font-normal text-gray-500">
                  record{filtered.length !== 1 ? "s" : ""} will be exported
                </span>
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Total value: {formatCurrency(totalAmount)}
              </p>
            </div>
            <button
              onClick={() => setShowPreview((v) => !v)}
              className="flex items-center gap-1 text-xs text-indigo-600 hover:underline font-medium"
            >
              {showPreview ? "Hide" : "Show"} preview
              <ChevronDown
                className={`h-3 w-3 transition-transform ${showPreview ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {/* Preview table */}
          {showPreview && (
            filtered.length > 0 ? (
              <div className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Preview</p>
                </div>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-white border-b border-gray-100">
                      <tr>
                        <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Date</th>
                        <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Category</th>
                        <th className="text-right px-4 py-2.5 text-gray-500 font-medium">Amount</th>
                        <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filtered.map((e) => (
                        <tr key={e.id} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{formatDate(e.date)}</td>
                          <td className="px-4 py-2"><CategoryBadge category={e.category} /></td>
                          <td className="px-4 py-2 text-right font-semibold text-gray-900 whitespace-nowrap">
                            {formatCurrency(e.amount)}
                          </td>
                          <td className="px-4 py-2 text-gray-600 max-w-[160px] truncate">{e.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-sm text-gray-400 bg-gray-50 rounded-xl">
                No records match the current filters.
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting || filtered.length === 0}
            className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-w-[160px] justify-center"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Exporting…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export {filtered.length} Record{filtered.length !== 1 ? "s" : ""}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
