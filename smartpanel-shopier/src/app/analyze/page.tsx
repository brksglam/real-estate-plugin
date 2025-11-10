import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";
import { AnalyzeClient } from "@/components/analyze/AnalyzeClient";

type UserResponse = {
  status: string;
  data: {
    user: {
      isPaid: boolean;
    };
  };
};

export default async function AnalyzePage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${baseUrl}/api/user`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });

  if (response.status === 401) {
    redirect("/login");
  }

  if (response.status === 403) {
    redirect("/trial-expired");
  }

  const data = (await response.json()) as UserResponse;
  const user = data.data.user;

  if (!user.isPaid) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-6xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          SmartPanel PRO Analizi
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Sahibinden veya Hepsiemlak’taki filtre URL’nizi yapıştırın, sistem ilk iki sayfayı
          otomatik tarayıp ortalama m² fiyatı, FSBO oranı, fırsat ilanları ve kelime analizini
          dakikalar içinde raporlasın.
        </p>
      </header>
      <AnalyzeClient />
    </div>
  );
}

