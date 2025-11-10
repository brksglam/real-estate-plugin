"use client";

import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";

import type { AnalysisPayload } from "@/lib/analyzer";
import { DashboardCharts } from "./DashboardCharts";

type AnalyzeResultProps = {
  data: AnalysisPayload | null;
  loading?: boolean;
};

export function AnalyzeResult({ data, loading }: AnalyzeResultProps) {
  const [exporting, setExporting] = useState(false);

  const topKeywords = useMemo(() => {
    if (!data?.metrics.keywordFrequency) {
      return [];
    }
    return Object.entries(data.metrics.keywordFrequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [data]);

  if (!data) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-slate-400">
        {loading
          ? "Analiz hazırlanıyor..."
          : "Sonuçları görmek için bir filtre URL’si analiz edin."}
      </div>
    );
  }

  const { listings, metrics } = data;

  return (
    <div className="space-y-8">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Analiz Edilen İlan" value={`${metrics.totalListings}`} subtitle="İlk 2 sayfadan toplanan ilan adedi" />
        <MetricCard
          title="Ortalama Fiyat"
          value={formatCurrency(metrics.avgPrice)}
          subtitle="Filtre kapsamındaki ortalama fiyat"
        />
        <MetricCard
          title="Ortalama m² Fiyatı"
          value={formatCurrency(metrics.avgPricePerSqm)}
          subtitle="Alanın raporlanabildiği ilanlar için"
        />
        <MetricCard
          title="FSBO Oranı"
          value={`${Math.round(metrics.fsboRate * 100)}%`}
          subtitle={`${metrics.fsboCount} ilan sahibinden olarak işaretlendi`}
        />
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Fırsat Skoru
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Ortalama fiyatın %20 altındaki ilanlar fırsat olarak işaretlenir.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => exportToCsv(listings, metrics)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              CSV Olarak Dışa Aktar
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  await exportToPdf(listings, metrics);
                } finally {
                  setExporting(false);
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              PDF Raporu İndir
            </button>
          </div>
        </header>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm text-slate-200">
            <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">Başlık</th>
                <th className="px-4 py-3">Fiyat</th>
                <th className="px-4 py-3">m²</th>
                <th className="px-4 py-3">Adres</th>
                <th className="px-4 py-3">FSBO</th>
                <th className="px-4 py-3">Fırsat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {listings.map((listing) => (
                <tr key={listing.url} className="hover:bg-slate-900/60">
                  <td className="px-4 py-3">
                    <a
                      href={listing.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-sky-100"
                    >
                      {listing.title}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-emerald-300">
                    {formatCurrency(listing.price)}
                  </td>
                  <td className="px-4 py-3">
                    {listing.area ? `${listing.area} m²` : "-"}
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {[listing.location.city, listing.location.district]
                      .filter(Boolean)
                      .join(" / ") || listing.location.raw}
                  </td>
                  <td className="px-4 py-3">
                    {listing.fsbo ? (
                      <span className="inline-flex rounded-md bg-amber-500/20 px-2 py-1 text-xs font-semibold text-amber-300">
                        Sahibinden
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Emlakçı</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {listing.isOpportunity ? (
                      <span className="inline-flex rounded-md bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-300">
                        Fırsat
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DashboardCharts metrics={metrics} />

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <h3 className="text-lg font-semibold text-white">Anahtar Kelimeler</h3>
        <p className="mt-1 text-sm text-slate-400">
          Açıklamalarda en sık geçen kelimeler, müşteri beklentilerini anlamak için önemlidir.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {topKeywords.length ? (
            topKeywords.map(([keyword, count]) => (
              <span
                key={keyword}
                className="inline-flex items-center gap-2 rounded-full bg-slate-800/70 px-3 py-1 text-sm font-medium text-slate-200"
              >
                #{keyword}{" "}
                <span className="rounded-full bg-slate-900/80 px-2 py-0.5 text-xs text-slate-400">
                  {count}
                </span>
              </span>
            ))
          ) : (
            <span className="text-sm text-slate-400">
              Anahtar kelime analizi için yeterli veri bulunamadı.
            </span>
          )}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string;
  subtitle?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
      <p className="text-sm font-semibold text-slate-300">{title}</p>
      <h3 className="mt-2 text-3xl font-bold text-white">{value}</h3>
      {subtitle ? (
        <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
      ) : null}
    </div>
  );
}

function exportToCsv(
  listings: AnalysisPayload["listings"],
  metrics: AnalysisPayload["metrics"]
) {
  const headers = [
    "Baslik",
    "Fiyat",
    "Metrekare",
    "Sehir",
    "Ilce",
    "FSBO",
    "Firsat",
    "URL",
  ];

  const rows = listings.map((listing) => [
    wrap(listing.title),
    listing.price,
    listing.area ?? "",
    listing.location.city ?? "",
    listing.location.district ?? "",
    listing.fsbo ? "Evet" : "Hayır",
    listing.isOpportunity ? "Evet" : "Hayır",
    listing.url,
  ]);

  rows.unshift([
    "Toplam İlan",
    metrics.totalListings,
    "",
    "",
    "",
    metrics.fsboCount,
    metrics.opportunityCount,
    "",
  ]);

  const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join(
    "\n"
  );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `smartpanel-analiz-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function exportToPdf(
  listings: AnalysisPayload["listings"],
  metrics: AnalysisPayload["metrics"]
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SmartPanel PRO - İlan Analiz Raporu", 40, 60);

  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Toplam ilan: ${metrics.totalListings} | Ortalama fiyat: ${formatCurrency(metrics.avgPrice)} | FSBO oranı: ${Math.round(metrics.fsboRate * 100)}%`,
    40,
    90
  );

  const tableStart = 130;
  const columnWidths = [220, 80, 80, 150];
  let y = tableStart;

  doc.setFont("helvetica", "bold");
  doc.text("Başlık", 40, y);
  doc.text("Fiyat", 260, y);
  doc.text("FSBO", 340, y);
  doc.text("Fırsat", 420, y);
  doc.setFont("helvetica", "normal");
  y += 20;

  listings.slice(0, 20).forEach((listing) => {
    doc.text(truncate(listing.title, 50), 40, y, { maxWidth: columnWidths[0] });
    doc.text(formatCurrency(listing.price), 260, y);
    doc.text(listing.fsbo ? "Sahibinden" : "Emlakçı", 340, y);
    doc.text(listing.isOpportunity ? "Fırsat" : "-", 420, y);
    y += 18;
  });

  doc.save(`smartpanel-analiz-${Date.now()}.pdf`);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function truncate(value: string, max: number) {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

function wrap(value: string) {
  if (value.includes(",")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

