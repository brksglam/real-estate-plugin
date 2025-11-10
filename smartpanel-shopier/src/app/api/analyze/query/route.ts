import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { runListingAnalysis } from "@/lib/analyzer";
import { parseNaturalLanguageIntent } from "@/lib/intent-parser";
import { generateActionRecommendation } from "@/lib/actions/engine";
import { SavedFilter } from "@/models/SavedFilter";

type QueryBody = {
  query: string;
  saveFilter?: {
    name: string;
  };
  limit?: number;
};

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ("error" in auth) {
    if (auth.error === "trial_expired") {
      const response = error(
        "Deneme süreniz sona erdi. Abonelik satın alarak devam edebilirsiniz.",
        403
      );
      clearAuthCookies(response);
      return response;
    }

    return error("Yetkisiz erişim.", 401);
  }

  if (!auth.user.isPaid) {
    return error("Asistan modülü için aktif abonelik gereklidir.", 403);
  }

  let body: QueryBody;
  try {
    body = await request.json();
  } catch {
    return error("Doğal dil sorgusu gereklidir.", 400);
  }

  if (!body?.query) {
    return error("Sorgu metni boş olamaz.", 400);
  }

  const intent = parseNaturalLanguageIntent(body.query);
  const analysis = await runListingAnalysis(auth.user._id, intent.filters, {
    persist: true,
    saveContext: { userId: auth.user._id },
  });

  const recommendation = generateActionRecommendation(
    analysis.metrics,
    analysis.filters,
    { focus: intent.focus }
  );

  if (body.saveFilter?.name) {
    await SavedFilter.create({
      userId: auth.user._id,
      name: body.saveFilter.name,
      query: body.query,
      filters: analysis.filters,
    });
  }

  const listingsLimit = Math.min(Math.max(body.limit ?? 10, 1), 50);
  const listings = analysis.listings.slice(0, listingsLimit).map((listing) => ({
    id: listing._id.toString(),
    title: listing.title,
    price: listing.price,
    location: listing.location,
    sourceUrl: listing.sourceUrl,
    fsbo: listing.fsbo,
  }));

  return success({
    query: body.query,
    filters: analysis.filters,
    metrics: analysis.metrics,
    listings,
    recommendation,
  });
}

