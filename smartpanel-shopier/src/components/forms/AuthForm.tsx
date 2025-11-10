"use client";

import {
  ChangeEvent,
  FormEvent,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";

type AuthMode = "login" | "register";

interface AuthFormProps {
  mode: AuthMode;
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isRegister = mode === "register";

  const handleChange =
    (field: string) => (event: ChangeEvent<HTMLInputElement>) => {
    setFormState((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const payload: Record<string, string> = {
      email: formState.email,
      password: formState.password,
    };

    if (isRegister) {
      payload.name = formState.name;
    }

    startTransition(() => {
      void (async () => {
        const response = await fetch(`/api/${mode}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (!response.ok) {
          if (response.status === 403) {
            router.push("/trial-expired");
            router.refresh();
            return;
          }

          setError(data?.message ?? "Bir hata oluştu.");
          return;
        }

        router.push("/dashboard");
        router.refresh();
      })();
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-8 shadow-xl"
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-white">
          {isRegister ? "SmartPanel’e Kaydol" : "SmartPanel’e Giriş Yap"}
        </h1>
        <p className="text-sm text-slate-400">
          {isRegister
            ? "7 günlük deneme süren hemen başlasın."
            : "Hesabına erişmek için bilgilerini gir."}
        </p>
      </div>

      {isRegister && (
        <label className="block space-y-2 text-sm">
          <span className="text-slate-300">Ad Soyad</span>
          <input
            required
            value={formState.name}
            onChange={handleChange("name")}
            type="text"
            placeholder="Örn. Burak Sağlam"
            className="w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
          />
        </label>
      )}

      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">E-posta</span>
        <input
          required
          value={formState.email}
          onChange={handleChange("email")}
          type="email"
          placeholder="ornek@smartpanel.com"
          className="w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Şifre</span>
        <input
          required
          minLength={6}
          value={formState.password}
          onChange={handleChange("password")}
          type="password"
          placeholder="••••••••"
          className="w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
        />
      </label>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? "İşleniyor..." : isRegister ? "Kaydol" : "Giriş Yap"}
      </button>

      <p className="text-center text-sm text-slate-400">
        {isRegister ? (
          <>
            Hesabın var mı?{" "}
            <a
              href="/login"
              className="font-semibold text-emerald-300 hover:text-emerald-200"
            >
              Giriş yap
            </a>
          </>
        ) : (
          <>
            İlk kez mi geliyorsun?{" "}
            <a
              href="/register"
              className="font-semibold text-emerald-300 hover:text-emerald-200"
            >
              Hemen kaydol
            </a>
          </>
        )}
      </p>
    </form>
  );
}

