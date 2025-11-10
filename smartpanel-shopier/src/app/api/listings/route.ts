import { NextRequest, NextResponse } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { Listing } from "@/models/Listing";
import { clearAuthCookies, setAuthCookies } from "@/lib/cookies";
import { replaceRefreshToken } from "@/lib/token-store";

export async function GET(request: NextRequest) {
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

  const listings = await Listing.find({ userId: auth.user._id }).sort({
    createdAt: -1,
  });

  const response = success({
    listings: listings.map((listing) => ({
      id: listing._id.toString(),
      title: listing.title,
      description: listing.description,
      price: listing.price,
      location: listing.location,
      fsbo: listing.fsbo,
      sourceUrl: listing.sourceUrl,
      importedVia: listing.importedVia,
      createdAt: listing.createdAt,
    })),
  });

  await maybeRotateTokens(
    request,
    response,
    auth.shouldRotateTokens,
    auth.user
  );
  return response;
}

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

  const body = await request.json();
  const { title, description, price, location, fsbo, sourceUrl } = body ?? {};

  if (!title || !description || !location || price === undefined) {
    return error("Lütfen tüm ilan alanlarını doldurun.");
  }

  const numericPrice = Number(price);
  if (Number.isNaN(numericPrice) || numericPrice < 0) {
    return error("Fiyat değeri geçersiz.");
  }

  const listing = await Listing.create({
    userId: auth.user._id,
    title,
    description,
    price: numericPrice,
    location,
    fsbo: Boolean(fsbo),
    sourceUrl: sourceUrl ? String(sourceUrl) : null,
    importedVia: "manual",
  });

  const response = success({
    listing: {
      id: listing._id.toString(),
      title: listing.title,
      description: listing.description,
      price: listing.price,
      location: listing.location,
      fsbo: listing.fsbo,
      sourceUrl: listing.sourceUrl,
      importedVia: listing.importedVia,
      createdAt: listing.createdAt,
    },
  });

  await maybeRotateTokens(
    request,
    response,
    auth.shouldRotateTokens,
    auth.user
  );
  return response;
}

async function maybeRotateTokens(
  request: NextRequest,
  response: NextResponse,
  shouldRotate: boolean,
  user: Parameters<typeof setAuthCookies>[1]
) {
  if (!shouldRotate) {
    return;
  }

  const currentRefresh = request.cookies.get("refreshToken")?.value;
  const { refreshToken, refreshTokenExpiresAt } = setAuthCookies(
    response,
    user
  );

  await replaceRefreshToken(
    user._id.toString(),
    currentRefresh,
    refreshToken,
    refreshTokenExpiresAt
  );
}

