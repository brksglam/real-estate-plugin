import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { LogoutButton } from "@/components/LogoutButton";
import { resolveBaseUrl } from "@/lib/urls";

type UserResponse = {
  status: string;
  data: {
    user: {
      id: string;
      name: string;
      email: string;
      isPaid: boolean;
      planType: string;
      trialEndsAt: string | null;
      createdAt: string;
      subUsersCount: number;
    };
    stats: {
      listingsCount: number;
      fsboCount: number;
      fsboRate: number;
      isTrialActive: boolean;
      trialDaysRemaining: number;
    };
  };
};

type ListingResponse = {
  status: string;
  data: {
    listings: Array<{
      id: string;
      title: string;
      description: string;
      price: number;
      location: string;
      fsbo: boolean;
      createdAt: string;
    }>;
  };
};

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const [userRes, listingsRes] = await Promise.all([
    fetch(`${baseUrl}/api/user`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }),
    fetch(`${baseUrl}/api/listings`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }),
  ]);

  if (userRes.status === 401) {
    redirect("/login");
  }

  if (listingsRes.status === 401) {
    redirect("/login");
  }

  if (userRes.status === 403 || listingsRes.status === 403) {
    redirect("/trial-expired");
  }

  const userData = (await userRes.json()) as UserResponse;
  if (userRes.status >= 400 || userData.status !== "success") {
    throw new Error("Kullanıcı bilgileri alınamadı.");
  }

  const listingsData = (await listingsRes.json()) as ListingResponse;
  if (listingsRes.status >= 400 || listingsData.status !== "success") {
    throw new Error("İlan verileri alınamadı.");
  }
  const listings = listingsData?.data?.listings ?? [];

  const user = userData.data.user;
  const stats = userData.data.stats;
  const trialEndsAt = user.trialEndsAt ? new Date(user.trialEndsAt) : null;
  const remainingTrialDays =
    trialEndsAt && trialEndsAt > new Date()
      ? Math.ceil(
          (trialEndsAt.getTime() - new Date().getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : 0;
  const planBadge = getPlanBadge(user.planType);
  const isProOrAbove = user.planType === "pro" || user.planType === "office";
  const isOffice = user.planType === "office";
  const canUseSidepanel = user.isPaid;

  const shopierUrl =
    process.env.NEXT_PUBLIC_SHOPIER_URL ??
    "https://www.shopier.com/ShowProduct.aspx?sid=SMARTPANEL123";

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-6xl flex-col gap-12 px-4 py-12 sm:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm uppercase tracking-wide text-slate-400">
              Hoş geldin
            </p>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${planBadge.classes}`}
            >
              {planBadge.label}
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-white sm:text-4xl">
            {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/listings"
            className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
          >
            İlanlarını Yönet
          </a>
          <a
            href="/payments"
            className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Ödeme Geçmişi
          </a>
          <a
            href="/analyze"
            className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            İlan Analizi
          </a>
          <a
            href="/reports"
            className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Analiz Raporları
          </a>
          {canUseSidepanel && (
            <a
              href="/sidepanel"
              className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Sidepanel Yardımcısı
            </a>
          )}
          {isProOrAbove && (
            <a
              href="/analytics"
              className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Analizler
            </a>
          )}
          {isOffice && (
            <a
              href="/team"
              className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Ekip Yönetimi
            </a>
          )}
          <LogoutButton />
        </div>
      </div>

      <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <p className="text-sm font-semibold text-slate-300">Abonelik</p>
          <h3 className="mt-2 text-xl font-semibold text-white">
            {user.isPaid
              ? "Aktif"
              : stats.isTrialActive
              ? `Deneme (${remainingTrialDays} gün kaldı)`
              : "Pasif"}
          </h3>
          <p className="mt-3 text-sm text-slate-400">
            {user.isPaid
              ? "Shopier üzerinden ödeme tamamlandı. Tüm özellikler aktif."
              : stats.isTrialActive
              ? "Deneme süresince SmartPanel’in tüm özelliklerini deneyebilirsin."
              : "Deneme süren sona erdi. Aboneliğini yenileyerek tam erişim sağlayabilirsin."}
          </p>
          {!user.isPaid && (
            <a
              href={shopierUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
            >
              Abone Ol
            </a>
          )}
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <p className="text-sm font-semibold text-slate-300">Toplam İlan</p>
          <h3 className="mt-2 text-3xl font-bold text-white">
            {stats.listingsCount}
          </h3>
          <p className="mt-3 text-sm text-slate-400">
            Eklediğin tüm ilanların sayısı. İstediğin zaman güncelle.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <p className="text-sm font-semibold text-slate-300">
            FSBO Dönüşüm Oranı
          </p>
          <h3 className="mt-2 text-3xl font-bold text-white">
            {(stats.fsboRate * 100).toFixed(0)}%
          </h3>
          <p className="mt-3 text-sm text-slate-400">
            Sahibinden fırsatları kaçırmamak için ilanlarını FSBO olarak
            işaretle.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <p className="text-sm font-semibold text-slate-300">
            Kalan Deneme Süresi
          </p>
          <h3 className="mt-2 text-3xl font-bold text-white">
            {stats.isTrialActive ? `${stats.trialDaysRemaining} Gün` : "Yok"}
          </h3>
          <p className="mt-3 text-sm text-slate-400">
            {stats.isTrialActive
              ? "Deneme süresi içerisinde tüm özellikleri kullanmaya devam edebilirsin."
              : user.isPaid
              ? "Aboneliğin aktif durumda."
              : "Deneme süren sona erdi. Abonelik satın alarak devam edebilirsin."}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Son İlanlarım
            </h2>
            <p className="text-sm text-slate-400">
              Ekip arkadaşlarınla paylaşmak için FSBO ilanları öne çıkar.
            </p>
          </div>
          <a
            href="/listings"
            className="inline-flex items-center rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Tümünü Gör
          </a>
        </div>

        <div className="mt-6 space-y-4">
          {listings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
              Henüz ilan eklemedin. Başlamak için &ldquo;İlan Ekle&rdquo;
              butonunu kullan.
            </div>
          ) : (
            listings.slice(0, 5).map((listing) => (
              <article
                key={listing.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold text-white">
                      {listing.title}
                    </h3>
                    {listing.fsbo && (
                      <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-200">
                        FSBO
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-400 line-clamp-2">
                    {listing.description}
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-300">
                    {listing.location} • {formatPrice(listing.price)}
                  </p>
                </div>
                <p className="text-xs text-slate-500">
                  {new Intl.DateTimeFormat("tr-TR", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(listing.createdAt))}
                </p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

function getPlanBadge(planType: string | undefined) {
  switch (planType) {
    case "office":
      return {
        label: "Office Plan",
        classes:
          "border-emerald-400/50 bg-emerald-500/10 text-emerald-200",
      };
    case "pro":
      return {
        label: "Pro Plan",
        classes: "border-sky-400/50 bg-sky-500/10 text-sky-200",
      };
    case "basic":
      return {
        label: "Basic Plan",
        classes: "border-indigo-400/50 bg-indigo-500/10 text-indigo-200",
      };
    default:
      return {
        label: "Trial",
        classes: "border-slate-500/50 bg-slate-500/10 text-slate-200",
      };
  }
}


