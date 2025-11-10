"use client";

import type { ReactNode } from "react";

import type {
  NormalizedSidepanelListing,
  LocationInsight,
  PriceDistributionBucket,
  SidepanelStatistics,
} from "@/lib/parser";

type SidebarResultsProps = {
  stats: SidepanelStatistics;
  listings: NormalizedSidepanelListing[];
  distribution: PriceDistributionBucket[];
  locationInsights: LocationInsight[];
};

export function SidebarResults({ stats, listings, distribution, locationInsights }: SidebarResultsProps) {
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-900/60 p-4 ring-1 ring-slate-700/60">
        <Metric label="Toplam" value={stats.total} />
        <Metric label="Ortalama" value={formatCurrency(stats.averagePrice, stats.currency)} />
        <Metric label="Medyan" value={formatCurrency(stats.medianPrice, stats.currency)} />
        <Metric label="Standart Sapma" value={formatCurrency(stats.stdDeviation, stats.currency)} />
        <Metric label="FSBO" value={formatCountWithRate(stats.fsboCount, stats.fsboRate)} />
        <Metric label="%20 Altı" value={formatCountWithRate(stats.belowAverageCount, stats.belowAverageRate)} />
      </section>

      <section className="rounded-2xl bg-slate-900/60 p-4 ring-1 ring-slate-700/60">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-300">
          Fiyat Dağılımı
        </h3>
        <ul className="space-y-2 text-sm text-slate-200">
          {distribution.map((bucket) => (
            <li
              key={`${bucket.from}-${bucket.to}`}
              className="flex items-center justify-between rounded-lg bg-slate-800/50 px-3 py-2"
            >
              <span>
                {formatCurrency(bucket.from, stats.currency)} – {" "}
                {formatCurrency(bucket.to, stats.currency)}
              </span>
              <span className="text-xs text-slate-400">{bucket.count} ilan</span>
            </li>
          ))}
        </ul>
      </section>

      {locationInsights.length > 0 && (
        <section className="rounded-2xl bg-slate-900/60 p-4 ring-1 ring-slate-700/60">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-300">
            Bölge Bazlı Sapmalar
          </h3>
          <ul className="space-y-2 text-sm text-slate-200">
            {locationInsights.map((insight) => (
              <li
                key={insight.location}
                className="flex flex-col rounded-lg bg-slate-800/50 px-3 py-2"
              >
                <span className="font-semibold text-slate-100">{insight.location}</span>
                <span className="text-xs text-slate-400">
                  Ortalama: {formatCurrency(insight.averagePrice, stats.currency)} ({insight.listingCount} ilan)
                </span>
                <span className="text-xs text-slate-400">
                  Sapma: {formatCurrency(insight.deviationFromOverall, stats.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl bg-slate-900/60 p-4 ring-1 ring-slate-700/60">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-300">
          İlanlar
        </h3>
        <ul className="space-y-3">
          {listings.map((listing) => (
            <li key={listing.id} className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-slate-100">{listing.title}</span>
                <span className="text-sm text-slate-300">
                  {formatCurrency(listing.price, listing.currency)}
                </span>
                {listing.location && (
                  <span className="text-xs text-slate-400">{listing.location}</span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {listing.containsNoAgentText && <Badge tone="success">Emlakçı aramasın</Badge>}
                {listing.isFsbo && <Badge tone="success">FSBO</Badge>}
                {listing.price > 0 && listing.price <= stats.averagePrice * 0.8 && (
                  <Badge tone="success">%20 Altı</Badge>
                )}
              </div>

              {listing.contact.phones.length > 0 && (
                <p className="mt-3 text-xs text-slate-300">
                  Telefon: {listing.contact.phones.join(", ")}
                </p>
              )}

              {listing.contact.names.length > 0 && (
                <p className="text-xs text-slate-300">
                  İsim: {listing.contact.names.join(", ")}
                </p>
              )}

              {listing.url && (
                <a
                  href={listing.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  İlanı görüntüle
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <span className="text-[10px] uppercase tracking-widest text-slate-400">{label}</span>
      <div className="mt-1 text-sm font-semibold text-slate-100">{value}</div>
    </div>
  );
}

function Badge({ tone = "info", children }: { tone?: "info" | "success"; children: ReactNode }) {
  const toneStyles =
    tone === "success"
      ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/40"
      : "bg-cyan-500/10 text-cyan-300 border border-cyan-500/40";
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] ${toneStyles}`}>{children}</span>;
}

function formatCurrency(value: number, currency: string) {
  if (!Number.isFinite(value)) {
    return "-";
  }
  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: currency === "USD" ? "USD" : currency === "EUR" ? "EUR" : "TRY",
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

function formatCountWithRate(count: number, rate: number) {
  if (!Number.isFinite(count)) {
    return "-";
  }
  if (!Number.isFinite(rate) || rate < 0) {
    return String(count);
  }
  const percentage = Math.round(rate * 1000) / 10;
  return `${count} | ${percentage}%`;
}
