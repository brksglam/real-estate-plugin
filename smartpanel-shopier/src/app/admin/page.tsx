import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";

type AdminMetricsResponse = {
  status: string;
  data: {
    metrics: {
      totals: {
        totalUsers: number;
        activeSubscribers: number;
        monthlyRevenue: number;
        sidepanelImports: number;
      };
      latestPayments: Array<{
        id: string;
        userId: string;
        transactionId: string;
        amount: number;
        status: string;
        plan: string;
        date: string;
      }>;
      newUsers: Array<{
        id: string;
        name: string;
        email: string;
        planType: string;
        isPaid: boolean;
        createdAt: string;
      }>;
      todayPayments: Array<{
        id: string;
        userId: string;
        transactionId: string;
        amount: number;
        plan: string;
        date: string;
      }>;
    };
  };
  message?: string;
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${baseUrl}/api/admin/metrics`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 401) {
    redirect("/login");
  }

  if (response.status === 403) {
    redirect("/dashboard");
  }

  if (!response.ok) {
    throw new Error("Admin metrikleri alınamadı.");
  }

  const { data } = (await response.json()) as AdminMetricsResponse;
  const metrics = data.metrics;
  const topAnalyzers = metrics.topAnalyzers ?? [];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-6xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          SmartPanel Yönetim
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Toplam kullanıcılar, gelir ve ekip performansını tek bakışta takip edin.
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          title="Toplam Kullanıcı"
          value={metrics.totals.totalUsers}
          subtitle="SmartPanel’e kayıtlı emlak ofisleri"
        />
        <AdminMetricCard
          title="Aktif Aboneler"
          value={metrics.totals.activeSubscribers}
          subtitle="Shopier ödemesini tamamlayan kullanıcılar"
        />
        <AdminMetricCard
          title="Aylık Gelir (₺)"
          value={formatCurrency(metrics.totals.monthlyRevenue)}
          subtitle="Ay başından bugüne tahmini gelir"
        />
        <AdminMetricCard
          title="Sidepanel İçe Aktarımları"
          value={metrics.totals.sidepanelImports}
          subtitle="Tarayıcı sidepanel ile eklenen ilanlar"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-lg font-semibold text-white">Bugün Gelen Ödemeler</h2>
          <p className="mt-1 text-sm text-slate-400">
            Shopier üzerinden tamamlanan ödemeler.
          </p>
          <div className="mt-4 space-y-3">
            {metrics.todayPayments.length === 0 ? (
              <EmptyState message="Bugün henüz ödeme alınmadı." />
            ) : (
              metrics.todayPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-200"
                >
                  <div>
                    <p className="font-medium text-white">
                      {payment.transactionId}
                    </p>
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      {payment.plan} plan
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-emerald-300">
                      {formatCurrency(payment.amount)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Intl.DateTimeFormat("tr-TR", {
                        timeStyle: "short",
                      }).format(new Date(payment.date))}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-lg font-semibold text-white">Yeni Kayıtlar</h2>
          <p className="mt-1 text-sm text-slate-400">
            SmartPanel’e son kaydolan kullanıcılar.
          </p>
          <div className="mt-4 space-y-3">
            {metrics.newUsers.length === 0 ? (
              <EmptyState message="Son dönemde kullanıcı kaydı bulunmuyor." />
            ) : (
              metrics.newUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-200"
                >
                  <div>
                    <p className="font-medium text-white">{user.name}</p>
                    <p className="text-xs text-slate-400">{user.email}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center rounded-full border border-slate-700 px-3 py-1 text-xs uppercase tracking-wide text-slate-300">
                      {user.planType}
                    </span>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Intl.DateTimeFormat("tr-TR", {
                        dateStyle: "short",
                      }).format(new Date(user.createdAt))}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">En Çok Analiz Yapan Kullanıcılar</h2>
        <p className="mt-1 text-sm text-slate-400">
          Analiz modülünü en aktif kullanan ekipleri takip edin.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm text-slate-200">
            <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-6 py-3">Kullanıcı</th>
                <th className="px-6 py-3">E-posta</th>
                <th className="px-6 py-3 text-right">Analiz Sayısı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {topAnalyzers.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-6 py-8 text-center text-sm text-slate-400"
                  >
                    Henüz analiz kaydı bulunmuyor.
                  </td>
                </tr>
              ) : (
                topAnalyzers.map((item) => (
                  <tr key={item.userId} className="hover:bg-slate-900/60">
                    <td className="px-6 py-3">{item.name}</td>
                    <td className="px-6 py-3 text-slate-400">{item.email}</td>
                    <td className="px-6 py-3 text-right font-semibold text-emerald-300">
                      {item.analysisCount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm text-slate-200">
            <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-6 py-3">İşlem ID</th>
                <th className="px-6 py-3">Plan</th>
                <th className="px-6 py-3">Tutar</th>
                <th className="px-6 py-3">Durum</th>
                <th className="px-6 py-3">Tarih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {metrics.latestPayments.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center text-sm text-slate-400"
                  >
                    Henüz ödeme kaydı bulunmuyor.
                  </td>
                </tr>
              ) : (
                metrics.latestPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-slate-900/60">
                    <td className="px-6 py-4 font-mono text-xs text-slate-300">
                      {payment.transactionId}
                    </td>
                    <td className="px-6 py-4 capitalize text-slate-200">
                      {payment.plan}
                    </td>
                    <td className="px-6 py-4 text-emerald-300">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                          payment.status === "paid"
                            ? "bg-emerald-500/10 text-emerald-200"
                            : "bg-amber-500/10 text-amber-200"
                        }`}
                      >
                        {payment.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {new Intl.DateTimeFormat("tr-TR", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(payment.date))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminMetricCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: number | string;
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
  }).format(value ?? 0);
}

