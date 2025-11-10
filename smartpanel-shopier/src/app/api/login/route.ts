import { NextRequest } from "next/server";

import { connectDB } from "@/lib/mongoose";
import { User } from "@/models/User";
import { comparePassword } from "@/lib/auth";
import { addRefreshToken } from "@/lib/token-store";
import { error, success } from "@/lib/api";
import { setAuthCookies } from "@/lib/cookies";
import { serializeUser } from "@/lib/serializers";
import { isSuperuser, SUPERUSER_PLAN_TYPE } from "@/lib/superusers";

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return error("E-posta ve şifre zorunludur.");
    }

    const normalizedEmail = email.toLowerCase();
    await connectDB();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return error("Geçersiz kimlik bilgileri.", 401);
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return error("Geçersiz kimlik bilgileri.", 401);
    }

    const superuser = isSuperuser(normalizedEmail);

    if (superuser) {
      user.isPaid = true;
      user.planType = SUPERUSER_PLAN_TYPE;
      await user.save();
    } else if (
      !user.isPaid &&
      user.trialEndsAt &&
      user.trialEndsAt.getTime() <= Date.now()
    ) {
      return error(
        "Deneme süreniz sona erdi. Abonelik satın alarak devam edebilirsiniz.",
        403
      );
    }

    if (!user.planType) {
      user.planType = user.isPaid ? "basic" : "trial";
      await user.save();
    }

    const response = success({
      user: serializeUser(user),
    });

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
    console.error("login error", err);
    return error("Giriş işlemi sırasında bir sorun oluştu.", 500);
  }
}

