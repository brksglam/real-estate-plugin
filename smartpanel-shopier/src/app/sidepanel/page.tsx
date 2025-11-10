import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { resolveBaseUrl } from "@/lib/urls";
import { signSidepanelToken } from "@/lib/auth";
import { SidepanelSetup } from "@/components/sidepanel/SidepanelSetup";

type UserResponse = {
  status: string;
  data: {
    user: {
      id: string;
      name: string;
      email: string;
      isPaid: boolean;
      planType: string;
    };
  };
  message?: string;
};

export default async function SidepanelPage() {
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

  if (!response.ok) {
    throw new Error("Kullanıcı bilgileri alınamadı.");
  }

  const data = (await response.json()) as UserResponse;
  const user = data.data.user;

  if (!user.isPaid) {
    redirect("/dashboard");
  }

  const token = signSidepanelToken({
    sub: user.id,
    email: user.email,
    planType: user.planType,
    isPaid: user.isPaid,
  });

  const scriptOrigin = baseUrl.replace(/\/$/, "");
  const bookmarkletUrl = `javascript:(function(){var s=document.createElement('script');s.src='${scriptOrigin}/sidepanel.js?ts='+(Date.now());document.body.appendChild(s);}());`;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-96px)] w-full max-w-4xl flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="border-b border-slate-800 pb-6">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">
          Sidepanel Emlak Yardımcısı
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Açık ilan sayfalarını tek tıkla SmartPanel hesabına aktar. Sidepanel scripti tarayıcında
          çalışarak başlık, fiyat, açıklama gibi bilgileri otomatik ekler.
        </p>
      </header>

      <SidepanelSetup token={token} bookmarkletUrl={bookmarkletUrl} />
    </div>
  );
}

