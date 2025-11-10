"use client";

import { useMemo, useState } from "react";
import type { Listing } from "@/types/listing";
import { NewListingForm } from "./NewListingForm";

interface ListingManagerProps {
  initialListings: Listing[];
}

export function ListingManager({ initialListings }: ListingManagerProps) {
  const [listings, setListings] = useState(initialListings);

  const sortedListings = useMemo(
    () =>
      [...listings].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [listings]
  );

  const handleCreated = (listing: Listing) => {
    setListings((prev) => [listing, ...prev]);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <NewListingForm onCreated={handleCreated} />
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div>
          <h2 className="text-xl font-semibold text-white">İlanlarım</h2>
          <p className="text-sm text-slate-400">
            Eklediğin ilanlar burada listelenir. FSBO rozetleri otomatik
            görünür.
          </p>
        </div>

        <div className="space-y-4">
          {sortedListings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
              Henüz bir ilan eklemedin. Formu doldurarak ilk ilanını ekleyebilirsin.
            </div>
          ) : (
            sortedListings.map((listing) => (
              <article
                key={listing.id}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-lg font-semibold text-white">
                    {listing.title}
                  </h3>
                  {listing.fsbo && (
                    <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-200">
                      FSBO
                    </span>
                  )}
                  {listing.importedVia === "sidepanel" && (
                    <span className="inline-flex items-center rounded-full border border-sky-400/40 bg-sky-500/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-sky-200">
                      Sidepanel
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-300">{listing.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  <span>{listing.location}</span>
                  <span>•</span>
                  <span>{formatPrice(listing.price)}</span>
                  <span>•</span>
                  <span>
                    {new Intl.DateTimeFormat("tr-TR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(listing.createdAt))}
                  </span>
                  {listing.sourceUrl && (
                    <>
                      <span>•</span>
                      <a
                        href={listing.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-300 hover:text-sky-200"
                      >
                        Kaynak
                      </a>
                    </>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

