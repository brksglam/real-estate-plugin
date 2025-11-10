import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/forms/AuthForm";

export default async function LoginPage() {
  const cookieStore = await cookies();
  const hasAccessToken = cookieStore.get("accessToken");

  if (hasAccessToken) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-[calc(100vh-96px)] items-center justify-center px-4 py-16">
      <div className="mx-auto w-full max-w-xl">
        <AuthForm mode="login" />
      </div>
    </div>
  );
}

