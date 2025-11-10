import { NextRequest } from "next/server";
import { Types } from "mongoose";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { SubUser } from "@/models/SubUser";
import { User } from "@/models/User";

const ALLOWED_ROLES = new Set(["agent", "viewer"]);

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

  if (auth.user.planType !== "office") {
    return error("Bu özellik için Office planına yükseltmeniz gerekir.", 403);
  }

  const subUsers = await SubUser.find({ parentId: auth.user._id }).sort({
    createdAt: -1,
  });

  return success({
    team: subUsers.map((subUser) => ({
      id: subUser._id.toString(),
      name: subUser.name,
      email: subUser.email,
      role: subUser.role,
      createdAt: subUser.createdAt.toISOString(),
    })),
  });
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

  if (auth.user.planType !== "office") {
    return error("Bu özellik için Office planına yükseltmeniz gerekir.", 403);
  }

  const body = await request.json();
  const { name, email, role } = body ?? {};

  if (!name || !email) {
    return error("Lütfen ekip üyesi için ad ve e-posta girin.");
  }

  const normalizedEmail = String(email).toLowerCase();
  const roleValue = ALLOWED_ROLES.has(role) ? role : "agent";

  const existing = await SubUser.findOne({
    parentId: auth.user._id,
    email: normalizedEmail,
  });

  if (existing) {
    return error("Bu e-posta adresiyle zaten bir ekip üyesi bulunuyor.", 409);
  }

  try {
    const subUser = await SubUser.create({
      name,
      email: normalizedEmail,
      role: roleValue,
      parentId: auth.user._id,
    });

    await User.updateOne(
      { _id: auth.user._id },
      { $push: { subUsers: subUser._id } }
    );

    return success({
      subUser: {
        id: subUser._id.toString(),
        name: subUser.name,
        email: subUser.email,
        role: subUser.role,
        createdAt: subUser.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("team create error", err);
    return error("Ekip üyesi eklenirken bir sorun oluştu.", 500);
  }
}

export async function DELETE(request: NextRequest) {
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

  if (auth.user.planType !== "office") {
    return error("Bu özellik için Office planına yükseltmeniz gerekir.", 403);
  }

  const { id } = await request.json();
  if (!id || !Types.ObjectId.isValid(id)) {
    return error("Geçersiz ekip üyesi ID değeri.", 400);
  }

  const subUser = await SubUser.findOne({
    _id: id,
    parentId: auth.user._id,
  });

  if (!subUser) {
    return error("Ekip üyesi bulunamadı.", 404);
  }

  await SubUser.deleteOne({ _id: id });
  await User.updateOne(
    { _id: auth.user._id },
    { $pull: { subUsers: subUser._id } }
  );

  return success({ message: "Ekip üyesi silindi." });
}

