import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { Listing } from "@/models/Listing";
import { isFsboListing } from "@/lib/listing-utils";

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

  const searchParams = request.nextUrl.searchParams;
  const excludeFsbo = searchParams.get("exclude") === "true";

  const listings = await Listing.find({ userId: auth.user._id }).lean();

  const filtered = listings.filter((listing) => {
    const fsboFlag =
      listing.fsbo || isFsboListing(listing.description ?? "");
    return excludeFsbo ? !fsboFlag : fsboFlag;
  });

  return success({
    listings: filtered.map((listing) => ({
      id: listing._id.toString(),
      title: listing.title,
      price: listing.price,
      location: listing.location,
      sourceUrl: listing.sourceUrl,
      fsbo: listing.fsbo,
    })),
  });
}

