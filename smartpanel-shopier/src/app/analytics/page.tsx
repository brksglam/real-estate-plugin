import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";

type AnalyticsResponse = {
  status: string;
  data: {
    metrics: {
      totalListings: number;
      avgPrice: number;
      fsboCount: number;
      fsboRate: number;
      topLocation: string | null;
      monthlyCounts: Array<{ label: string; count: number }>;
    };
  };
  message?: string;
};

export default async function AnalyticsPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${baseUrl}/api/analytics`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 401) {
    redirect("/login");
  }

  if (response.status === 403) {
    const data = await response.json();
    if (data?.message?.toString().toLowerCase().includes("deneme")) {
      redirect("/trial-expired");
    }
    redirect("/dashboard");
  }

  if (!response.ok) {
    throw new Error("Analiz verileri alınamadı.");
  }

  const data = (await response.json()) as AnalyticsResponse;
  const metrics = data.data.metrics;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-5xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          İlan Analizleri
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          SmartPanel, ilan performansını ölçerek daha hızlı satış yapmanı sağlar.
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <AnalyticsCard
          title="Toplam İlan"
          value={metrics.totalListings}
          subtitle="Paneldeki toplam ilan sayısı"
        />
        <AnalyticsCard
          title="Ortalama Fiyat"
          value={formatCurrency(metrics.avgPrice)}
          subtitle="FSBO ve gelen tüm ilanların ortalaması"
        />
        <AnalyticsCard
          title="FSBO Oranı"
          value={`${(metrics.fsboRate * 100).toFixed(0)}%`}
          subtitle={`${metrics.fsboCount} FSBO ilanı`}
        />
        <AnalyticsCard
          title="En Aktif Lokasyon"
          value={metrics.topLocation ?? "Henüz veri yok"}
          subtitle="En çok ilan girilen bölge"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-lg font-semibold text-white">Aylık İlan Akışı</h2>
          <p className="mt-1 text-sm text-slate-400">
            Takvim bazında ilan giriş trendini analiz edin.
          </p>
          <div className="mt-6 space-y-3">
            {metrics.monthlyCounts.length === 0 ? (
              <EmptyState message="Grafikte göstermek için ilan ekleyin." />
            ) : (
              metrics.monthlyCounts.map((month) => (
                <div
                  key={month.label}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-200"
                >
                  <span>{formatMonth(month.label)}</span>
                  <span className="text-emerald-300">{month.count} ilan</span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-lg font-semibold text-white">
            Strateji Önerileri
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Performansına göre atabileceğin adımları burada bul.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-slate-300">
            <li className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              Ortalama fiyatın {formatCurrency(metrics.avgPrice)}. Bölge
              karşılaştırması yaparak fiyat stratejini güncelle.
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              {metrics.fsboRate > 0.4
                ? "FSBO oranı oldukça yüksek. Ekip içi paylaşım ile hızlı aksiyon alın."
                : "FSBO oranını artırmak için sahibinden ilan fırsatlarını yakalayın."}
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              {metrics.topLocation
                ? `${metrics.topLocation} bölgesinde sık ilan giriyorsun. Bir kampanya planla.`
                : "Henüz öne çıkan bir lokasyon yok. İlan girişlerini konuma göre takip edin."}
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}

function AnalyticsCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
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

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
      {message}
    </div>
  );
}

function formatCurrency(value: number) {
  if (!value || Number.isNaN(value)) {
    return "₺0";
  }

  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatMonth(label: string) {
  const [year, month] = label.split("-");
  const date = new Date(Number(year), Number(month) - 1);
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(date);
}

