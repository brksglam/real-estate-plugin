import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { rateLimit } from "@/lib/rate-limit";
import {
  analyzeSidepanelListings,
  SidepanelListingInput,
} from "@/lib/parser";
import { exportToCSV, exportToPDF } from "@/lib/exporter";

const REQUEST_LIMIT_PER_MINUTE = 15;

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

  const limiterKey = `sidepanel:analyze:${user._id.toString()}`;
  const limiter = rateLimit(limiterKey, REQUEST_LIMIT_PER_MINUTE);
  if (!limiter.success) {
    return error("Çok fazla istek yaptınız. Lütfen daha sonra tekrar deneyin.", 429);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return error("Geçerli bir JSON gövdesi gönderilmelidir.", 400);
  }

  const listings = Array.isArray((payload as { listings?: unknown }).listings)
    ? ((payload as { listings: SidepanelListingInput[] }).listings || []).slice(0, 200)
    : [];

  if (!listings.length) {
    return error("Analiz için en az bir ilan iletilmelidir.", 400);
  }

  const analysis = analyzeSidepanelListings(listings);
  const csv = exportToCSV(analysis);
  const pdf = exportToPDF(analysis).toString("base64");

  return success({
    stats: analysis.stats,
    listings: analysis.listings,
    distribution: analysis.distribution,
    locationInsights: analysis.locationInsights,
    exports: {
      csv,
      pdf,
    },
    receivedAt: new Date().toISOString(),
  });
}
