import { NextRequest } from "next/server";
import { Types } from "mongoose";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { SavedFilter } from "@/models/SavedFilter";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

  const { id } = params;
  if (!Types.ObjectId.isValid(id)) {
    return error("Geçersiz kayıt kimliği.", 400);
  }

  await SavedFilter.deleteOne({ _id: id, userId: auth.user._id });

  return success({ message: "Filtre kaldırıldı." });
}

