"use client";

import { FormEvent, useState, useTransition } from "react";
import type { Listing } from "@/types/listing";

interface NewListingFormProps {
  onCreated(listing: Listing): void;
}

export function NewListingForm({ onCreated }: NewListingFormProps) {
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    price: "",
    location: "",
    fsbo: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    startTransition(() => {
      void (async () => {
        const response = await fetch("/api/listings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formState.title,
            description: formState.description,
            price: Number(formState.price),
            location: formState.location,
            fsbo: formState.fsbo,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          setError(data?.message ?? "İlan eklenemedi.");
          return;
        }

        onCreated(data.data.listing as Listing);
        setFormState({
          title: "",
          description: "",
          price: "",
          location: "",
          fsbo: false,
        });
      })();
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
    >
      <div>
        <h2 className="text-xl font-semibold text-white">Yeni İlan Ekle</h2>
        <p className="text-sm text-slate-400">
          FSBO işaretlemesiyle sahibinden ilanlarını hızlıca öne çıkar.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Başlık</span>
          <input
            required
            value={formState.title}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, title: event.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="Örn. Bağdat Caddesine yakın 3+1"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Lokasyon</span>
          <input
            required
            value={formState.location}
            onChange={(event) =>
              setFormState((prev) => ({
                ...prev,
                location: event.target.value,
              }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="Kadıköy, İstanbul"
          />
        </label>

        <label className="sm:col-span-2 flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Açıklama</span>
          <textarea
            required
            value={formState.description}
            onChange={(event) =>
              setFormState((prev) => ({
                ...prev,
                description: event.target.value,
              }))
            }
            rows={4}
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="İlan detaylarını ekleyin..."
          />
        </label>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Fiyat (TL)</span>
          <input
            required
            min={0}
            value={formState.price}
            onChange={(event) =>
              setFormState((prev) => ({
                ...prev,
                price: event.target.value.replace(/[^\d]/g, ""),
              }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="7500000"
          />
        </label>

        <label className="flex items-center gap-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={formState.fsbo}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, fsbo: event.target.checked }))
            }
            className="h-5 w-5 rounded border border-slate-700 bg-slate-900/60 accent-emerald-500"
          />
          FSBO (Sahibinden ilanı)
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? "Kaydediliyor..." : "İlanı Kaydet"}
      </button>
    </form>
  );
}

