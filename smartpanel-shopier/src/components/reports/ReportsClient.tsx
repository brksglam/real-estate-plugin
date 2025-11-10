"use client";

import { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";

type ReportItem = {
  id: string;
  filters: Record<string, unknown>;
  metrics: {
    total?: number;
    excluded?: number;
    avgPrice?: number;
    topLocations?: string[];
    fsboRate?: number;
    suspicious?: Array<{ title: string; price: number; reason: string }>;
    keywords?: Record<string, number>;
  };
  suspiciousCount: number;
  createdAt: string;
};

export function ReportsClient() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchReports();
  }, []);

  async function fetchReports() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/reports");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message ?? "Raporlar alınamadı.");
      }
      setReports(data.data?.reports ?? data.reports ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Raporlar yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }

  const csvContent = useMemo(() => {
    if (!reports.length) return "";
    const headers = [
      "Tarih",
      "Analiz Edilen",
      "Hariç Tutulan",
      "Ortalama Fiyat",
      "FSBO Oranı",
      "Aykırı İlan",
    ];
    const rows = reports.map((report) => [
      new Date(report.createdAt).toLocaleString("tr-TR"),
      report.metrics.total ?? 0,
      report.metrics.excluded ?? 0,
      report.metrics.avgPrice ?? 0,
      `${Math.round((report.metrics.fsboRate ?? 0) * 100)}%`,
      report.suspiciousCount,
    ]);

    return [headers, ...rows]
      .map((row) => row.map((value) => `"${value}"`).join(","))
      .join("\n");
  }, [reports]);

  function downloadCSV() {
    if (!csvContent) return;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartpanel-analizler-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadPDF() {
    if (!reports.length) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.text("SmartPanel Analiz Raporu", 14, 20);
    doc.setFont("helvetica", "normal");

    reports.slice(0, 10).forEach((report, index) => {
      const y = 32 + index * 22;
      doc.text(`Tarih: ${new Date(report.createdAt).toLocaleString("tr-TR")}`, 14, y);
      doc.text(
        `Analiz Edilen: ${report.metrics.total ?? 0} | Hariç Tutulan: ${report.metrics.excluded ?? 0}`,
        14,
        y + 6
      );
      doc.text(
        `Ort. Fiyat: ${formatCurrency(report.metrics.avgPrice ?? 0)} | FSBO Oranı: ${Math.round(
          (report.metrics.fsboRate ?? 0) * 100
        )}%`,
        14,
        y + 12
      );
      doc.text(`Aykırı İlan: ${report.suspiciousCount}`, 14, y + 18);
    });

    doc.save(`smartpanel-analizler-${Date.now()}.pdf`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={fetchReports}
          className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
        >
          Yenile
        </button>
        <button
          onClick={downloadCSV}
          disabled={!reports.length}
          className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          CSV Olarak İndir
        </button>
        <button
          onClick={downloadPDF}
          disabled={!reports.length}
          className="inline-flex items-center rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-sky-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          PDF Olarak İndir
        </button>
      </div>

      {loading ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
          Raporlar yükleniyor...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200">
          {error}
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
          Henüz analiz kaydı bulunmuyor. Önce bir analiz çalıştırın.
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <article
              key={report.id}
              className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
            >
              <header className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-white">
                  {new Date(report.createdAt).toLocaleString("tr-TR")}
                </h3>
                <span className="inline-flex items-center rounded-full border border-slate-700 px-3 py-1 text-xs uppercase tracking-wide text-slate-400">
                  {report.metrics.total ?? 0} ilan analiz edildi
                </span>
              </header>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoChip
                  label="Ortalama Fiyat"
                  value={formatCurrency(report.metrics.avgPrice ?? 0)}
                />
                <InfoChip
                  label="FSBO Oranı"
                  value={`${Math.round((report.metrics.fsboRate ?? 0) * 100)}%`}
                />
                <InfoChip
                  label="Filtrelenen"
                  value={`${report.metrics.excluded ?? 0}`}
                />
                <InfoChip
                  label="Aykırı İlan"
                  value={`${report.suspiciousCount}`}
                />
              </div>
              {report.metrics.topLocations && (
                <div className="text-sm text-slate-300">
                  <span className="font-semibold text-slate-100">
                    Popüler Lokasyonlar:
                  </span>{" "}
                  {report.metrics.topLocations.join(", ")}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-200">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-base font-semibold text-white">{value}</p>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

