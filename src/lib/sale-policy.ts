import { pausedListings } from "@/lib/paused-listings";
import { reservedForPartner } from "@/lib/affiliate-offers";
import { getEmailSettings } from "@/lib/mailer";
import type { Product } from "@/lib/catalog";

// These listings must be corrected and reviewed before they can be shown again.
// No catalogue data is deleted. This check also applies to direct URLs and old carts.
const inconsistent = new Set([
  "distributeur-oeufs-roulant-frigo",
  "peigne-poils-chat-autonettoyant",
  "gamelle-macaron-chat-chien-anti-choc",
  "support-telephone-magnetique-voiture-promo",
  "rouleau-anti-poils-animaux-autonettoyant",
  "coffret-cle-cliquet-douilles-46-pieces",
  "cubes-rangement-valise-lot-6",
]);

export function isQuarantined(product: Pick<Product, "slug">) {
  return inconsistent.has(product.slug) || pausedListings.has(product.slug);
}

// Server-only. Positive, cumulative sales ceilings by product slug, never a
// supplier's unverified stock figure. Invalid or missing settings fail closed.
export function approvedUnits(product: Product): number {
  if (isQuarantined(product) || reservedForPartner(product.slug) || !product.dropshipping?.enabled) return 0;
  try {
    const limits = JSON.parse(process.env.MAXI_VERIFIED_STOCK || "{}");
    const value = limits?.[product.slug];
    if (!Number.isSafeInteger(value) || value <= 0) return 0;
    return Math.max(0, Math.min(value, product.stock, product.dropshipping.supplierStock ?? 0));
  } catch {
    return 0;
  }
}

export function checkoutReady() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  const live = key.startsWith("sk_live_");
  const production = process.env.VERCEL_ENV === "production" ||
    (!process.env.VERCEL_ENV && process.env.NODE_ENV === "production");
  if (production && !live) return false;
  if (live) {
    const mail = getEmailSettings();
    if (!mail.enabled || !mail.hasCustomFrom || !mail.notificationTo) return false;
    try {
      const url = new URL(process.env.NEXT_PUBLIC_SITE_URL || "");
      if (url.protocol !== "https:" || url.pathname !== "/" || url.username || url.password ||
          url.search || url.hash || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return false;
    } catch {
      return false;
    }
  }
  return Boolean(
    (process.env.DROPSHIPPING_ORDERS_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL) &&
    process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") &&
    !process.env.STRIPE_WEBHOOK_SECRET.includes("remplacez_moi") &&
    !key.includes("remplacez_moi") && key.length > 30 &&
    (live ? process.env.STRIPE_ENABLE_LIVE_PAYMENTS === "true" && process.env.VERCEL_ENV !== "preview"
      : key.startsWith("sk_test_") && process.env.VERCEL_ENV !== "production")
  );
}
