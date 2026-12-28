"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Headphones,
  MessageSquareText,
  House,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { MerchantOffers } from "@/components/MerchantOffers";
import type { Deal } from "@/lib/awin-feed.mjs";
import { findGuides, findQuotes, matches, productMatches, quoteCategories, shopTerms } from "@/lib/shop-search";
import { ProductCard } from "@/components/ProductCard";
import {
  getClientCategoryNameById,
  isClientDropshippingProduct,
  isClientNewProduct,
  isClientProductPurchasable,
  isClientPromotionProduct,
  type Product,
} from "@/lib/catalog-client";
import { hasReviewedOpeningPhoto } from "@/lib/home-rotation";
import type { ProductReviewSummary } from "@/lib/product-reviews";
import type { ProductStats } from "@/lib/product-stats";

type HighlightFilter = "quotes" | "all" | "available" | "on-request" | "partner" | "new" | "promotion";
type SortKey = "recommended" | "price-asc" | "price-desc" | "name";

/**
 * "Partenaires" a ete retire de cette rangee : c'est un mot de coulisses qui
 * ne dit rien a un acheteur, et il ne filtrait rien puisque la quasi-totalite
 * du catalogue passe par le meme partenaire logistique. Le filtre lui-meme
 * reste disponible dans le code pour un usage interne.
 */
const highlightFilters: Array<{ id: HighlightFilter; label: string }> = [
  { id: "all", label: "Tout" },
  { id: "available", label: "Acheter maintenant" },
  { id: "on-request", label: "Sur demande" },
  { id: "quotes", label: "Prix sur devis" },
  { id: "new", label: "Nouveautés" },
  // « Promos » retire du choix visible le 05/08/2026 : l'affichage des prix
  // barres est coupe faute d'historique de prix reel, ce filtre ne renvoyait
  // donc plus aucun produit. Le filtre lui-meme reste dans le code, comme les
  // autres filtres internes.
];

const emptyStateCategoryLinks = [
  {
    href: "/nouveautes",
    icon: Sparkles,
    label: "Nouveautés",
    badge: "Arrivages",
    text: "Les derniers produits ajoutés à la boutique.",
  },
  {
    href: "/categories",
    icon: SlidersHorizontal,
    label: "Tous les rayons",
    badge: "Catalogue",
    text: "Parcourez les produits par catégorie.",
  },
  {
    href: "/categories/maison-partenaires",
    icon: House,
    label: "Maison",
    badge: "Rayon",
    text: "Objets utiles pour la maison, le rangement et le confort.",
  },
  {
    href: "/categories/high-tech-partenaires",
    icon: ShieldCheck,
    label: "High-tech",
    badge: "Rayon",
    text: "Accessoires connectés, charge, audio et gadgets utiles.",
  },
];

const controlledLaunchCards = [
  {
    icon: ShieldCheck,
    value: "Sélection en cours",
    title: "Articles sur demande",
    text: "Le formulaire de disponibilité ne réserve aucun article et ne déclenche aucun paiement.",
  },
  {
    icon: Sparkles,
    value: "Rayons actifs",
    title: "Univers clairs",
    text: "Retrouvez nos articles par univers, de la cuisine au high-tech.",
  },
  {
    icon: Truck,
    value: "Suivi de commande",
    title: "Retrouvez votre colis",
    text: "Pour un achat chez un marchand partenaire, utilisez le suivi fourni par ce marchand.",
  },
];

function getProductScore(product: Product) {
  return [
    isClientProductPurchasable(product) || product.affiliateOffer ? 100 : 0,
    // Photo d'ouverture relue a l'oeil : c'est le critere qui pese le plus
    // apres la disponibilite. Rien n'est cache — les fiches dont la photo est
    // un montage fournisseur restent dans la boutique, dans la recherche et
    // dans leur rayon, elles passent simplement apres. La premiere rangee que
    // voit un client doit ressembler a une vitrine.
    hasReviewedOpeningPhoto(product) ? 40 : 0,
    isClientPromotionProduct(product) ? 20 : 0,
    isClientNewProduct(product) ? 15 : 0,
    isClientDropshippingProduct(product) ? 10 : 0,
    product.availabilityOnRequest ? 0 : Math.min(product.stock, 20),
  ].reduce((total, score) => total + score, 0);
}

function matchesHighlight(product: Product, filter: HighlightFilter) {
  switch (filter) {
    case "quotes":
      return false;
    case "available":
      return isClientProductPurchasable(product) || product.affiliateOffer === true;
    case "on-request":
      return product.availabilityOnRequest === true && !product.affiliateOffer;
    case "partner":
      return isClientDropshippingProduct(product);
    case "new":
      return isClientNewProduct(product);
    case "promotion":
      return isClientPromotionProduct(product);
    case "all":
    default:
      return true;
  }
}

function sortProducts(products: Product[], sortKey: SortKey) {
  return [...products].sort((a, b) => {
    if (sortKey === "price-asc") {
      return a.price - b.price;
    }

    if (sortKey === "price-desc") {
      return b.price - a.price;
    }

    if (sortKey === "name") {
      return a.name.localeCompare(b.name, "fr");
    }

    return (
      getProductScore(b) - getProductScore(a) ||
      a.name.localeCompare(b.name, "fr")
    );
  });
}

export function ShopProductExplorer({
  products,
  deals = [],
  candidateCount = 0,
  statsByProductId,
  reviewSummaryByProductId,
  showAdminControls,
  initialQuery = "",
}: {
  products: Product[];
  deals?: Deal[];
  candidateCount?: number;
  statsByProductId: Record<string, ProductStats>;
  reviewSummaryByProductId: Record<string, ProductReviewSummary>;
  showAdminControls: boolean;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState("all");
  const [chosenFilter, setHighlight] = useState<HighlightFilter | null>(null);
  const hasOffers = deals.length > 0 || products.some(product => matchesHighlight(product, "available"));
  const highlight = chosenFilter ??
    (!query.trim() && categoryId === "all" && hasOffers ? "available" : "all");
  const [sortKey, setSortKey] = useState<SortKey>("recommended");
  // Replie par defaut : ce n'est vrai que sur telephone, la classe lg:block
  // rouvre le panneau sur ordinateur sans etat supplementaire.
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const filters = useMemo(
    () => highlightFilters.filter((filter) =>
      (filter.id === "available" && deals.length > 0) ||
      findQuotes([], "all", filter.id).length > 0 || products.some((product) => matchesHighlight(product, filter.id)),
    ),
    [products, deals.length],
  );

  const categoryOptions = useMemo(() => {
    const categoryMap = new Map<string, string>();

    products.forEach((product) => {
      const categoryName = getClientCategoryNameById(product.categoryId);
      if (categoryName) {
        categoryMap.set(product.categoryId, categoryName);
      }
    });

    if (deals.length) categoryMap.set("dropshipping-high-tech", "High-tech");
    for (const id of Object.values(quoteCategories)) {
      const label = getClientCategoryNameById(id);
      if (label) categoryMap.set(id, label);
    }

    return [...categoryMap.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [products, deals.length]);

  const terms = useMemo(() => shopTerms(query), [query]);
  const visibleProducts = useMemo(() => {
    const filtered = products.filter(product =>
      (categoryId === "all" || product.categoryId === categoryId) &&
      matchesHighlight(product, highlight) && productMatches(product, terms),
    );
    return sortProducts(filtered, sortKey);
  }, [categoryId, highlight, products, terms, sortKey]);
  const quotes = findQuotes(terms, categoryId, highlight);
  const guides = categoryId === "all" && highlight === "all" ? findGuides(terms) : [];
  const visibleDeals = deals.filter(deal =>
    (categoryId === "all" || categoryId === "dropshipping-high-tech") &&
    (highlight === "all" || highlight === "available" || highlight === "new") &&
    matches(terms, [deal.title, deal.note, deal.seller, "bureau high tech ordinateur PC"]),
  ).sort((a, b) => {
    if (sortKey === "price-asc") return a.cents - b.cents;
    if (sortKey === "price-desc") return b.cents - a.cents;
    if (sortKey === "name") return a.title.localeCompare(b.title, "fr");
    return 0;
  });
  const count = visibleProducts.length + quotes.length + visibleDeals.length;
  const summary = [
    visibleDeals.length > 0 && `${visibleDeals.length} offre${visibleDeals.length > 1 ? "s" : ""} en ligne`,
    visibleProducts.length > 0 && `${visibleProducts.length} article${visibleProducts.length > 1 ? "s" : ""}`,
    quotes.length > 0 && `${quotes.length} sur devis`,
    guides.length > 0 && `${guides.length} guide${guides.length > 1 ? "s" : ""}`,
  ].filter(Boolean).join(" · ") || "Aucun résultat";
  const quoteResults = quotes.length > 0 && (
    <section aria-labelledby="titre-devis" className="min-w-0">
      <h2 id="titre-devis" className="flex items-center gap-2 text-lg font-bold">
        <MessageSquareText className="text-teal" size={20} aria-hidden="true" />
        Prix sur devis
      </h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Vérifiez le prix livré et le délai avec votre code postal. Sans commande ni paiement.
      </p>
      <ul className="mt-3 grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
        {quotes.map(item => (
          <li key={item.slug} className="min-w-0">
            <Link href={`/demande-prix/${item.slug}`}
              className="focus-ring group flex h-full flex-col items-start rounded-lg border border-[#c2e6df] bg-[#eef8f6] p-4 hover:border-teal">
              <span className="text-xs font-bold tracking-wide text-teal">{item.reference}</span>
              <span className="mt-1 text-lg font-bold">{item.name}</span>
              <span className="mb-3 text-sm text-muted">{item.detail}</span>
              <span className="mt-auto inline-flex items-center gap-2 text-sm font-bold text-teal group-hover:underline">
                Demander le prix livré <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (categoryId !== "all" ? 1 : 0) +
    (highlight !== "all" ? 1 : 0) +
    (sortKey !== "recommended" ? 1 : 0);

  function resetFilters() {
    setQuery("");
    setCategoryId("all");
    setHighlight("all");
    setSortKey("recommended");
  }

  if (products.length === 0 && !deals.length && Object.keys(quoteCategories).length === 0) {
    return <NoPublicProductsShowcase candidateCount={candidateCount} />;
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex min-w-0 items-center gap-2 lg:hidden">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Rechercher dans la boutique</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 text-muted" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            maxLength={160} placeholder="Produit ou référence"
            className="focus-ring min-h-11 w-full rounded-md border border-line bg-paper pr-2 pl-9 text-base" />
        </label>
        <button
          type="button"
          onClick={() => setIsFilterPanelOpen((open) => !open)}
          aria-expanded={isFilterPanelOpen}
          aria-controls="filtres-boutique"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-paper px-4 text-sm font-bold shadow-sm hover:bg-[#f1eadf]"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filtrer
          {activeFilterCount > 0 ? (
            <span className="min-w-5 rounded-full bg-teal px-1.5 text-center text-xs font-bold leading-5 text-white">
              {activeFilterCount}
            </span>
          ) : null}
        </button>
      </div>
      <div className="-mt-2 flex items-center justify-between gap-2 lg:hidden">
        <span role="status" className="text-sm font-semibold text-muted">{summary}</span>
        {activeFilterCount > 0 && (
          <button type="button" onClick={resetFilters} className="focus-ring min-h-10 text-sm font-bold text-teal underline">
            {highlight === "available" && !query && categoryId === "all" ? "Tout voir" : "Tout effacer"}
          </button>
        )}
      </div>

      <div
        id="filtres-boutique"
        className={`${
          isFilterPanelOpen ? "block" : "hidden"
        } rounded-lg border border-line bg-paper p-4 shadow-sm lg:block`}
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(240px,1fr)_220px_220px] lg:items-end">
          <label className="hidden gap-2 lg:grid">
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Search size={16} aria-hidden="true" />
              Recherche
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="search" maxLength={160}
              placeholder="Produit, référence, usage…"
              className="min-h-11 min-w-0 rounded-md border border-line bg-white px-3 text-sm font-medium outline-none transition focus:border-teal focus:ring-2 focus:ring-[#bfe7df]"
            />
          </label>

          <label className="grid gap-2">
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <SlidersHorizontal size={16} aria-hidden="true" />
              Rayon
            </span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="min-h-11 min-w-0 rounded-md border border-line bg-white px-3 text-sm font-medium outline-none transition focus:border-teal focus:ring-2 focus:ring-[#bfe7df]"
            >
              <option value="all">Tous les rayons</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-2">
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <ArrowUpDown size={16} aria-hidden="true" />
              Tri
            </span>
            <select
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
              className="min-h-11 min-w-0 rounded-md border border-line bg-white px-3 text-sm font-medium outline-none transition focus:border-teal focus:ring-2 focus:ring-[#bfe7df]"
            >
              <option value="recommended">Recommandés</option>
              <option value="price-asc">Prix croissant</option>
              <option value="price-desc">Prix décroissant</option>
              <option value="name">Nom A-Z</option>
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {filters.map((filter) => {
              const isActive = filter.id === highlight;

              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setHighlight(filter.id)}
                  className={`focus-ring inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm font-bold transition ${
                    isActive
                      ? "border-teal bg-[#eef8f6] text-teal"
                      : "border-line bg-white text-muted hover:text-foreground"
                  }`}
                >
                  {filter.id === "new" ? (
                    <Sparkles size={15} aria-hidden="true" />
                  ) : null}
                  {filter.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span role="status" className="hidden text-sm font-bold text-muted lg:inline">
              {summary}
            </span>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetFilters}
                className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm font-bold hover:bg-[#f1eadf]"
              >
                <X size={15} aria-hidden="true" />
                Réinitialiser
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <MerchantOffers deals={visibleDeals} />
      {guides.length > 0 && (
        <nav aria-label="Guides associés à la recherche" className="grid gap-2">
          {guides.map(guide => (
            <Link key={guide.slug} href={`/guides-achat/${guide.slug}`}
              className="focus-ring flex min-h-12 items-center gap-3 rounded-lg border border-line bg-[#fff9e9] px-4 py-3 text-sm font-bold hover:underline">
              <BookOpen size={18} className="shrink-0 text-teal" aria-hidden="true" />
              <span><span className="text-teal">Guide · </span>{guide.title}</span>
              <ArrowRight size={16} className="ml-auto shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      )}
      {/* Deux colonnes sur telephone, comme les rayons : le client passe d'un
          produit par ecran a quatre, il peut enfin balayer l'offre. */}
      {visibleProducts.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              stats={statsByProductId[product.id]}
              reviewSummary={reviewSummaryByProductId[product.id]}
              showAdminControls={showAdminControls}
              priority={index < 4}
            />
          ))}
        </div>
      )}
      {quoteResults}
      {!count && !guides.length && (
        <section className="grid gap-6 border-y border-line bg-[#faf7f0] py-8">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <p className="inline-flex items-center gap-2 rounded-md bg-[#eef8f6] px-3 py-2 text-sm font-bold text-teal">
              <ShieldCheck size={16} aria-hidden="true" />
              Aucun résultat
            </p>
            <h2 className="mt-4 text-2xl font-black">
              Aucun produit ne correspond à votre recherche
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold leading-6 text-muted">
              Essayez un autre mot-clé ou explorez les rayons ci-dessous.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="focus-ring mt-4 min-h-11 rounded-md bg-teal px-4 text-sm font-bold text-white hover:bg-[#115e59]"
            >
              Effacer les filtres
            </button>
          </div>

          <div className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
            {emptyStateCategoryLinks.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="focus-ring group flex min-h-44 flex-col justify-between rounded-lg border border-line bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#d5c8b7] hover:shadow-md"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef8f6] text-teal">
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <span className="rounded-md bg-[#f6f1e8] px-2 py-1 text-[11px] font-bold uppercase text-teal">
                      {item.badge}
                    </span>
                  </span>
                  <span>
                    <span className="mt-4 flex items-center justify-between gap-3 text-base font-bold group-hover:text-teal">
                      {item.label}
                      <ArrowRight size={16} aria-hidden="true" />
                    </span>
                    <span className="mt-2 block text-sm leading-6 text-muted">
                      {item.text}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="grid gap-3 px-4 md:grid-cols-3">
            <Link
              href="/guides-achat"
              className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-bold text-white hover:bg-[#2b2b2b]"
            >
              <BookOpen size={17} aria-hidden="true" />
              Guides d’achat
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
    </div>
  );
}

function NoPublicProductsShowcase({
  candidateCount,
}: {
  candidateCount: number;
}) {
  const candidateText =
    candidateCount > 0
      ? `${candidateCount} produits en préparation`
      : "Produits en préparation";

  return (
    <section className="grid gap-7 border-y border-line bg-[#faf7f0] py-8">
      <div className="grid gap-5 px-4 lg:grid-cols-[1fr_0.8fr] lg:items-end">
        <div>
          <p className="inline-flex items-center gap-2 rounded-md bg-[#eef8f6] px-3 py-2 text-sm font-bold uppercase text-teal">
            <ShieldCheck size={16} aria-hidden="true" />
            Catalogue
          </p>
          <h2 className="mt-4 max-w-3xl text-2xl font-black leading-tight sm:text-3xl">
            Notre sélection est en préparation.
          </h2>
          <p className="mt-3 max-w-3xl text-sm font-semibold leading-6 text-muted">
            Vous cherchez un article en particulier ? Écrivez-nous depuis la page Contact.
          </p>
        </div>
        <div className="rounded-md border border-line bg-white p-4">
          <p className="text-sm font-bold uppercase text-teal">En coulisses</p>
          <p className="mt-2 text-3xl font-black">{candidateText}</p>
          <p className="mt-2 text-sm font-semibold leading-6 text-muted">
            Nous privilégions des produits utiles, faciles à comprendre et
            livrés avec un suivi.
          </p>
        </div>
      </div>

      <div className="grid gap-3 px-4 md:grid-cols-3">
        {controlledLaunchCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.title}
              className="rounded-md border border-line bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-teal">{card.value}</p>
                  <h3 className="mt-1 text-base font-bold">{card.title}</h3>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef8f6] text-teal">
                  <Icon size={19} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">{card.text}</p>
            </article>
          );
        })}
      </div>

      <div className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {emptyStateCategoryLinks.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="focus-ring group flex min-h-44 flex-col justify-between rounded-md border border-line bg-white p-4 text-left transition hover:border-[#d5c8b7] hover:bg-[#fbfaf7]"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef8f6] text-teal">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="rounded-md bg-[#f6f1e8] px-2 py-1 text-[11px] font-bold uppercase text-teal">
                  {item.badge}
                </span>
              </span>
              <span>
                <span className="mt-4 flex items-center justify-between gap-3 text-base font-bold group-hover:text-teal">
                  {item.label}
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
                <span className="mt-2 block text-sm leading-6 text-muted">
                  {item.text}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-3 px-4 md:grid-cols-3">
        <Link
          href="/guides-achat"
          className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-bold text-white hover:bg-[#2b2b2b]"
        >
          <BookOpen size={17} aria-hidden="true" />
          Guides d’achat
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
  );
}
