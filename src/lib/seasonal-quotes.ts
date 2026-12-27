// Ces articles sont des demandes de prix, jamais des lignes de catalogue ou de panier.
export const seasonalQuotes = [
  {
    slug: "amio-03568",
    reference: "AMiO 03568",
    name: "Organisateur de coffre",
    detail: "Avec compartiment isotherme",
  },
  {
    slug: "amboise-pd25833",
    reference: "Amboise PD25833",
    name: "Paire de taies d’oreiller",
    detail: "Satin de coton · 50 × 70 cm",
  },
  {
    slug: "ribiland-prh090220x120",
    reference: "Ribiland PRH090220X120",
    name: "Housse de table rectangulaire",
    detail: "220 × 120 × 70 cm",
  },
] as const;

export function seasonalQuote(slug: string) {
  return seasonalQuotes.find(item => item.slug === slug);
}

export function quoteProduct(item: (typeof seasonalQuotes)[number]) {
  return {
    id: `devis-${item.slug}`,
    name: `${item.name} · ${item.reference} · ${item.detail}`,
    slug: item.slug,
    price: null,
    availabilityOnRequest: true,
  } as const;
}
