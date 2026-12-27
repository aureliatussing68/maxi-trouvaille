import type { Product } from "@/lib/catalog";

// Configuration serveur. Uniquement des liens publics délivrés par Awin
// après acceptation au programme AliExpress FR et contrôle de chaque page.
type Offer = { slug: string; url: string; expiresAt: string };
type Settings = { publisherId: string; offers: readonly Offer[] };
const settings: Settings = { publisherId: "", offers: [] };

export function reservedForPartner(slug: string, config = settings) {
  // Ne pas basculer une offre expirée vers Stripe, même avec du stock déclaré.
  return config.offers.some((offer) => offer.slug === slug);
}

export function affiliateLink(product: Product, config = settings, now = Date.now()): string | undefined {
  if (!/^[1-9]\d{0,14}$/.test(config.publisherId) || !product.dropshipping?.enabled) return;
  const matches = config.offers.filter((offer) => offer.slug === product.slug);
  if (matches.length !== 1) return;
  const { url, expiresAt } = matches[0];
  const expires = Date.parse(expiresAt);
  if (!Number.isFinite(expires) || expires <= now || new Date(expires).toISOString() !== expiresAt) return;

  // Pas de lien raccourci ou de redirection libre. Le lien doit mener à
  // l'article exact, sans référence de commande, adresse ou paramètre client.
  const source = product.dropshipping.supplierUrl || "";
  if (!/^https:\/\/(?:fr|www)\.aliexpress\.com\/item\/[1-9]\d{5,19}\.html$/.test(source)) return;
  if (!/^https:\/\/www\.awin1\.com\/cread\.php\?[^#\s]+$/.test(url)) return;
  const params = new URL(url).searchParams;
  if (params.size !== 3 || params.get("awinmid") !== "26009" ||
      params.get("awinaffid") !== config.publisherId || params.get("ued") !== source) return;
  return url;
}
