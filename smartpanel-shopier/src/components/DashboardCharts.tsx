"use client";

import { useMemo } from "react";
import type { ChartData, ChartOptions } from "chart.js";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";

import type { AnalysisMetrics } from "@/lib/analyzer";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

type DashboardChartsProps = {
  metrics: AnalysisMetrics;
};

export function DashboardCharts({ metrics }: DashboardChartsProps) {
  const trendData = useMemo<ChartData<"line"> | null>(() => {
    if (!metrics.trend.length) {
      return null;
    }
    return {
      labels: metrics.trend.map((entry) => entry.date),
      datasets: [
        {
          label: "Ortalama Fiyat",
          data: metrics.trend.map((entry) => entry.average),
          borderColor: "#34d399",
          backgroundColor: "rgba(16, 185, 129, 0.15)",
          tension: 0.35,
          fill: true,
        },
      ],
    };
  }, [metrics.trend]);

  const distributionData = useMemo<ChartData<"bar"> | null>(() => {
    if (!metrics.priceDistribution.length) {
      return null;
    }
    return {
      labels: metrics.priceDistribution.map((entry) => entry.bucket),
      datasets: [
        {
          label: "İlan Sayısı",
          data: metrics.priceDistribution.map((entry) => entry.count),
          backgroundColor: "rgba(59, 130, 246, 0.4)",
          borderRadius: 8,
        },
      ],
    };
  }, [metrics.priceDistribution]);

  const regionalData = useMemo<ChartData<"bar"> | null>(() => {
    if (!metrics.regionalDensity.length) {
      return null;
    }
    return {
      labels: metrics.regionalDensity.map((entry) => entry.label),
      datasets: [
        {
          label: "Yoğunluk",
          data: metrics.regionalDensity.map((entry) => entry.count),
          backgroundColor: "rgba(129, 140, 248, 0.45)",
          borderRadius: 8,
        },
      ],
    };
  }, [metrics.regionalDensity]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <ChartCard title="Fiyat Eğilim Analizi" subtitle="Son 30 gündeki ortalama fiyat eğrisi">
        {trendData ? (
          <Line options={defaultLineOptions} data={trendData} height={220} />
        ) : (
          <EmptyState message="Trend oluşturmak için yeterli tarih verisi bulunamadı." />
        )}
      </ChartCard>

      <ChartCard
        title="Fiyat Dağılımı"
        subtitle="Benzer ilanlar için fiyat aralıklarına göre dağılım"
      >
        {distributionData ? (
          <Bar options={defaultBarOptions} data={distributionData} height={220} />
        ) : (
          <EmptyState message="Fiyat dağılım grafiği için veri bulunamadı." />
        )}
      </ChartCard>

      <ChartCard
        title="Bölgesel Yoğunluk"
        subtitle="En çok ilan içeren ilçe ve semtler"
      >
        {regionalData ? (
          <Bar options={defaultBarOptions} data={regionalData} height={220} />
        ) : (
          <EmptyState message="Bölgesel yoğunluk verisi henüz oluşmadı." />
        )}
      </ChartCard>
    </div>
  );
}

type ChartCardProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

function ChartCard({ title, subtitle, children }: ChartCardProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
      <header>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
      </header>
      <div className="grow">{children}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-6 text-center text-sm text-slate-400">
      {message}
    </div>
  );
}

const defaultLineOptions: ChartOptions<"line"> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "rgba(15, 23, 42, 0.9)",
      borderColor: "rgba(148, 163, 184, 0.4)",
      borderWidth: 1,
      titleColor: "#e2e8f0",
      bodyColor: "#cbd5f5",
    },
  },
  scales: {
    x: {
      ticks: { color: "#94a3b8" },
      grid: { color: "rgba(148, 163, 184, 0.1)" },
    },
    y: {
      ticks: { color: "#94a3b8" },
      grid: { color: "rgba(148, 163, 184, 0.1)" },
    },
  },
};

const defaultBarOptions: ChartOptions<"bar"> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "rgba(15, 23, 42, 0.9)",
      borderColor: "rgba(148, 163, 184, 0.4)",
      borderWidth: 1,
      titleColor: "#e2e8f0",
      bodyColor: "#cbd5f5",
    },
  },
  scales: {
    x: {
      ticks: { color: "#94a3b8", autoSkip: true, maxRotation: 20, minRotation: 20 },
      grid: { color: "rgba(148, 163, 184, 0.08)" },
    },
    y: {
      ticks: { color: "#94a3b8", precision: 0 },
      grid: { color: "rgba(148, 163, 184, 0.08)" },
    },
  },
};

