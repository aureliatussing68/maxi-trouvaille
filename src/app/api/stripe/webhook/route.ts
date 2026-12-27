import { NextResponse } from "next/server";
import Stripe from "stripe";
import { tenterCommandeFournisseurCj } from "@/lib/cj-client";
import {
  claimOrderEffect,
  finishOrderEffect,
  markDropshippingOrderPaid,
  releaseExpiredOrder,
  updateDropshippingOrder,
} from "@/lib/dropshipping-server";
import type { DropshippingOrder } from "@/lib/dropshipping-shared";
import {
  sendCheckoutConfirmationEmail,
  sendNewOrderAlertEmail,
} from "@/lib/order-emails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const stripeApiVersion = "2026-04-22.dahlia";

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secretKey || !webhookSecret || webhookSecret.includes("remplacez_moi")) {
    return NextResponse.json(
      { error: "Webhook Stripe non configure." },
      { status: 400 },
    );
  }

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Signature Stripe absente." },
      { status: 400 },
    );
  }

  const stripe = new Stripe(secretKey, { apiVersion: stripeApiVersion });
  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json(
      { error: "Signature Stripe invalide." },
      { status: 400 },
    );
  }

  const ack = () => NextResponse.json({ received: true });
  if (event.type !== "checkout.session.completed" &&
      event.type !== "checkout.session.async_payment_succeeded" &&
      event.type !== "checkout.session.expired") return ack();

  const session = event.data.object;
  const live = secretKey.startsWith("sk_live_");
  const mode = live ? "live" : "test";
  if (session.metadata?.project !== "maxi-trouvaille" ||
      session.metadata.hasDropshippingItems !== "true" || session.mode !== "payment") return ack();
  if ((!live && !secretKey.startsWith("sk_test_")) ||
      (live && process.env.VERCEL_ENV === "preview") ||
      (!live && process.env.VERCEL_ENV === "production") ||
      event.livemode !== live || session.livemode !== live ||
      session.metadata.checkoutMode !== mode || !session.id?.startsWith(`cs_${mode}_`)) {
    return NextResponse.json({ error: "Environnement incohérent." }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.expired") {
      if (session.status === "expired" && session.payment_status === "unpaid") {
        await releaseExpiredOrder(session.id);
      }
      return ack();
    }
    if (session.status !== "complete" || session.payment_status !== "paid") return ack();
    if (session.currency !== "eur" || !session.amount_total) throw new Error("invalid_total");

    const order = await markDropshippingOrderPaid(session.id, session.amount_total, live);
    if (!live) return ack();

    // Independent durable claims, including for different Stripe event IDs.
    // Unknown outcomes are for human review, never a blind second purchase.
    async function run(kind: "customer" | "merchant" | "supplier", send: () => Promise<boolean>) {
      if (!(await claimOrderEffect(session.id, kind))) return;
      let done = false;
      try {
        done = await send();
      } catch {
        // Keep private data and provider responses out of the logs.
      }
      await finishOrderEffect(session.id, kind, done);
      if (!done) console.error("[stripe] Action à vérifier", order.orderNumber, kind);
    }

    await Promise.all([
      run("customer", async () => {
        const result = await sendCheckoutConfirmationEmail({ session, order, stripe });
        return result.sent || result.reason === "deja_envoye";
      }),
      run("merchant", async () => (await sendNewOrderAlertEmail({ session, order, stripe })).sent),
      run("supplier", () => submitSupplierOrder(order)),
    ]);
    return ack();
  } catch {
    // Stripe may retry a database failure. There are no fallback email sends.
    console.error("[stripe] Rapprochement nécessaire", event.id);
    return NextResponse.json({ error: "Traitement à reprendre." }, { status: 503 });
  }
}

async function submitSupplierOrder(order: DropshippingOrder) {
  if (order.supplierOrderReference || order.status !== "a-traiter") return false;
  const result = await tenterCommandeFournisseurCj(order);
  if (result.tente && result.reussi) {
    await updateDropshippingOrder(order.id, {
      status: "commande-fournisseur",
      supplierChannel: "cj",
      supplierOrderReference: result.cjOrderId,
      internalNote: result.paye ? "Commande CJ payée." : "Commande CJ créée. Paiement à vérifier.",
    });
    return true;
  }
  await updateDropshippingOrder(order.id, {
    status: "probleme-fournisseur",
    internalNote: result.tente
      ? "Résultat CJ incertain. Vérifier chez CJ avant toute nouvelle commande."
      : "Transmission CJ impossible. Vérifier la référence et le fournisseur.",
  });
  return false;
}
