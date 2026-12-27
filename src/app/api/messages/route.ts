import { after, NextResponse } from "next/server";
import { getCatalogProductById, isServerPublicProduct } from "@/lib/catalog-server";
import { quoteProduct, seasonalQuote } from "@/lib/seasonal-quotes";
import { shippingZoneError } from "@/lib/shipping";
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

  const isQuote = productId.startsWith("devis-");
  const item = isQuote ? seasonalQuote(productId.slice("devis-".length)) : undefined;
  if (isQuote && !item) {
    return NextResponse.json({ error: "Cette sélection n’est plus disponible." }, { status: 404 });
  }

  const postalCode = getText(payload.postalCode);
  if (item || payload.postalCode !== undefined) {
    const problem = shippingZoneError({ customer: { postalCode },
      country: payload.country, countryCode: payload.countryCode });
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
  const fullMessage = postalCode ? `Code postal de livraison — ${postalCode}\n\n${message}` : message;
  if (fullMessage.length > 2000) {
    return NextResponse.json({ error: "Veuillez raccourcir votre message à 1 950 caractères." }, { status: 400 });
  }

  let saved: ProductMessage | null;
  try {
    // Mêmes contrôles pour tous les visiteurs. Le serveur fixe le nom, le prix et le lien.
    // Les devis n’entrent jamais dans le catalogue et ne créent pas de commande.
    let details;
    if (item) {
      details = {
        productName: quoteProduct(item).name,
        productPrice: 0, // Le registre exige un entier. L’interface indique « Prix à confirmer ».
        productUrl: `/demande-prix/${item.slug}`,
      };
    } else {
      const product = await getCatalogProductById(productId);
      if (!product || !(await isServerPublicProduct(product))) {
        return NextResponse.json(
          { error: "Produit introuvable. Actualisez la fiche avant de réessayer." },
          { status: 404 },
        );
      }
      details = {
        productName: getDisplayProductName(product),
        productPrice: product.price,
        productUrl: `/produit/${product.slug}`,
      };
    }
    saved = await createProductMessage({
      customerName,
      customerEmail,
      message: fullMessage,
      productId,
      ...details,
    });
  } catch {
    console.error("[messages] Enregistrement non confirmé.");
    return NextResponse.json(
      { error: "Impossible de confirmer l’enregistrement de votre demande. Veuillez réessayer dans quelques instants." },
      { status: 503 },
    );
  }

  // Un doublon a déjà été enregistré. Ne jamais le renvoyer.
  if (saved && !postalCode && isSupportAiEnabled()) {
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
