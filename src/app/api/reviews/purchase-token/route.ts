import { type NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { findPaidOrderBySession } from "@/lib/dropshipping-server";
import type { DropshippingOrder } from "@/lib/dropshipping-shared";
import { createReviewPurchaseToken } from "@/lib/product-reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const stripeApiVersion = "2026-04-22.dahlia";
const checkoutCookie = "mt_checkout_session";

type Payload = {
  sessionId?: unknown;
  action?: unknown;
  items?: unknown;
};

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function unavailable(status: number) {
  return json({ error: "Impossible de vérifier cette commande." }, status);
}

function matchesCart(items: unknown, order: DropshippingOrder) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length !== order.lines.length
  ) {
    return false;
  }

  const remaining = new Map(
    order.lines.map((line) => [line.productId, line.quantity]),
  );
  return items.every(
    (item) =>
      typeof item?.productId === "string" &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 &&
      remaining.get(item.productId) === item.quantity &&
      remaining.delete(item.productId),
  );
}

export async function POST(request: NextRequest) {
  let payload: Payload;
  try {
    payload = await request.json();
  } catch {
    return unavailable(400);
  }

  // Les anciens liens d’avis utilisaient ce POST sans champ « action ».
  const { sessionId, action = "review", items } = payload ?? {};
  if (
    typeof sessionId !== "string" ||
    !/^cs_(live|test)_[a-zA-Z0-9_]{1,240}$/.test(sessionId) ||
    (action !== "status" && action !== "review")
  ) {
    return unavailable(400);
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !/^sk_(live|test)_/.test(secretKey)) return unavailable(503);
  const live = secretKey.startsWith("sk_live_");
  const mode = live ? "live" : "test";
  if (!sessionId.startsWith(`cs_${mode}_`)) return unavailable(403);

  try {
    const stripe = new Stripe(secretKey, {
      apiVersion: stripeApiVersion,
      timeout: 8000,
      maxNetworkRetries: 0,
    });
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (
      session.id !== sessionId ||
      session.mode !== "payment" ||
      session.livemode !== live ||
      session.metadata?.project !== "maxi-trouvaille" ||
      session.metadata.checkoutMode !== mode ||
      session.currency !== "eur" ||
      session.status === "expired"
    ) {
      return unavailable(403);
    }

    // Le retour Stripe peut arriver avant le webhook. Ne jamais traiter la
    // commande ici, ni déduire un achat d’une simple redirection.
    const pending = () =>
      action === "status" ? json({ status: "pending" }, 202) : unavailable(403);
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return pending();
    }

    const order = await findPaidOrderBySession(sessionId);
    if (!order) return pending();
    const total = order.soldTotalCents + order.shippingPriceCents;
    if (
      order.stripeSessionId !== sessionId ||
      order.paymentStatus !== "paid" ||
      !Number.isSafeInteger(order.soldTotalCents) ||
      order.soldTotalCents <= 0 ||
      !Number.isSafeInteger(order.shippingPriceCents) ||
      order.shippingPriceCents < 0 ||
      !Number.isSafeInteger(total) ||
      session.amount_total !== total
    ) {
      return unavailable(403);
    }

    if (!live) {
      return action === "status" ? json({ status: "test" }) : unavailable(403);
    }

    if (action === "status") {
      const clearCart =
        request.cookies.get(checkoutCookie)?.value === sessionId &&
        matchesCart(items, order);
      const response = json({ status: "confirmed", clearCart });
      // Un ancien lien ne doit pas vider un futur panier identique.
      if (clearCart) response.cookies.delete(checkoutCookie);
      return response;
    }

    // Seulement sur demande explicite. Les produits proviennent de la
    // commande enregistrée et jamais d’une liste envoyée par le navigateur.
    const token = await createReviewPurchaseToken({
      checkoutSessionId: sessionId,
      productIds: order.lines.map((line) => line.productId),
      customerEmail: order.customer.email,
    });
    if (!token || !(Date.parse(token.expiresAt) > Date.now())) {
      return json({ error: "Lien d’avis indisponible." }, 409);
    }

    const path = `/avis/laisser?token=${encodeURIComponent(token.token)}`;
    const base = (
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
    ).replace(/\/$/, "");
    return json({ reviewUrl: payload.action === undefined ? base + path : path });
  } catch {
    return unavailable(503);
  }
}
