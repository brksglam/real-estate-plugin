"use client";

import { FormEvent, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import {
  FiSearch,
  FiDownload,
  FiSave,
  FiTrash2,
  FiCopy,
} from "react-icons/fi";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type ListingCard = {
  id: string;
  title: string;
  price: number;
  location: string;
  sourceUrl?: string | null;
  fsbo?: boolean;
};

type Recommendation = {
  insight: string;
  recommendation: string;
  actions: string[];
};

type AnalysisMetrics = {
  total: number;
  excluded: number;
  avgPrice: number;
  topLocations: string[];
  fsboRate: number;
  suspicious: Array<{ title: string; price: number; reason: string }>;
  keywords: Record<string, number>;
};

type SavedFilterItem = {
  id: string;
  name: string;
  query: string;
  filters: Record<string, unknown>;
  createdAt: string;
};

interface AssistantClientProps {
  savedFilters: SavedFilterItem[];
}

export function AssistantClient({ savedFilters: initialSavedFilters }: AssistantClientProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listings, setListings] = useState<ListingCard[]>([]);
  const [metrics, setMetrics] = useState<AnalysisMetrics | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [savedFilters, setSavedFilters] = useState<SavedFilterItem[]>(initialSavedFilters);
  const [saving, setSaving] = useState(false);

  const locationChartData = useMemo(() => {
    if (!metrics?.topLocations.length) return null;
    return {
      labels: metrics.topLocations,
      datasets: [
        {
          label: "Lokasyon",
          data: metrics.topLocations.map(() => 1),
          backgroundColor: "rgba(56, 189, 248, 0.6)",
          borderRadius: 6,
        },
      ],
    };
  }, [metrics]);

  const keywordChartData = useMemo(() => {
    if (!metrics || !Object.keys(metrics.keywords).length) return null;
    return {
      labels: Object.keys(metrics.keywords),
      datasets: [
        {
          label: "Anahtar Kelimeler",
          data: Object.values(metrics.keywords),
          backgroundColor: "rgba(16, 185, 129, 0.6)",
          borderRadius: 6,
        },
      ],
    };
  }, [metrics]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) {
      setError("Lütfen bir sorgu yazın.");
      return;
    }
    await runQuery(query);
  }

  async function runQuery(text: string) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: text }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message ?? "Sorgu işlenemedi.");
      }

      const payload = data.data ?? data;
      setQuery(text);
      setListings(payload.listings ?? []);
      setMetrics(payload.metrics ?? null);
      setRecommendation(payload.recommendation ?? null);
      setFilters(payload.filters ?? {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sorgu işlenemedi.");
      setListings([]);
      setMetrics(null);
      setRecommendation(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveFilter() {
    if (!query.trim()) {
      setError("Kaydetmek için önce bir sorgu çalıştırın.");
      return;
    }

    const name = window.prompt("Filtre adı girin", query.slice(0, 32));
    if (!name) return;

    setSaving(true);
    try {
      const response = await fetch("/api/saved-filters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, query, filters }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message ?? "Filtre kaydedilemedi.");
      }

      const saved = data.data?.filter ?? data.filter;
      setSavedFilters((prev) => [saved, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Filtre kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFilter(id: string) {
    if (!window.confirm("Filtreyi silmek istediğinize emin misiniz?")) {
      return;
    }
    await fetch(`/api/saved-filters/${id}`, { method: "DELETE" });
    setSavedFilters((prev) => prev.filter((item) => item.id !== id));
  }

  function downloadCSV() {
    if (!listings.length) return;
    const headers = ["Başlık", "Fiyat", "Lokasyon", "URL"];
    const rows = listings.map((listing) => [
      listing.title,
      listing.price,
      listing.location,
      listing.sourceUrl ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${value}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartpanel-asistan-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadPDF() {
    if (!listings.length) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.text("SmartPanel Akıllı Asistan", 14, 20);
    doc.setFont("helvetica", "normal");
    doc.text(`Sorgu: ${query}`, 14, 28);
    doc.text(`Toplam İlan: ${listings.length}`, 14, 36);
    listings.slice(0, 12).forEach((listing, index) => {
      const y = 48 + index * 16;
      doc.text(`${listing.title}`, 14, y);
      doc.text(formatCurrency(listing.price), 14, y + 6);
      doc.text(`${listing.location}`, 80, y + 6);
      if (listing.sourceUrl) {
        doc.textWithLink("Link", 150, y + 6, { url: listing.sourceUrl });
      }
    });
    doc.save(`smartpanel-asistan-${Date.now()}.pdf`);
  }

  async function copyShareLink() {
    if (!listings.length) return;
    const links = listings
      .slice(0, 10)
      .map((listing) => `${listing.title} - ${listing.sourceUrl ?? "Link yok"}`)
      .join("\n");
    await navigator.clipboard.writeText(links);
    setError("Linkler panoya kopyalandı."); // use error slot for info
    setTimeout(() => setError(null), 3000);
  }

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        ticks: { color: "#94a3b8" },
        grid: { color: "rgba(148,163,184,0.15)" },
      },
      y: {
        ticks: { color: "#94a3b8", precision: 0 },
        grid: { color: "rgba(148,163,184,0.15)" },
      },
    },
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
      >
        <label className="flex flex-col gap-3 text-sm text-slate-300">
          <span>Ne arıyorsunuz?</span>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <FiSearch className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/60 py-3 pl-10 pr-4 text-slate-100 outline-none transition focus:border-emerald-400"
                placeholder="Örn. 'Ankara'da 10 milyon altı arsaları getir'"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Sorgulanıyor..." : "Sorgula"}
            </button>
            <button
              type="button"
              onClick={handleSaveFilter}
              disabled={saving}
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-70"
            >
              <FiSave className="mr-2" />
              Filtreyi Kaydet
            </button>
          </div>
        </label>
        {error && (
          <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
      </form>

      {savedFilters.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h3 className="text-lg font-semibold text-white">Kayıtlı Filtreler</h3>
          <p className="mt-1 text-sm text-slate-400">
            Daha önce kaydettiğiniz sorguları hızlıca çalıştırın.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {savedFilters.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-200"
              >
                <div>
                  <p className="font-semibold text-white">{item.name}</p>
                  <p className="text-xs text-slate-400">{item.query}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runQuery(item.query)}
                    className="rounded-lg border border-slate-700 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-200 transition hover:border-slate-500 hover:text-white"
                  >
                    Çalıştır
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFilter(item.id)}
                    className="rounded-lg border border-red-500/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-200 transition hover:border-red-400 hover:text-red-100"
                    aria-label="Filtreyi sil"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {metrics && (
        <section className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <MetricCard title="Analiz Edilen" value={`${metrics.total}`} />
            <MetricCard
              title="Hariç Tutulan"
              value={`${metrics.excluded}`}
              subtitle="Filtreler nedeniyle elenen ilanlar"
            />
            <MetricCard
              title="Ortalama Fiyat"
              value={formatCurrency(metrics.avgPrice)}
            />
            <MetricCard
              title="FSBO Oranı"
              value={`${Math.round(metrics.fsboRate * 100)}%`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <InsightCard title="Lokasyon Dağılımı">
              {locationChartData ? (
                <Bar data={locationChartData} options={chartOptions} />
              ) : (
                <EmptyState message="Lokasyon bilgisi bulunamadı." />
              )}
            </InsightCard>
            <InsightCard title="Anahtar Kelime Frekansı">
              {keywordChartData ? (
                <Bar data={keywordChartData} options={chartOptions} />
              ) : (
                <EmptyState message="Anahtar kelime bulunamadı." />
              )}
            </InsightCard>
          </div>

          {recommendation && (
            <div className="grid gap-6 md:grid-cols-[2fr,1fr]">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 space-y-3">
                <h3 className="text-lg font-semibold text-white">SmartPanel Önerisi</h3>
                <p className="text-sm text-slate-300">{recommendation.insight}</p>
                <p className="text-sm font-semibold text-emerald-300">
                  {recommendation.recommendation}
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {recommendation.actions.map((action, index) => (
                    <li key={index}>{action}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 space-y-3">
                <h3 className="text-lg font-semibold text-white">Hızlı Aksiyon</h3>
                <button
                  onClick={downloadCSV}
                  disabled={!listings.length}
                  className="flex w-full items-center justify-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiDownload className="mr-2" />
                  CSV Olarak İndir
                </button>
                <button
                  onClick={downloadPDF}
                  disabled={!listings.length}
                  className="flex w-full items-center justify-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiDownload className="mr-2" />
                  PDF Olarak İndir
                </button>
                <button
                  onClick={copyShareLink}
                  disabled={!listings.length}
                  className="flex w-full items-center justify-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiCopy className="mr-2" />
                  Linkleri Kopyala
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {listings.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h3 className="text-lg font-semibold text-white">Önerilen İlanlar</h3>
          <p className="mt-1 text-sm text-slate-400">
            Uygun fiyatlı ve kriterlere uyan ilanlar aşağıda listelenir.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {listings.map((listing) => (
              <article
                key={listing.id}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="text-base font-semibold text-white">
                    {listing.title}
                  </h4>
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                      listing.fsbo
                        ? "border border-amber-400/40 bg-amber-500/10 text-amber-200"
                        : "border border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                    }`}
                  >
                    {listing.fsbo ? "FSBO" : "Portföy"}
                  </span>
                </div>
                <p className="text-sm text-slate-300">{listing.location}</p>
                <p className="text-sm font-semibold text-emerald-300">
                  {formatCurrency(listing.price)}
                </p>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>ID: {listing.id.slice(-6)}</span>
                  {listing.sourceUrl && (
                    <a
                      href={listing.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-sky-200"
                    >
                      İlanı Aç
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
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
    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      <p className="text-sm font-semibold text-slate-300">{title}</p>
      <h3 className="mt-2 text-3xl font-bold text-white">{value}</h3>
      {subtitle ? (
        <p className="mt-3 text-sm text-slate-400">{subtitle}</p>
      ) : null}
    </div>
  );
}

function InsightCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
      {message}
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

