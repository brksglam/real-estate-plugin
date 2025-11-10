import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";
import { AssistantClient } from "@/components/assistant/AssistantClient";

type SavedFiltersResponse = {
  status: string;
  data: {
    filters: Array<{
      id: string;
      name: string;
      query: string;
      filters: Record<string, unknown>;
      createdAt: string;
    }>;
  };
};

type UserResponse = {
  status: string;
  data: {
    user: {
      isPaid: boolean;
    };
  };
};

export default async function AssistantPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const [userRes, filtersRes] = await Promise.all([
    fetch(`${baseUrl}/api/user`, { headers: { cookie: cookieHeader }, cache: "no-store" }),
    fetch(`${baseUrl}/api/saved-filters`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }),
  ]);

  if (userRes.status === 401 || filtersRes.status === 401) {
    redirect("/login");
  }

  if (userRes.status === 403 || filtersRes.status === 403) {
    redirect("/trial-expired");
  }

  const userData = (await userRes.json()) as UserResponse;
  if (!userData.data.user.isPaid) {
    redirect("/dashboard");
  }

  const filtersData = (await filtersRes.json()) as SavedFiltersResponse;
  const savedFilters = filtersData.data?.filters ?? [];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-6xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          SmartPanel Akıllı Asistan
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Doğal dilde sorgular yazarak ilanlarını filtrele, analiz et ve SmartPanel’in önerdiği
          aksiyonları takip et.
        </p>
      </header>
      <AssistantClient savedFilters={savedFilters} />
    </div>
  );
}

