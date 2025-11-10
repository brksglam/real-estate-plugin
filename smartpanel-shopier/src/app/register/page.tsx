import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/forms/AuthForm";

export default async function RegisterPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");

  if (hasAccessToken) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-[calc(100vh-96px)] items-center justify-center px-4 py-16">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6 text-center">
        <AuthForm mode="register" />
        <p className="text-xs text-slate-500">
          Kaydol butonuna basarak{" "}
          <a
            href="#"
            className="text-slate-300 underline underline-offset-2"
          >
            kullanım şartlarını
          </a>{" "}
          kabul etmiş olursunuz.
        </p>
      </div>
    </div>
  );
}

