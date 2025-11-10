import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { generateActionRecommendation } from "@/lib/actions/engine";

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
    return error("Aksiyon önerileri için aktif abonelik gereklidir.", 403);
  }

  try {
    const body = await request.json();
    const { metrics, filters, focus } = body ?? {};

    if (!metrics) {
      return error("Eksik analiz verisi gönderildi.", 400);
    }

    const recommendation = generateActionRecommendation(metrics, filters ?? {}, { focus });
    return success({ recommendation });
  } catch (err) {
    console.error("action recommendation error", err);
    return error("Öneri üretimi sırasında bir sorun oluştu.", 500);
  }
}

