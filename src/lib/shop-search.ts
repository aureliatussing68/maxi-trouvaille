import { buyingGuides } from "@/lib/buying-guides";
import { getClientCategoryNameById, type Product } from "@/lib/catalog-client";
import { seasonalQuotes } from "@/lib/seasonal-quotes";

const stopWords = new Set(["a", "au", "aux", "d", "de", "des", "du", "en", "et", "l", "la", "le", "les", "pour", "un", "une", "x"]);

function words(text: string) {
  return text.toLowerCase().replace(/\busb[- ]?c\b/g, "usbc").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe").replace(/(\d)x(?=\d)/g, "$1 ")
    .match(/[a-z0-9]+/g) ?? [];
}

// Match individual words in any order. Keep the digits of a reference intact,
// including leading zeros. Never index private stock or supplier attributes.
export function shopTerms(query: string) {
  const tokens = words(query.slice(0, 160));
  return [...new Set(tokens.filter(word => !stopWords.has(word)))];
}

export function matches(terms: string[], fields: string[]) {
  if (!terms.length) return true;
  const tokens = words(fields.join(" "));
  return terms.every(term => tokens.some(token => token.startsWith(term) || (term.length > 3 && term === token + "s")));
}

export function productMatches(product: Product, terms: string[]) {
  return matches(terms, [
    product.name, product.shortDescription, product.description,
    getClientCategoryNameById(product.categoryId) ?? "", ...product.features,
  ]);
}

type QuoteSlug = (typeof seasonalQuotes)[number]["slug"];

export const quoteCategories = {
  "amio-03568": "dropshipping-auto-moto",
  "amboise-pd25833": "dropshipping-maison",
  "ribiland-prh090220x120": "dropshipping-maison",
} satisfies Record<QuoteSlug, string>;

export function findQuotes(terms: string[], categoryId: string, filter: string) {
  if (!["all", "new", "on-request", "quotes"].includes(filter)) return [];
  return seasonalQuotes.filter(item => {
    const category = quoteCategories[item.slug];
    if (categoryId !== "all" && category !== categoryId) return false;
    return matches(terms, [
      item.name, item.detail, item.reference, item.reference.replace(/\s/g, ""),
      item.reference.replace(/([a-z])(\d)/gi, "$1 $2"),
      getClientCategoryNameById(category) ?? "", "devis",
      item.slug === "amio-03568" ? "organiseur voiture" : "",
    ]);
  });
}

const guideTopics = {
  bureau: "ordinateur portable support PC hub écran USB C HDMI câbles clavier",
  rangement: "bocaux boîtes rangement cuisine étagère",
  sorties: "gourde inox bouteille sac à dos poids randonnée",
};

// Keep results separate from items that can be ordered or quoted.
export function findGuides(terms: string[]) {
  if (!terms.length) return [];
  return buyingGuides.filter(guide => matches(terms, [
    guide.slug, guide.category, guide.title, guideTopics[guide.slug], "guides achat",
  ]));
}
