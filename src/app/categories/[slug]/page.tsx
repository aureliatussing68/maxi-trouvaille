import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowRight,
  Headphones,
  Truck,
} from "lucide-react";
import { CategoryGrid } from "@/components/CategoryGrid";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { MerchantOffers } from "@/components/MerchantOffers";
import { merchantOffers } from "@/lib/merchant-offers";
import { PageHeader } from "@/components/PageHeader";
import { PartnerArticlePreviewPanel } from "@/components/PartnerArticlePreviewPanel";
import {
  PartnerCategoryDemoGuidePanel,
  PartnerCategoryRelayPanel,
  PartnerCategorySafePanel,
} from "@/components/PartnerMobileShowcasePanel";
import { ProductCard } from "@/components/ProductCard";
import { isAdminModeEnabled } from "@/lib/admin";
import {
  categories,
  estCategorieFermee,
  getCategoryBySlug,
  getSubcategoriesByParentId,
  isDropshippingCategory,
  isDropshippingProduct,
  isPublicCategory,
} from "@/lib/catalog";
import {
  getCatalogProductsByCategory,
  getPublicCatalogProductsByCategory,
} from "@/lib/catalog-server";
import { getApprovedReviewSummaryMap } from "@/lib/product-reviews";
import { getProductStatsMap } from "@/lib/product-stats";

export const dynamic = "force-dynamic";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

const legacyCategoryRedirects: Record<string, string> = {
  dropshipping: "produits-partenaires",
  "dropshipping-nouveautes": "nouveautes-partenaires",
  "dropshipping-promotions": "promotions-partenaires",
  "dropshipping-maison": "maison-partenaires",
  "dropshipping-cuisine": "cuisine-partenaires",
  "dropshipping-beaute": "beaute-partenaires",
  "dropshipping-high-tech": "high-tech-partenaires",
  "dropshipping-accessoires": "accessoires-partenaires",
  "dropshipping-auto-moto": "auto-moto-partenaires",
  "dropshipping-animaux": "animaux-partenaires",
  "dropshipping-enfant": "enfant-partenaires",
  "dropshipping-mode": "mode-partenaires",
  "dropshipping-outillage": "outillage-partenaires",
  "dropshipping-gaming": "gaming-partenaires",
  "colis-surprise-palettes": "produits-partenaires",
  "palettes-destockage": "promotions-partenaires",
  "colis-mysteres": "nouveautes-partenaires",
  "colis-au-poids": "promotions-partenaires",
  "lots-bonnes-affaires": "promotions-partenaires",
  "colis-surprise": "nouveautes-partenaires",
};

export function generateStaticParams() {
  return categories
    .filter(isPublicCategory)
    .map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  return {
    title: category && isPublicCategory(category) ? category.name : "Catégorie",
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const legacyRedirect = legacyCategoryRedirects[slug];
  if (legacyRedirect) {
    // Si l'ancienne adresse mene a un rayon ferme, on repond 404 tout de
    // suite. Rediriger vers une page qui repond elle-meme 404 oblige le robot
    // a faire le detour pour rien, et brouille le signal qu'on veut envoyer :
    // ce rayon n'existe plus.
    const cible = getCategoryBySlug(legacyRedirect);
    if (cible && estCategorieFermee(cible.id)) {
      notFound();
    }
    redirect(`/categories/${legacyRedirect}`);
  }

  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  // Un rayon ferme pour non-conformite repond 404, pas 200 : sinon l'adresse
  // reste indexee et continue d'etre proposee aux internautes, alors que la
  // page ne contient plus rien. Le renvoi vers /categories est reserve aux
  // categories simplement non publiques, qui elles ont vocation a revenir.
  if (estCategorieFermee(category.id)) {
    notFound();
  }

  if (!isPublicCategory(category)) {
    redirect("/categories");
  }

  if (category.id === "dropshipping-promotions") {
    redirect("/promotions");
  }
  const subcategories = getSubcategoriesByParentId(category.id).filter(
    (item) => item.id !== "dropshipping-promotions",
  );
  const [categoryProducts, categoryCatalogProducts, deals] = await Promise.all([
    getPublicCatalogProductsByCategory(category.id),
    getCatalogProductsByCategory(category.id),
    ["dropshipping-high-tech", "dropshipping-nouveautes"].includes(category.id)
      ? merchantOffers() : Promise.resolve([]),
  ]);
  categoryProducts.sort((a, b) => Number(!!(b.isPurchasable || b.affiliateOffer)) - Number(!!(a.isPurchasable || a.affiliateOffer)));
  const adminMode = await isAdminModeEnabled();
  const isPartnerCategory = isDropshippingCategory(category);
  const partnerCandidateCount = categoryCatalogProducts.filter(
    isDropshippingProduct,
  ).length;
  const partnerRelayItems = isPartnerCategory
    ? categories
        .filter(
          (item) =>
            item.parentId === "dropshipping" && item.slug !== category.slug,
        )
        .slice(0, 6)
        .map((item, index) => ({
          href: `/categories/${item.slug}`,
          label: item.name,
          description: item.description,
          emphasis: index < 2 ? "Prioritaire" : "Rayon",
        }))
    : [];
  const productIds = categoryProducts.map((product) => product.id);
  const statsMap = await getProductStatsMap(productIds);
  const reviewSummaryMap = await getApprovedReviewSummaryMap(productIds);

  return (
    <>
      <PageHeader
        eyebrow="Catégorie"
        title={category.name}
        description={category.id === "dropshipping"
          ? "Parcourez notre sélection et vérifiez la disponibilité des articles depuis leur fiche."
          : category.description}
        compact
      />
      <section className="container-page py-10">
        {/* Panneaux de pilotage interne : visibles uniquement en mode admin,
            jamais pour les visiteurs de la boutique. */}
        {isPartnerCategory && adminMode ? (
          <div className="mb-10 grid gap-6">
            <PartnerCategorySafePanel
              categoryName={category.name}
              candidateCount={partnerCandidateCount}
              publicProductCount={categoryProducts.length}
              subcategoryCount={subcategories.length}
            />
            <PartnerCategoryDemoGuidePanel
              categoryName={category.name}
              candidateCount={partnerCandidateCount}
              publicProductCount={categoryProducts.length}
              subcategoryCount={subcategories.length}
            />
            <PartnerCategoryRelayPanel
              categoryName={category.name}
              items={partnerRelayItems}
            />
          </div>
        ) : null}
        <MerchantOffers deals={deals} />
        {subcategories.length > 0 ? (
          <div className="mb-10">
            <div className="mb-6">
              <p className="text-sm font-bold uppercase text-teal">
                Sous-catégories
              </p>
              <h2 className="mt-2 text-2xl font-black">Explorer ce rayon</h2>
            </div>
            <CategoryGrid items={subcategories} compact />
          </div>
        ) : null}
        {categoryProducts.length > 0 ? (
          <>
            {subcategories.length > 0 ? (
              <div className="mb-6">
                <p className="text-sm font-bold uppercase text-teal">
                  Produits du rayon
                </p>
                <h2 className="mt-2 text-2xl font-black">
                  Tous les articles
                </h2>
              </div>
            ) : null}
            {/* Deux colonnes sur telephone, comme partout ailleurs : un rayon
                doit se balayer, pas se derouler un produit par ecran. */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {categoryProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  stats={statsMap.get(product.id)}
                  reviewSummary={reviewSummaryMap.get(product.id)}
                />
              ))}
            </div>
          </>
        ) : deals.length ? null : (
          <section className="grid gap-6 rounded-lg border border-line bg-[#faf7f0] p-5 shadow-sm sm:p-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black">
                Aucun article dans ce rayon pour le moment
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                Vous cherchez un produit en particulier ? Écrivez-nous ou
                parcourez les autres rayons.
              </p>
            </div>

            {adminMode ? (
              <PartnerArticlePreviewPanel
                categorySlug={category.slug}
                className="bg-white"
              />
            ) : null}

            <div className="grid gap-3 md:grid-cols-3">
              <Link
                href="/boutique"
                className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-bold text-white hover:bg-[#2b2b2b]"
              >
                Retour boutique
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/suivi-colis"
                className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-bold hover:bg-[#f1eadf]"
              >
                <Truck size={17} aria-hidden="true" />
                Suivi colis
              </Link>
              <Link
                href="/contact"
                className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-bold hover:bg-[#f1eadf]"
              >
                <Headphones size={17} aria-hidden="true" />
                Service client
              </Link>
            </div>
          </section>
        )}
        <CustomerSupportQuickLinks className="mt-10" />
      </section>
    </>
  );
}
