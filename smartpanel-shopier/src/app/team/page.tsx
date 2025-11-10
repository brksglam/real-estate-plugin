import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { TeamManager, TeamMember } from "@/components/team/TeamManager";
import { resolveBaseUrl } from "@/lib/urls";

type TeamResponse = {
  status: string;
  data: {
    team: TeamMember[];
  };
  message?: string;
};

export default async function TeamPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");
  const hasRefreshToken = cookieStore.get("refreshToken");

  if (!hasAccessToken && !hasRefreshToken) {
    redirect("/login");
  }

  const baseUrl = await resolveBaseUrl();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${baseUrl}/api/team`, {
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
    throw new Error("Ekip verileri alınamadı.");
  }

  const data = (await response.json()) as TeamResponse;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-5xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          Ekip Yönetimi
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Office planın ile danışmanlarını panele davet et, erişimleri tek
          yerden yönet.
        </p>
      </header>

      <TeamManager initialTeam={data.data.team ?? []} />
    </div>
  );
}

