import { NextRequest } from "next/server";

import { connectDB } from "@/lib/mongoose";
import { User } from "@/models/User";
import { hashPassword } from "@/lib/auth";
import { addRefreshToken } from "@/lib/token-store";
import { created, error } from "@/lib/api";
import { setAuthCookies } from "@/lib/cookies";
import { serializeUser } from "@/lib/serializers";

const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, password } = body ?? {};

    if (!name || !email || !password) {
      return error("Lütfen tüm zorunlu alanları doldurun.");
    }

    await connectDB();

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return error("Bu e-posta adresiyle kayıtlı kullanıcı bulunmaktadır.", 409);
    }

    const hashedPassword = await hashPassword(password);
    const trialEndsAt = new Date(Date.now() + TRIAL_DURATION_MS);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      trialEndsAt,
      isPaid: false,
      planType: "trial",
      subUsers: [],
    });

    const response = created({ user: serializeUser(user) });
    const { refreshToken, refreshTokenExpiresAt } = setAuthCookies(
      response,
      user
    );
    await addRefreshToken(
      user._id.toString(),
      refreshToken,
      refreshTokenExpiresAt
    );

    return response;
  } catch (err) {
    console.error("register error", err);
    return error("Kayıt işlemi sırasında bir sorun oluştu.", 500);
  }
}

