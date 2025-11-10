import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { isSuperuser } from "@/lib/superusers";

const JWT_SECRET =
  process.env.JWT_SECRET ?? "SMARTPANEL_SUPER_SECRET_KEY_2025";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.toLowerCase() ?? "";
const SECRET_KEY = new TextEncoder().encode(JWT_SECRET);

const ACTIVE_SUBSCRIPTION_PATHS = [
  "/analytics",
  "/analyze",
  "/reports",
  "/assistant",
  "/team",
  "/payments",
  "/api/analytics",
  "/api/analyze",
  "/api/analyze/comment",
  "/api/analyze/query",
  "/api/team",
  "/api/payments",
  "/api/listings/fsbo",
  "/api/reports",
  "/api/actions",
  "/api/actions/recommend",
  "/api/saved-filters",
];

export async function middleware(request: NextRequest) {
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction) {
    const proto = request.headers.get("x-forwarded-proto");
    if (proto && proto !== "https") {
      const redirectUrl = new URL(request.url);
      redirectUrl.protocol = "https:";
      return NextResponse.redirect(redirectUrl, 308);
    }
  }

  if (request.method === "OPTIONS") {
    const response = NextResponse.json({}, { status: 200 });
    setCorsHeaders(response);
    return response;
  }

  const path = request.nextUrl.pathname;
  const isApiRequest = path.startsWith("/api/");
  const requiresAdmin = path.startsWith("/admin") || path.startsWith("/api/admin");
  const requiresActiveSubscription = ACTIVE_SUBSCRIPTION_PATHS.some((prefix) =>
    path.startsWith(prefix)
  );

  if (!requiresAdmin && !requiresActiveSubscription) {
    const response = NextResponse.next();
    if (isApiRequest) {
      setCorsHeaders(response);
    }
    return response;
  }

  const auth = await getAuthClaims(request);

  if (auth.status === "missing" || auth.status === "invalid") {
    return handleUnauthorized(request, isApiRequest);
  }

  if (auth.status === "expired") {
    // Allow request to proceed so server-side logic can yenile tokens.
    const response = NextResponse.next();
    if (isApiRequest) {
      setCorsHeaders(response);
    }
    return response;
  }

  const claims = auth.claims;

  const email = claims.email?.toLowerCase();
  const superuser = isSuperuser(email);

  if (requiresAdmin) {
    if (
      !superuser &&
      (!ADMIN_EMAIL || email !== ADMIN_EMAIL)
    ) {
      return handleForbidden(request, isApiRequest);
    }
  }

  if (requiresActiveSubscription && !superuser) {
    const planType = claims.planType ?? "trial";
    const isPaid = claims.isPaid ?? false;

    const needsOfficeAccess = path.startsWith("/team");
    const needsProAccess = path.startsWith("/analytics");

    if (!isPaid) {
      return handleTrialExpired(request, isApiRequest);
    }

    if (needsOfficeAccess && planType !== "office") {
      return handleForbidden(request, isApiRequest);
    }

    if (needsProAccess && !["pro", "office"].includes(planType)) {
      return handleForbidden(request, isApiRequest);
    }
  }

  const response = NextResponse.next();
  if (isApiRequest) {
    setCorsHeaders(response);
  }
  return response;
}

export const config = {
  matcher: [
    "/api/:path*",
    "/analytics",
    "/analytics/:path*",
    "/analyze",
    "/analyze/:path*",
    "/reports",
    "/reports/:path*",
    "/team",
    "/team/:path*",
    "/payments",
    "/payments/:path*",
    "/admin/:path*",
    "/assistant",
    "/assistant/:path*",
  ],
};

function setCorsHeaders(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,DELETE,OPTIONS"
  );
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );
}

async function getAuthClaims(
  request: NextRequest
): Promise<
  | { status: "missing" }
  | { status: "invalid" }
  | { status: "expired" }
  | { status: "ok"; claims: AuthClaims }
> {
  const token = request.cookies.get("accessToken")?.value;
  if (!token) {
    return { status: "missing" };
  }

  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return { status: "ok", claims: payload as AuthClaims };
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "ERR_JWT_EXPIRED") {
      return { status: "expired" };
    }
    return { status: "invalid" };
  }
}

function handleUnauthorized(request: NextRequest, isApi: boolean) {
  if (isApi) {
    const response = NextResponse.json(
      { status: "error", message: "Yetkisiz erişim." },
      { status: 401 }
    );
    setCorsHeaders(response);
    return response;
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

function handleForbidden(request: NextRequest, isApi: boolean) {
  if (isApi) {
    const response = NextResponse.json(
      { status: "error", message: "Bu kaynağa erişim yetkiniz yok." },
      { status: 403 }
    );
    setCorsHeaders(response);
    return response;
  }

  return NextResponse.redirect(new URL("/dashboard", request.url));
}

function handleTrialExpired(request: NextRequest, isApi: boolean) {
  if (isApi) {
    const response = NextResponse.json(
      {
        status: "error",
        message: "Deneme süreniz sona erdi. Abonelik satın alın.",
      },
      { status: 403 }
    );
    setCorsHeaders(response);
    return response;
  }

  return NextResponse.redirect(new URL("/trial-expired", request.url));
}

type AuthClaims = {
  sub: string;
  email?: string;
  planType?: string;
  isPaid?: boolean;
  trialEndsAt?: string | null;
};

