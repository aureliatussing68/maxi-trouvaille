import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getAllProducts, isServerPublicProduct } from "@/lib/catalog-server";
import {
  isDropshippingProduct,
  isProductPurchasable,
  type Product,
} from "@/lib/catalog";
import { approvedUnits, checkoutReady, isQuarantined } from "@/lib/sale-policy";
import { getDisplayProductName, getPublicDescription } from "@/lib/product-display";
import { shippingZoneError, validateShippingSelection, type ShippingCustomerDetails } from "@/lib/shipping";
import { recordDropshippingCheckoutDraft } from "@/lib/dropshipping-server";

export const runtime = "nodejs";

const stripeApiVersion = "2026-04-22.dahlia";
const maxItems = 50;
const unavailable = "Le paiement est temporairement indisponible. Veuillez réessayer plus tard.";
const stockUnavailable = "Un article ou la quantité demandée n’est plus disponible. Vérifiez votre panier.";
const responseHeaders = { "Cache-Control": "private, no-store" };

type CartLine = { productId: string; quantity: number };
type CheckoutSessionCreateParams = NonNullable<Parameters<Stripe["checkout"]["sessions"]["create"]>[0]>;

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: responseHeaders });
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function parseItems(input: unknown): CartLine[] | null {
  if (!Array.isArray(input) || !input.length || input.length > maxItems) return null;

  const lines: CartLine[] = [];
  const seen = new Set<string>();
  let total = 0;
  for (const item of input) {
    if (!isRecord(item)) return null;
    const { productId, quantity } = item;
    if (
      typeof productId !== "string" || !productId.trim() || productId.length > 120 ||
      productId.trim() !== productId || seen.has(productId) ||
      typeof quantity !== "number" || !Number.isSafeInteger(quantity) ||
      quantity < 1 || quantity > maxItems
    ) return null;

    total += quantity;
    if (total > maxItems) return null;
    seen.add(productId);
    lines.push({ productId, quantity });
  }
  return lines;
}

// Contrôler les types avant le nettoyage partagé, qui convertit les champs en texte.
function parseShipping(input: unknown) {
  if (!isRecord(input) || !isRecord(input.customer)) return null;
  const { customer, methodId } = input;
  if (methodId !== "colissimo") return null;
  const limits: Record<keyof ShippingCustomerDetails, number> = {
    firstName: 100, lastName: 100, street: 250, postalCode: 5,
    city: 120, phone: 32, email: 254,
  };
  const clean = {} as ShippingCustomerDetails;
  for (const key of Object.keys(limits) as Array<keyof ShippingCustomerDetails>) {
    const value = customer[key];
    if (
      typeof value !== "string" || value.trim().length > limits[key] ||
      /\p{Cc}/u.test(value)
    ) return null;
    clean[key] = value.trim();
  }

  if (
    !/^\+?[\d ().-]+$/.test(clean.phone) ||
    !/^\d{8,15}$/.test(clean.phone.replace(/\D/g, "")) ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(clean.email)
  ) return null;
  return { methodId, customer: clean };
}

function getSiteOrigin(requireHttps: boolean) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return requireHttps ? null : "http://localhost:3000";
  try {
    const url = new URL(configured);
    if (
      url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && (requireHttps || url.protocol !== "http:")) ||
      (requireHttps && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    ) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function validCheckoutUrl(value: string) {
  try {
    const url = new URL(value);
    return url.origin === "https://checkout.stripe.com" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return fail("Panier invalide.");
  }
  if (!isRecord(payload) || payload.conditionsAcceptees !== true) {
    return fail("Acceptez les conditions générales de vente avant de payer.");
  }
  const cartLines = parseItems(payload.items);
  if (!cartLines) return fail("Vérifiez votre panier. Une commande doit contenir de 1 à 50 articles.");
  const shipping = parseShipping(payload.shipping);
  if (!shipping) return fail("Vérifiez vos coordonnées et votre mode de livraison.");
  const zoneError = shippingZoneError(payload.shipping);
  if (zoneError) return fail(zoneError);

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !checkoutReady()) return fail(unavailable, 503);
  const live = secretKey.startsWith("sk_live_");
  const stripeMode = live ? "live" : "test";
  const production = process.env.VERCEL_ENV === "production" ||
    (!process.env.VERCEL_ENV && process.env.NODE_ENV === "production");
  const siteUrl = getSiteOrigin(live || production);
  if (!siteUrl || (production && !live)) return fail(unavailable, 503);

  let stripe: Stripe | undefined;
  let session: Stripe.Checkout.Session | undefined;
  try {
    // Une seule lecture du catalogue. Seuls les articles du panier nécessitent
    // un contrôle des fichiers et des plafonds de vente.
    const catalog = new Map((await getAllProducts()).map((product) => [product.id, product]));
    const products: Product[] = [];
    const lineItems: NonNullable<CheckoutSessionCreateParams["line_items"]> = [];
    let subtotal = 0;
    for (const { productId, quantity } of cartLines) {
      const product = catalog.get(productId);
      if (
        !product || product.source !== "internal" || !isDropshippingProduct(product) ||
        isQuarantined(product) || !isProductPurchasable(product) ||
        !Number.isSafeInteger(product.price) || product.price <= 0 ||
        !(await isServerPublicProduct(product))
      ) return fail(stockUnavailable, 409);

      const units = approvedUnits(product);
      if (!Number.isSafeInteger(units) || quantity > units) return fail(stockUnavailable, 409);

      products.push(product);
      subtotal += product.price * quantity;
      const description = getPublicDescription(product.shortDescription);
      lineItems.push({
        quantity,
        price_data: {
          currency: "eur",
          unit_amount: product.price,
          product_data: {
            name: getDisplayProductName(product),
            ...(description ? { description } : {}),
            images: siteUrl.startsWith("https://")
              ? [new URL(product.image, siteUrl).toString()]
              : undefined,
            metadata: {
              productId: product.id,
              source: product.source,
              fulfillment: "dropshipping_partner",
            },
          },
        },
      });
    }

    const shippingValidation = validateShippingSelection(shipping, products);
    if (!shippingValidation.ok) return fail(shippingValidation.error);
    const { method, selection } = shippingValidation;
    const total = subtotal + method.price;
    if (
      !Number.isSafeInteger(method.price) || method.price < 0 ||
      !Number.isSafeInteger(total) || total <= 0
    ) return fail(unavailable, 503);
    if (method.price > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: method.price,
          product_data: {
            name: `Livraison – ${method.label}`,
            metadata: { shippingMethod: method.id },
          },
        },
      });
    }

    stripe = new Stripe(secretKey, { apiVersion: stripeApiVersion, timeout: 10000 });
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      allow_promotion_codes: false,
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      billing_address_collection: "auto",
      customer_email: selection.customer.email,
      success_url: `${siteUrl}/paiement/succes?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/panier`,
      metadata: {
        project: "maxi-trouvaille",
        checkoutVersion: "2",
        checkoutMode: stripeMode,
        hasDropshippingItems: "true",
        shippingMethod: method.id,
        shippingPriceCents: String(method.price),
      },
    });

    if (
      !session.url || !validCheckoutUrl(session.url) ||
      !session.id?.startsWith(`cs_${stripeMode}_`) ||
      session.mode !== "payment" || session.livemode !== live ||
      session.status !== "open" || session.currency !== "eur" ||
      session.amount_total !== total || session.allow_promotion_codes ||
      (session.total_details?.amount_discount ?? 0) !== 0
    ) throw new Error("invalid_checkout");

    // Les coordonnées de livraison restent dans la commande, jamais dans
    // les métadonnées Stripe. Aucun lien de paiement avant réservation.
    const draft = await recordDropshippingCheckoutDraft({
      stripeSessionId: session.id,
      products,
      cartLines,
      shippingValidation,
    });
    if (
      !draft || draft.stripeSessionId !== session.id ||
      draft.soldTotalCents !== subtotal || draft.shippingPriceCents !== method.price
    ) throw new Error("invalid_draft");

    const response = NextResponse.json({ url: session.url }, { headers: responseHeaders });
    response.cookies.set("mt_checkout_session", session.id, {
      httpOnly: true,
      secure: production || live || siteUrl.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: 86400,
    });
    return response;
  } catch (error) {
    if (stripe && session?.id) {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch {
        console.error("[checkout] Expiration de la session non confirmée.");
      }
    }
    if (error instanceof Error && error.message === "stock_unavailable") {
      return fail(stockUnavailable, 409);
    }
    return fail(unavailable, 503);
  }
}
