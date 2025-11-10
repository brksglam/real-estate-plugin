import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { SavedFilter } from "@/models/SavedFilter";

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

  const filters = await SavedFilter.find({ userId: auth.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return success({
    filters: filters.map((filter) => ({
      id: filter._id.toString(),
      name: filter.name,
      query: filter.query,
      filters: filter.filters,
      createdAt: filter.createdAt,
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

  try {
    const body = await request.json();
    const { name, query, filters } = body ?? {};

    if (!name || !query) {
      return error("Filtre adı ve sorgu zorunludur.", 400);
    }

    const saved = await SavedFilter.create({
      userId: auth.user._id,
      name,
      query,
      filters: filters ?? {},
    });

    return success({
      filter: {
        id: saved._id.toString(),
        name: saved.name,
        query: saved.query,
        filters: saved.filters,
        createdAt: saved.createdAt,
      },
    });
  } catch (err) {
    console.error("saved filter error", err);
    return error("Kayıt işlemi sırasında bir sorun oluştu.", 500);
  }
}

