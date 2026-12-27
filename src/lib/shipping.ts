import type { Product } from "@/lib/catalog";

export const SHIPPING_STORAGE_KEY = "maxi-trouvaille-shipping-v2";

export const shippingMethodIds = [
  "pickup",
  "mondial-relay",
  "colissimo",
] as const;

export type ShippingMethodId = (typeof shippingMethodIds)[number];

export type ShippingCustomerDetails = {
  firstName: string;
  lastName: string;
  street: string;
  postalCode: string;
  city: string;
  phone: string;
  email: string;
};

export type ShippingSelection = {
  methodId: ShippingMethodId | "";
  customer: ShippingCustomerDetails;
};

export type ShippingValidationResult =
  | {
      ok: true;
      selection: ShippingSelection;
      method: ShippingMethod;
    }
  | {
      ok: false;
      selection: ShippingSelection;
      error: string;
    };

export type ShippingMethod = {
  id: ShippingMethodId;
  label: string;
  price: number;
  shortLabel: string;
  description: string;
};

export const shippingMethods: ShippingMethod[] = [
  {
    id: "colissimo",
    label: "Livraison suivie à domicile",
    shortLabel: "Livraison suivie",
    price: 390,
    description:
      "Livraison suivie en France métropolitaine, Corse comprise.",
  },
];

export const emptyShippingSelection: ShippingSelection = {
  methodId: "",
  customer: {
    firstName: "",
    lastName: "",
    street: "",
    postalCode: "",
    city: "",
    phone: "",
    email: "",
  },
};

export function getShippingMethodById(methodId: unknown) {
  return shippingMethods.find((method) => method.id === methodId);
}

export function sanitizeShippingSelection(input: unknown): ShippingSelection {
  if (!input || typeof input !== "object") {
    return emptyShippingSelection;
  }

  const maybeSelection = input as Partial<ShippingSelection>;
  const methodId = shippingMethodIds.some((id) => id === maybeSelection.methodId)
    ? maybeSelection.methodId
    : "";
  const customer =
    maybeSelection.customer && typeof maybeSelection.customer === "object"
      ? maybeSelection.customer
      : {};

  return {
    methodId: methodId ?? "",
    customer: {
      firstName: String(
        (customer as Partial<ShippingCustomerDetails>).firstName ?? "",
      ),
      lastName: String(
        (customer as Partial<ShippingCustomerDetails>).lastName ?? "",
      ),
      street: String((customer as Partial<ShippingCustomerDetails>).street ?? ""),
      postalCode: String(
        (customer as Partial<ShippingCustomerDetails>).postalCode ?? "",
      ),
      city: String((customer as Partial<ShippingCustomerDetails>).city ?? ""),
      phone: String((customer as Partial<ShippingCustomerDetails>).phone ?? ""),
      email: String((customer as Partial<ShippingCustomerDetails>).email ?? ""),
    },
  };
}

// Signatures volontairement exprimees en Pick<Product, ...> : le panier et le
// paiement travaillent sur la fiche PUBLIQUE (src/lib/public-product.ts), qui ne
// porte plus le dossier de sourcing, tandis que la route serveur /api/checkout
// travaille sur la fiche complete. Seul livraisonDisponible est lu.
export function getAllowedShippingMethodIds(
  product: Pick<Product, "livraisonDisponible">,
): ShippingMethodId[] {
  switch (product.livraisonDisponible ?? "toutes") {
    case "remise uniquement":
      return ["pickup"];
    case "mondial relay uniquement":
      return ["mondial-relay"];
    case "colissimo uniquement":
      return ["colissimo"];
    case "sur devis":
      return [];
    case "toutes":
    default:
      return ["pickup", "mondial-relay", "colissimo"];
  }
}

export function getAvailableShippingMethods(
  products: ReadonlyArray<Pick<Product, "livraisonDisponible">>,
) {
  if (products.length === 0) {
    return [];
  }

  const allowedIds = products.reduce<ShippingMethodId[] | null>(
    (sharedIds, product) => {
      const productIds = getAllowedShippingMethodIds(product);

      if (sharedIds === null) {
        return productIds;
      }

      return sharedIds.filter((methodId) => productIds.includes(methodId));
    },
    null,
  );

  return shippingMethods.filter((method) => allowedIds?.includes(method.id));
}

export function getShippingPrice(methodId: ShippingMethodId | "") {
  return getShippingMethodById(methodId)?.price ?? 0;
}

function hasValue(value: string) {
  return value.trim().length > 0;
}

function hasEmailShape(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

// Le formulaire impose la France. Contrôler aussi les pays explicitement
// fournis à l'API avant que le nettoyage ne retire les champs supplémentaires.
// Les codes postaux corses commencent par 20, et non par 2A ou 2B.
// Ce filtre de zone ne vérifie pas l'existence de la rue ou de la commune.
export function shippingZoneError(input: unknown) {
  const { customer, country, countryCode } = (input ?? {}) as {
    customer?: { postalCode?: unknown; country?: unknown; countryCode?: unknown };
    country?: unknown;
    countryCode?: unknown;
  };
  const postalCode = customer?.postalCode;
  if (typeof postalCode !== "string" || !/^\d{5}$/.test(postalCode.trim())) {
    return "Indiquez un code postal français à cinq chiffres.";
  }
  const prefix = Number(postalCode.trim().slice(0, 2));
  const countries = [country, countryCode, customer?.country, customer?.countryCode];
  if (prefix < 1 || prefix > 95 || countries.some((value) =>
    value !== undefined && (typeof value !== "string" ||
      !/^(?:fr|fra|france(?: m[ée]tropolitaine)?)$/i.test(value.trim()))
  )) {
    return "La livraison est limitée à la France métropolitaine, Corse comprise.";
  }
  return null;
}

export function validateShippingSelection(
  input: unknown,
  products: ReadonlyArray<Pick<Product, "livraisonDisponible">>,
): ShippingValidationResult {
  const selection = sanitizeShippingSelection(input);
  const availableMethods = getAvailableShippingMethods(products);
  const method = getShippingMethodById(selection.methodId);

  if (availableMethods.length === 0) {
    return {
      ok: false,
      selection,
      error:
        "Ce panier contient un produit volumineux ou sur devis. Contactez Maxi Trouvaille avant paiement.",
    };
  }

  if (!method || !availableMethods.some((item) => item.id === method.id)) {
    return {
      ok: false,
      selection,
      error: "Choisissez un mode de livraison disponible avant paiement.",
    };
  }

  const requiredFields: Array<keyof ShippingCustomerDetails> =
    method.id === "colissimo"
      ? ["firstName", "lastName", "street", "postalCode", "city", "phone", "email"]
      : method.id === "mondial-relay"
        ? ["firstName", "lastName", "postalCode", "city", "phone", "email"]
        : [];

  const hasMissingField = requiredFields.some(
    (field) => !hasValue(selection.customer[field]),
  );

  if (hasMissingField) {
    return {
      ok: false,
      selection,
      error: "Complétez les informations de livraison avant paiement.",
    };
  }

  if (requiredFields.includes("postalCode")) {
    const error = shippingZoneError(input);
    if (error) return { ok: false, selection, error };
  }

  if (requiredFields.includes("email") && !hasEmailShape(selection.customer.email)) {
    return {
      ok: false,
      selection,
      error: "Indiquez une adresse email valide pour la livraison.",
    };
  }

  return {
    ok: true,
    selection,
    method,
  };
}
