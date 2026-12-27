import { recordEmailFailureIfReal } from "@/lib/email-incidents";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";
import { getEmailSettings, sendEmail } from "@/lib/mailer";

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

export async function notifyProductRequest(messageId: string) {
  if (productAlertStatus() !== "configurees") return;
  const to = IDENTITE_LEGALE.email;
  const url = "https://maxitrouvaille.fr/admin/messages";
  // Aucun champ du formulaire, lien client ou identifiant d’accès dans l’avis.
  const notice = "Une demande produit a été enregistrée sur Maxi Trouvaille.";
  const result = await sendEmail({
    to,
    replyTo: to,
    idempotencyKey: `demande-produit/${messageId}`,
    subject: "Maxi Trouvaille – Nouvelle demande produit",
    html: `<p>${notice}</p><p><a href="${url}">Consulter les demandes dans l’administration</a></p>`,
    text: `${notice}\n\nConsulter les demandes dans l’administration\n${url}`,
  });
  if (!result.sent) {
    await recordEmailFailureIfReal({
      kind: "demande-produit",
      reason: result.reason,
      recipient: to,
    });
  }
}
