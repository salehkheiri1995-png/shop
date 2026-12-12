import type { MetadataRoute } from "next";
import { getSettings, getSafeBaseUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  let baseUrl = "http://localhost:3000";
  try {
    const s = await getSettings();
    baseUrl = getSafeBaseUrl(s);
  } catch {
    // ignore
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/seller/register"],
        disallow: [
          "/admin",
          "/seller",
          "/account",
          "/cart",
          "/checkout",
          "/payment",
          "/invoice",
          "/api",
          "/track-order",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
