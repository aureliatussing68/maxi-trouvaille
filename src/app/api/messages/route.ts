import { after, NextResponse } from "next/server";
import { getCatalogProductById, isServerPublicProduct } from "@/lib/catalog-server";
import { notifyProductRequest } from "@/lib/product-alert";
import { getDisplayProductName } from "@/lib/product-display";
import {
  createProductMessage,
  type ProductMessage,
  updateProductMessageSupport,
} from "@/lib/product-messages";
import { isSupportAiEnabled, triageProductMessage } from "@/lib/support-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isEmail(value: string) {
  // L'admin utilise cette adresse dans un lien mailto. Pas de paramètres,
  // de caractères de contrôle ou de destinataires supplémentaires.
  return /^[\p{L}\p{N}._+'-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}$/u.test(value);
}

async function prepareDraft(saved: ProductMessage) {
  const triage = await triageProductMessage({
    customerName: saved.customerName,
    message: saved.message,
    productName: saved.productName,
  });
  if (!triage) return;

  // Un brouillon tardif ne doit jamais écraser une intervention humaine.
  await updateProductMessageSupport(saved.id, {
    supportCategory: triage.category,
    supportStatus: triage.escalated ? "escalade" : "brouillon",
    supportDraft: triage.draft,
    supportDraftSource: triage.source,
    supportDraftModel: triage.model,
    supportReason: triage.reason,
    supportDraftAt: new Date().toISOString(),
  }, true);
}

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }

  const customerName = getText(payload.customerName);
  const customerEmail = getText(payload.customerEmail);
  const message = getText(payload.message);
  const productId = getText(payload.productId);

  if (!customerName || !message || !productId || [customerName, message, productId].some((value) => value.includes("\0"))) {
    return NextResponse.json(
      { error: "Veuillez renseigner votre nom, votre message et le produit." },
      { status: 400 },
    );
  }
  if (customerName.length > 120 || message.length > 2000 || productId.length > 120) {
    return NextResponse.json(
      { error: "Le nom est limité à 120 caractères et le message à 2 000 caractères." },
      { status: 400 },
    );
  }
  if (customerEmail.length > 180 || !isEmail(customerEmail)) {
    return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
  }

  let saved: ProductMessage | null;
  try {
    // Le navigateur fournit uniquement la référence. Prix, nom et lien sont
    // repris du catalogue, même pour les articles dont la vente est suspendue.
    const product = await getCatalogProductById(productId);
    if (!product || !(await isServerPublicProduct(product))) {
      return NextResponse.json(
        { error: "Produit introuvable. Actualisez la fiche avant de réessayer." },
        { status: 404 },
      );
    }
    saved = await createProductMessage({
      customerName,
      customerEmail,
      message,
      productId,
      productName: getDisplayProductName(product),
      productPrice: product.price,
      productUrl: `/produit/${product.slug}`,
    });
  } catch {
    console.error("[messages] Enregistrement non confirmé.");
    return NextResponse.json(
      { error: "Impossible de confirmer l’enregistrement de votre demande. Veuillez réessayer dans quelques instants." },
      { status: 503 },
    );
  }

  // Un doublon a déjà été enregistré. Ne jamais le renvoyer.
  if (saved && isSupportAiEnabled()) {
    try {
      after(async () => {
        await prepareDraft(saved).catch(() => console.warn("[messages] Classement indisponible."));
      });
    } catch {
      console.warn("[messages] Traitement complémentaire indisponible.");
    }
  }

  // L'enregistrement est acquis. En cas d'échec, garder le texte à l'écran
  // et proposer le contact direct sans demander une seconde soumission.
  if (saved && !(await notifyProductRequest(saved).catch(() => false))) {
    return NextResponse.json({
      ok: true,
      directContact: true,
      autoReply: "Votre demande est enregistrée, mais sa transmission par e-mail n’est pas confirmée. Vous pouvez nous écrire directement à l’adresse ci-dessous. Aucun paiement n’a été effectué.",
    });
  }

  // Accusé à l'écran uniquement. Aucune réponse automatique adressée au client.
  return NextResponse.json({
    ok: true,
    autoReply: "Votre demande a bien été enregistrée. Elle ne réserve aucun article et ne déclenche aucun paiement.",
  });
}
