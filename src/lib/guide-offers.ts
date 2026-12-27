import type { buyingGuides } from "@/lib/buying-guides";

export type GuideId = (typeof buyingGuides)[number]["slug"];

// Ces marchands sont autorisés pour la validation des liens uniquement.
// Leur présence ici ne vaut ni adhésion, ni annonce publique d'un partenariat.
const merchants = {
  "38644": { name: "Vitrine Magique", hosts: ["www.vitrinemagique.com"] },
  "128037": { name: "UGREEN", hosts: ["fr.ugreen.com"] },
  "121144": { name: "Juskys", hosts: ["juskys.fr", "www.juskys.fr"] },
  "83047": { name: "JAPANNEXT", hosts: ["japannext.fr", "eu.japannext.com"] },
  "6948": { name: "Cdiscount", hosts: ["www.cdiscount.com"] },
} satisfies Record<string, { name: string; hosts: string[] }>;

type Placement = {
  guide: GuideId;
  merchantId: keyof typeof merchants;
  title: string;
  destination: string;
  trackingLink: string;
  expiresAt: string;
};
type Account = {
  publisherId: string;
  // Renseigner seulement après acceptation de chaque programme.
  approved: readonly (keyof typeof merchants)[];
  placements: readonly Placement[];
};
const current: Account = { publisherId: "", approved: [], placements: [] };

// Ne traiter que les liens profonds Awin contrôlés, jamais un paramètre
// fourni par un visiteur. Une offre invalide ne doit pas masquer le guide.
export function guideOffers(guide: GuideId, config = current, now = Date.now()) {
  if (!/^[1-9]\d{0,14}$/.test(config.publisherId)) return [];
  const seen = new Set<string>();
  return config.placements.flatMap((p) => {
    if (p.guide !== guide || !config.approved.includes(p.merchantId) ||
        !Object.hasOwn(merchants, p.merchantId) || !p.title.trim() || seen.has(p.destination)) return [];
    const merchant = merchants[p.merchantId];
    const end = Date.parse(p.expiresAt);
    if (!Number.isFinite(end) || end <= now || new Date(end).toISOString() !== p.expiresAt) return [];
    if (!/^https:\/\/www\.awin1\.com\/cread\.php\?[^#\s]+$/.test(p.trackingLink)) return [];
    try {
      const target = new URL(p.destination);
      // Un lien propre, sans identifiant client, URL imbriquée ou redirection.
      if (target.protocol !== "https:" || !merchant.hosts.includes(target.hostname) ||
          target.origin + target.pathname !== p.destination ||
          !/^\/[A-Za-z0-9][A-Za-z0-9./_~-]*$/.test(target.pathname)) return [];
      const params = new URL(p.trackingLink).searchParams;
      if (params.size !== 3 || params.get("awinmid") !== p.merchantId ||
          params.get("awinaffid") !== config.publisherId || params.get("ued") !== p.destination) return [];
    } catch {
      return [];
    }
    seen.add(p.destination);
    return [{ name: merchant.name, title: p.title.trim(), href: p.trackingLink }];
  });
}
