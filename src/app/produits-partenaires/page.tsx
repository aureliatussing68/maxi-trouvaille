import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  BadgePercent,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { CategoryGrid } from "@/components/CategoryGrid";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { PageHeader } from "@/components/PageHeader";
import { ProductCard } from "@/components/ProductCard";
import {
  homeShowcaseCategoryIds,
  isDropshippingProduct,
  isNewProduct,
  isPromotionProduct,
} from "@/lib/catalog";
import { getPublicProducts } from "@/lib/catalog-server";
import { getApprovedReviewSummaryMap } from "@/lib/product-reviews";
import { getProductStatsMap } from "@/lib/product-stats";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nos rayons",
  description:
    "Retrouvez les produits Maxi Trouvaille par rayon et vérifiez leur disponibilité.",
};

export default async function PartnerProductsPage() {
  const publicProducts = await getPublicProducts();
  const partnerProducts = publicProducts.filter(isDropshippingProduct);
  const highlightedProducts = [
    ...partnerProducts.filter(isPromotionProduct),
    ...partnerProducts.filter(
      (product) => isNewProduct(product) && !isPromotionProduct(product),
    ),
    ...partnerProducts,
  ].filter(
    (product, index, source) =>
      source.findIndex((item) => item.id === product.id) === index,
  );
  const productIds = highlightedProducts.map((product) => product.id);
  const [statsMap, reviewSummaryMap] = await Promise.all([
    getProductStatsMap(productIds),
    getApprovedReviewSummaryMap(productIds),
  ]);

  return (
    <>
      {/* En-tete court : sur telephone, l'en-tete pleine hauteur suivie de
          trois grandes cartes de reassurance faisait deux ecrans avant le
          premier rayon. */}
      <PageHeader
        eyebrow="Nos rayons"
        title="Tous les rayons"
        description={`Parcourez nos ${homeShowcaseCategoryIds.length} rayons et vérifiez la disponibilité des articles qui vous intéressent.`}
        compact
      />

      {/* Meme bandeau de reassurance compact que sur l'accueil : une ligne,
          pas trois cartes. */}
      <section className="border-b border-line bg-paper">
        <div className="container-page grid grid-cols-2 gap-x-4 gap-y-5 py-6 lg:grid-cols-3">
          <TrustItem
            icon={<ShieldCheck size={18} aria-hidden="true" />}
            title="Paiement sécurisé"
            text="Par carte, directement sur Maxi Trouvaille."
          />
          <TrustItem
            icon={<Truck size={18} aria-hidden="true" />}
            title="Livraison suivie"
            text="Numéro de suivi sur chaque commande."
          />
          <TrustItem
            icon={<PackageCheck size={18} aria-hidden="true" />}
            title="Articles sur demande"
            text="Disponibilité et délai par e-mail, sans paiement."
          />
        </div>
      </section>

      <section className="container-page py-10">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal">
              Rayons
            </p>
            <h2 className="mt-2 text-[26px] font-black leading-tight sm:text-3xl">
              Trouvez votre bonheur par univers
            </h2>
          </div>
          <Link
            href="/categories/produits-partenaires"
            className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line px-4 text-sm font-bold hover:bg-[#f1eadf]"
          >
            Toutes les sous-catégories
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <CategoryGrid featuredOnly compact eagerImageCount={0} />
      </section>

      <section className="container-page pb-12">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold uppercase text-teal">
              <BadgePercent size={16} aria-hidden="true" />
              Sélection du moment
            </p>
            <h2 className="mt-2 text-2xl font-black">
              Les articles du catalogue
            </h2>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-md bg-[#eff6ff] px-3 py-2 text-sm font-bold text-[#1d4ed8]">
            <Sparkles size={16} aria-hidden="true" />
            {highlightedProducts.length} article{highlightedProducts.length > 1 ? "s" : ""} en ligne
          </span>
        </div>

        {highlightedProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {highlightedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                stats={statsMap.get(product.id)}
                reviewSummary={reviewSummaryMap.get(product.id)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-line bg-paper p-5 text-sm leading-6 text-muted">
            Aucun article dans ce rayon pour le moment. Découvrez la{" "}
            <Link href="/boutique" className="font-black text-teal underline">
              boutique complète
            </Link>
            .
          </p>
        )}
        <CustomerSupportQuickLinks className="mt-10" />
      </section>
    </>
  );
}

function TrustItem({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#eef8f6] text-teal">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-[13px] font-bold leading-4">{title}</h2>
        <p className="mt-1 text-[13px] leading-5 text-muted">{text}</p>
      </div>
    </div>
  );
}
