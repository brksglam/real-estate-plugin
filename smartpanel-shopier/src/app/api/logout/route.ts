import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { removeRefreshToken } from "@/lib/token-store";
import { clearAuthCookies } from "@/lib/cookies";
import { success } from "@/lib/api";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  const response = success({ message: "Oturum sonlandırıldı." });
  clearAuthCookies(response);

  const refreshToken = request.cookies.get("refreshToken")?.value;
  if (refreshToken && "user" in auth) {
    await removeRefreshToken(auth.user._id.toString(), refreshToken);
  }

  return response;
}

