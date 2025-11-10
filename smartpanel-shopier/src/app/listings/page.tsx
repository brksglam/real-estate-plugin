import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ListingManager } from "@/components/listings/ListingManager";
import { LogoutButton } from "@/components/LogoutButton";
import type { Listing } from "@/types/listing";
import { resolveBaseUrl } from "@/lib/urls";

type ListingsApiResponse = {
  status: string;
  data: {
    listings: Listing[];
  };
};

type UserApiResponse = {
  status: string;
  data: {
    user: {
      name: string;
      isPaid: boolean;
      planType: string;
    };
  };
};

export default async function ListingsPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const [listingsRes, userRes] = await Promise.all([
    fetch(`${baseUrl}/api/listings`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }),
    fetch(`${baseUrl}/api/user`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }),
  ]);

  if (listingsRes.status === 401 || userRes.status === 401) {
    redirect("/login");
  }

  if (listingsRes.status === 403 || userRes.status === 403) {
    redirect("/trial-expired");
  }

  const listingsData = (await listingsRes.json()) as ListingsApiResponse;
  const userData = (await userRes.json()) as UserApiResponse;

  if (
    listingsRes.status >= 400 ||
    userRes.status >= 400 ||
    listingsData.status !== "success" ||
    userData.status !== "success"
  ) {
    throw new Error("İlan verileri alınamadı.");
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-6xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-wide text-slate-400">
            İlan Yönetimi
          </p>
          <h1 className="text-3xl font-semibold text-white sm:text-4xl">
            {userData.data.user.name}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {userData.data.user.isPaid
              ? "Aboneliğin aktif. İlanlarını sınırsız ekleyebilirsin."
              : "Deneme süresinde ilan eklemeye devam edebilirsin."}
          </p>
        </div>
        <LogoutButton />
      </header>

      <ListingManager initialListings={listingsData.data.listings} />
    </div>
  );
}

