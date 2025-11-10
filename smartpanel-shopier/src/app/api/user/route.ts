import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies, setAuthCookies } from "@/lib/cookies";
import { replaceRefreshToken } from "@/lib/token-store";
import { serializeUser } from "@/lib/serializers";
import { Listing } from "@/models/Listing";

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

  const { user } = auth;
  const [listingsCount, fsboCount] = await Promise.all([
    Listing.countDocuments({ userId: user._id }),
    Listing.countDocuments({ userId: user._id, fsbo: true }),
  ]);
  const trialActive =
    !user.isPaid && !!user.trialEndsAt && user.trialEndsAt > new Date();
  const trialDaysRemaining = trialActive
    ? Math.max(
        0,
        Math.ceil(
          (user.trialEndsAt!.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const response = success({
    user: serializeUser(user),
    stats: {
      listingsCount,
      fsboCount,
      fsboRate: listingsCount ? fsboCount / listingsCount : 0,
      isTrialActive: trialActive,
      trialDaysRemaining,
    },
  });

  if (auth.shouldRotateTokens) {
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

  return response;
}

