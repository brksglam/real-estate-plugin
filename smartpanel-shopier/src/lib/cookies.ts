import { NextResponse } from "next/server";
import { signAccessToken, signRefreshToken } from "./auth";
import { IUser } from "@/models/User";

const isProd = process.env.NODE_ENV === "production";
const ACCESS_TOKEN_MAX_AGE = 60 * 15;
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 7;
const REFRESH_TOKEN_TTL_MS = REFRESH_TOKEN_MAX_AGE * 1000;

export function setAuthCookies(
  response: NextResponse,
  user: IUser,
  options?: { rotateRefresh?: boolean }
) {
  const payload = {
    sub: user._id.toString(),
    email: user.email,
    planType: user.planType,
    isPaid: user.isPaid,
    trialEndsAt: user.trialEndsAt ? user.trialEndsAt.toISOString() : null,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  response.cookies.set("accessToken", accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  if (options?.rotateRefresh ?? true) {
    response.cookies.set("refreshToken", refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });
  }

  return {
    accessToken,
    refreshToken,
    refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  };
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set("accessToken", "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set("refreshToken", "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

