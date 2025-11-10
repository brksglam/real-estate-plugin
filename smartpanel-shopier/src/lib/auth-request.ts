import { NextRequest } from "next/server";
import { TokenExpiredError } from "jsonwebtoken";

import { connectDB } from "./mongoose";
import { verifyToken } from "./auth";
import { User, IUser } from "@/models/User";
import { hasValidRefreshToken } from "./token-store";
import { isSuperuser } from "./superusers";

interface AuthSuccess {
  user: IUser;
  shouldRotateTokens: boolean;
  refreshToken?: string;
}

interface AuthFailure {
  error: "unauthorized" | "forbidden" | "trial_expired";
}

export async function authenticateRequest(
  request: NextRequest
): Promise<AuthSuccess | AuthFailure> {
  await connectDB();
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return { error: "unauthorized" };
  }

  try {
    const payload = verifyToken<{ sub: string }>(accessToken);
    const user = await findUser(payload.sub);
    if (!user) {
      return { error: "unauthorized" };
    }

    if (isTrialExpired(user)) {
      return { error: "trial_expired" };
    }

    return { user, shouldRotateTokens: false };
  } catch (err) {
    if (!(err instanceof TokenExpiredError)) {
      return { error: "unauthorized" };
    }
  }

  const refreshToken = getRefreshToken(request);
  if (!refreshToken) {
    return { error: "unauthorized" };
  }

  try {
    const refreshPayload = verifyToken<{ sub: string }>(refreshToken);
    const user = await findUser(refreshPayload.sub);
    if (!user) {
      return { error: "unauthorized" };
    }

    if (!hasValidRefreshToken(user, refreshToken)) {
      return { error: "unauthorized" };
    }

    if (isTrialExpired(user)) {
      return { error: "trial_expired" };
    }

    return {
      user,
      shouldRotateTokens: true,
      refreshToken,
    };
  } catch {
    return { error: "unauthorized" };
  }
}

function getAccessToken(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    return authorization.split(" ")[1];
  }

  return request.cookies.get("accessToken")?.value;
}

function getRefreshToken(request: NextRequest) {
  return request.cookies.get("refreshToken")?.value;
}

async function findUser(id: string) {
  if (!id) {
    return null;
  }

  return User.findById(id);
}

function isTrialExpired(user: IUser) {
  if (isSuperuser(user.email)) {
    return false;
  }

  if (user.isPaid) {
    return false;
  }

  if (!user.trialEndsAt) {
    return false;
  }

  return user.trialEndsAt.getTime() <= Date.now();
}

