import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";

/**
 * Open to every search engine and AI assistant. Only private areas are closed.
 * Note "/owner/" and "/owner$": a plain "/owner" would also block the public /owners page.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/owner/", "/owner$", "/me/", "/account", "/welcome", "/auth/", "/api/"] },
    sitemap: absolute("/sitemap.xml"),
  };
}
