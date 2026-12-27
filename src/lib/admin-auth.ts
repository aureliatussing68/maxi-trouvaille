import { createHash, timingSafeEqual } from "node:crypto";

type RequestHeaders = Pick<Headers, "get">;

export function localAdminDevelopment() {
  return process.env.NODE_ENV === "development" &&
    !process.env.VERCEL && !process.env.VERCEL_ENV;
}

export function adminAccessMode() {
  if (process.env.ADMIN_MODE !== "true") return "disabled";

  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!password && localAdminDevelopment()) return "local";
  if (
    password.trim().length < 16 ||
    /remplacez[_ -]?moi|change[_ -]?me|[\r\n]/i.test(password)
  ) {
    return "disabled";
  }
  return "basic";
}

export function isLoopbackHost(host: string) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}

// Le mot de passe n'est jamais inclus dans un en-tête de réponse ni dans
// les journaux. Les deux valeurs comparées ont toujours la même longueur.
export function hasAdminAccess(headers: RequestHeaders) {
  const mode = adminAccessMode();
  if (mode === "disabled") return false;
  if (mode === "local") return isLoopbackHost(headers.get("host") ?? "");

  const value = headers.get("authorization") ?? "";
  const token = /^Basic +([A-Za-z0-9+/]+={0,2})$/i.exec(value)?.[1];
  if (!token) return false;
  const actual = createHash("sha256").update(Buffer.from(token, "base64")).digest();
  const expected = createHash("sha256").update(`admin:${process.env.ADMIN_PASSWORD}`).digest();
  return timingSafeEqual(actual, expected);
}
