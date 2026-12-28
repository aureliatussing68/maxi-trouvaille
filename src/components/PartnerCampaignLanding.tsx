import Link from "next/link";
import {
  BadgePercent,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { MerchantOffers } from "@/components/MerchantOffers";
import { merchantOffers } from "@/lib/merchant-offers";
import { PageHeader } from "@/components/PageHeader";
import { ProductCard } from "@/components/ProductCard";
import {
  isDropshippingProduct,
  isNewProduct,
  isPromotionProduct,
} from "@/lib/catalog";
import { getPublicProducts } from "@/lib/catalog-server";
import type { PublicProduct } from "@/lib/public-product";
import { getApprovedReviewSummaryMap } from "@/lib/product-reviews";
import { getProductStatsMap } from "@/lib/product-stats";

type CampaignKind = "new" | "promotion";

type CampaignConfig = {
  badge: string;
  description: string;
  icon: LucideIcon;
  name: string;
  title: string;
  matchesProduct: (product: PublicProduct) => boolean;
};

const campaignConfigs: Record<CampaignKind, CampaignConfig> = {
  new: {
    badge: "Nouveautés",
    description:
      "Découvrez les dernières références sélectionnées pour votre quotidien.",
    icon: Sparkles,
    name: "Nouveautés",
    title: "Les nouveautés du moment",
    matchesProduct: isNewProduct,
  },
  promotion: {
    badge: "Promotions",
    description:
      "Retrouvez ici les offres de Maxi Trouvaille lorsqu’une promotion est en cours.",
    icon: BadgePercent,
    name: "Promotions",
    title: "Toutes les promotions",
    matchesProduct: (product) => product.isPurchasable && isPromotionProduct(product),
  },
};

const trustCards: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: CreditCard,
    title: "Où payer ?",
    text: "Avec un lien affilié, vous réglez votre commande chez le marchand indiqué.",
  },
  {
    icon: Truck,
    title: "Livraison",
    text: "Vérifiez les frais et la date de livraison sur le site du vendeur avant de payer.",
  },
  {
    icon: ShieldCheck,
    title: "Retours",
    text: "Pour un achat chez un marchand, utilisez son service de retour.",
  },
];

export async function PartnerCampaignLanding({ kind }: { kind: CampaignKind }) {
  const config = campaignConfigs[kind];
  const [publicProducts, deals] = await Promise.all([
    getPublicProducts(), kind === "new" ? merchantOffers() : Promise.resolve([]),
  ]);
  const campaignProducts = publicProducts
    .filter(isDropshippingProduct)
    .filter(config.matchesProduct)
    .sort((a, b) => Number(!!(b.isPurchasable || b.affiliateOffer)) - Number(!!(a.isPurchasable || a.affiliateOffer)))
    .slice(0, 48);
  const productIds = campaignProducts.map((product) => product.id);
  const [statsMap, reviewSummaryMap] = await Promise.all([
    getProductStatsMap(productIds),
    getApprovedReviewSummaryMap(productIds),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={config.badge}
        title={config.title}
        description={config.description}
      />

      <section className="container-page py-8">
        <MerchantOffers deals={deals} />
        {campaignProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {campaignProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                stats={statsMap.get(product.id)}
                reviewSummary={reviewSummaryMap.get(product.id)}
              />
            ))}
          </div>
        ) : deals.length ? null : (
          <p className="rounded-lg border border-line bg-paper p-5 text-sm leading-6 text-muted">
            {kind === "promotion" ? "Aucune promotion en ce moment." : "Aucune nouveauté pour le moment."}
            {" "}Découvrez la{" "}
            <Link href="/boutique" className="font-black text-teal underline">
              boutique complète
            </Link>
            .
          </p>
        )}
      </section>

      <section className="container-page border-t border-line py-10">
        <div className="grid gap-3 md:grid-cols-3">
          {trustCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="rounded-lg border border-line bg-paper p-4 shadow-sm"
              >
                <Icon className="text-teal" size={22} aria-hidden="true" />
                <h2 className="mt-3 text-base font-bold">{card.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted">{card.text}</p>
              </div>
            );
          })}
        </div>
        <CustomerSupportQuickLinks className="mt-10" />
      </section>
    </>
  );
}
