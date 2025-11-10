"use client";

import { FormEvent, useEffect, useState } from "react";

type FilterFormProps = {
  onSubmit: (payload: { filterUrl: string }) => Promise<void>;
  loading?: boolean;
};

const STORAGE_KEY = "smartpanel:last-filter-url";

export function FilterForm({ onSubmit, loading }: FilterFormProps) {
  const [filterUrl, setFilterUrl] = useState(() => {
    if (typeof window === "undefined") {
      return "";
    }
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (filterUrl) {
      return;
    }

    let active = true;
    preloadActiveTabUrl().then((url) => {
      if (url && active) {
        setFilterUrl(url);
      }
    });

    return () => {
      active = false;
    };
  }, [filterUrl]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!filterUrl) {
      setError("Lütfen analiz etmek istediğiniz filtre URL’sini girin.");
      return;
    }

    try {
      new URL(filterUrl);
    } catch {
      setError("Geçerli bir URL giriniz.");
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, filterUrl);
    await onSubmit({ filterUrl });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 shadow-xl shadow-slate-900/20 backdrop-blur"
    >
      <div className="flex flex-col gap-4">
        <header>
          <h2 className="text-lg font-semibold text-white">
            Filtre URL’sini Yapıştır
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Sahibinden veya Hepsiemlak üzerinde oluşturduğunuz filtreleme URL’sini
            buraya yapıştırın. Sistem ilk iki sayfayı tarayıp 15 dakika içinde raporu
            hazırlar.
          </p>
        </header>

        <label className="flex flex-col gap-2 text-sm text-slate-200">
          Filtre URL
          <input
            type="url"
            required
            placeholder="https://www.sahibinden.com/satilik?..."
            value={filterUrl}
            onChange={(event) => setFilterUrl(event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-base text-slate-100 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/40"
          />
        </label>

        {error ? (
          <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Analiz ediliyor..." : "Analiz Et"}
          </button>
          <span className="text-xs text-slate-500">
            Ortalama yanıt süresi 2-3 dakikadır.
          </span>
        </div>
      </div>
    </form>
  );
}

type ChromeExtension = {
  tabs?: {
    query: (
      queryInfo: { active: boolean; currentWindow: boolean },
      callback: (tabs: ChromeTab[]) => void
    ) => void;
  };
};

type ChromeTab = {
  url?: string;
};

async function preloadActiveTabUrl() {
  const extensionApi: ChromeExtension | undefined =
    typeof window !== "undefined"
      ? (window as unknown as { chrome?: ChromeExtension }).chrome
      : undefined;

  if (!extensionApi?.tabs?.query) {
    return null;
  }

  return new Promise<string | null>((resolve) => {
    try {
      extensionApi.tabs.query({ active: true, currentWindow: true }, (tabs: ChromeTab[]) => {
        const active = tabs?.[0];
        if (!active?.url) {
          resolve(null);
          return;
        }
        if (
          active.url.includes("sahibinden.com") ||
          active.url.includes("hepsiemlak.com")
        ) {
          resolve(active.url);
          return;
        }
        resolve(null);
      });
    } catch {
      resolve(null);
    }
  });
}

