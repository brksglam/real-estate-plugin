import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";

type PaymentItem = {
  id: string;
  transactionId: string;
  amount: number;
  status: string;
  plan: string;
  date: string;
};

type PaymentsResponse = {
  status: string;
  data: { payments: PaymentItem[] };
  message?: string;
};

export default async function PaymentsPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${baseUrl}/api/payments`, {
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
    throw new Error("Ödeme kayıtları alınamadı.");
  }

  const { data } = (await response.json()) as PaymentsResponse;
  const payments = data.payments ?? [];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-4xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          Ödeme Geçmişi
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Shopier üzerinden yaptığın tüm ödemeler burada listelenir.
        </p>
      </header>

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
              {payments.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center text-sm text-slate-400"
                  >
                    Henüz bir ödeme kaydı bulunmuyor.
                  </td>
                </tr>
              ) : (
                payments.map((payment) => (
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}

