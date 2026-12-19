import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "https://inoveresto.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo", "/register", "/login"],
        disallow: [
          "/api/",
          "/auth/",
          "/gerant/",
          "/serveur/",
          "/cuisine/",
          "/caisse/",
          "/onboarding",
          "/reset-password",
          "/r/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
