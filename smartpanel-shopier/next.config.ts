import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_SHOPIER_URL:
      process.env.SHOPIER_URL ??
      "https://www.shopier.com/ShowProduct.aspx?sid=SMARTPANEL123",
  },
};

export default nextConfig;
