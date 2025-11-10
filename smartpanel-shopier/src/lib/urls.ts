import { headers } from "next/headers";

export async function resolveBaseUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }

  let headersList: Headers | null = null;
  try {
    headersList = await headers();
  } catch {
    headersList = null;
  }

  if (headersList && typeof headersList.get === "function") {
    const host = headersList.get("host");
    const protocol =
      headersList.get("x-forwarded-proto") ??
      (process.env.NODE_ENV === "production" ? "https" : "http");

    if (host) {
      return `${protocol}://${host}`;
    }
  }

  return "http://localhost:3000";
}

