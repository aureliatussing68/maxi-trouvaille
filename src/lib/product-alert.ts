import { recordEmailFailureIfReal } from "@/lib/email-incidents";
import { escapeHtml } from "@/lib/email-templates";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";
import { getEmailSettings, sendEmail } from "@/lib/mailer";
import type { ProductMessage } from "@/lib/product-messages";

// Seule la boîte du service client reçoit cet avis. Le destinataire des
// commandes payées reste une configuration séparée, sans valeur par défaut.
export function productAlertStatus() {
  const mail = getEmailSettings();
  const production = process.env.NODE_ENV === "production" &&
    (process.env.VERCEL_ENV === "production" ||
      (!process.env.VERCEL && !process.env.VERCEL_ENV &&
        /^https:\/\/(www\.)?maxitrouvaille\.fr\/?$/i.test(process.env.NEXT_PUBLIC_SITE_URL ?? "")));
  if (!production) return "hors-production";
  if (mail.disabledBySwitch) return "suspendues";
  if (!mail.enabled) return "cle-absente";
  if (!mail.hasCustomFrom) return "expediteur-absent";
  return "configurees";
}

type Inquiry = Pick<ProductMessage, "id" | "productName" | "message" | "customerEmail">;

export async function notifyProductRequest(saved: Inquiry) {
  if (productAlertStatus() !== "configurees") return false;
  const to = IDENTITE_LEGALE.email;
  // Référence générée côté serveur. Un objet par demande, sans donnée client.
  const ref = saved.id.slice(4, 12).toUpperCase();
  const product = saved.productName;
  const email = saved.customerEmail;
  const body = escapeHtml(saved.message).replace(/\r\n?|\n/g, "<br>");
  const instructions = "Pour écrire au client, utilisez Répondre et vérifiez l’adresse indiquée.";
  const result = await sendEmail({
    to,
    // Adresse unique validée avant stockage. Aucun envoi automatique au client.
    replyTo: email,
    idempotencyKey: `demande-produit/${saved.id}`,
    subject: `Maxi Trouvaille – Demande produit ${ref}`,
    html: `<h2>${escapeHtml(product)}</h2>
      <p>Adresse de réponse indiquée par le client<br><strong>${escapeHtml(email)}</strong></p>
      <p>Message du client</p>
      <blockquote style="margin:0;padding:12px;border-left:3px solid #0f766e;background:#f3f6f6;overflow-wrap:anywhere">${body}</blockquote>
      <p>${instructions}</p>`,
    text: [product, "Adresse de réponse indiquée par le client", email, "Message du client",
      saved.message.split(/\r\n?|\n/).map(line => "> " + line).join("\n"), instructions].join("\n\n"),
  });
  if (!result.sent) {
    await recordEmailFailureIfReal({
      kind: "demande-produit",
      reason: result.reason,
      recipient: to,
    });
  }
  return result.sent;
}
