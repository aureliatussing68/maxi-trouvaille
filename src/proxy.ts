import { NextResponse, type NextRequest } from "next/server";
import {
  adminAccessMode,
  hasAdminAccess,
  isLoopbackHost,
  localAdminDevelopment,
} from "@/lib/admin-auth";

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
};

function deny(status: 401 | 403 | 404) {
  const headers = new Headers(privateHeaders);
  if (status === 401) {
    headers.set("WWW-Authenticate", 'Basic realm="Maxi Trouvaille", charset="UTF-8"');
  }
  return NextResponse.json({ error: "Administration indisponible." }, { status, headers });
}

export function proxy(request: NextRequest) {
  const mode = adminAccessMode();
  if (mode === "disabled") return deny(404);

  // Ne jamais demander de mot de passe en clair sur le réseau.
  const local = localAdminDevelopment() && isLoopbackHost(request.nextUrl.host);
  if (!local && request.nextUrl.protocol !== "https:") return deny(403);
  if (!hasAdminAccess(request.headers)) return deny(mode === "basic" ? 401 : 404);

  // Le navigateur peut réutiliser les identifiants Basic. Les formulaires
  // et requêtes qui modifient les données doivent venir du site lui-même.
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    if (origin !== request.nextUrl.origin || (site && site !== "same-origin")) {
      return deny(403);
    }
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(privateHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    {
      source: "/produit/:path*",
      has: [{ type: "query", key: "adminPreview", value: "1" }],
    },
  ],
};
