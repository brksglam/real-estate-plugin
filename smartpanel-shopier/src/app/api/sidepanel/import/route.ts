import { NextRequest } from "next/server";
import sanitizeHtml from "sanitize-html";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { rateLimit } from "@/lib/rate-limit";
import { Listing } from "@/models/Listing";

const REQUEST_LIMIT_PER_MINUTE = 10;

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

  const { user } = auth;
  if (!user.isPaid) {
    return error("Aktif abonelik gereklidir.", 403);
  }

  const limiterKey = `sidepanel:${user._id.toString()}`;
  const limitResult = rateLimit(limiterKey, REQUEST_LIMIT_PER_MINUTE);
  if (!limitResult.success) {
    return error("Çok fazla istek yaptınız. Lütfen daha sonra tekrar deneyin.", 429);
  }

  const body = await request.json();
  const rawTitle = body?.title;
  const rawDescription = body?.description;
  const rawLocation = body?.location;
  const rawPrice = body?.price;
  const rawSourceUrl = body?.sourceUrl;

  if (!rawTitle || !rawDescription || !rawLocation || rawPrice === undefined) {
    return error("Eksik ilan bilgisi gönderildi.", 400);
  }

  const title = sanitize(rawTitle, 160);
  const description = sanitize(rawDescription, 5000);
  const location = sanitize(rawLocation, 320);
  const sourceUrl = rawSourceUrl ? sanitizeUrl(String(rawSourceUrl)) : null;
  const price = Number(rawPrice);

  if (!Number.isFinite(price) || price < 0) {
    return error("Fiyat değeri geçersiz.", 400);
  }

  const fsbo = detectFsbo(description);

  await Listing.create({
    userId: user._id,
    title,
    description,
    price,
    location,
    fsbo,
    sourceUrl,
    importedVia: "sidepanel",
  });

  return success({
    message: "İlan başarıyla eklendi.",
  });
}

function sanitize(value: string, maxLength: number) {
  return sanitizeHtml(String(value), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function sanitizeUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return null;
    }
    return parsed.toString().slice(0, 2048);
  } catch {
    return null;
  }
}

function detectFsbo(description: string) {
  const lower = description.toLowerCase();
  return (
    lower.includes("emlakçı aramasın") ||
    lower.includes("sahibinden") ||
    lower.includes("emlakçı istemiyorum")
  );
}

