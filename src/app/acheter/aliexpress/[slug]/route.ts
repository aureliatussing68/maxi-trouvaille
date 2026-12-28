import { affiliateLink } from "@/lib/affiliate-offers";
import { getPublicCatalogProductBySlug } from "@/lib/catalog-server";

export const dynamic = "force-dynamic";

// Vérifier à nouveau l'offre au clic, même si la carte a été ouverte avant son expiration.
// La destination provient uniquement de la configuration du serveur.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = /^[a-z0-9-]{1,160}$/.test(slug) ? await getPublicCatalogProductBySlug(slug) : undefined;
  const href = product && affiliateLink(product);
  return new Response(null, {
    status: 302,
    headers: {
      "Location": href || "/boutique",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
