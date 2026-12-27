import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SupportReplyCard } from "@/components/SupportReplyCard";
import { isAdminModeEnabled } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";
import { productAlertStatus } from "@/lib/product-alert";
import { readProductMessages } from "@/lib/product-messages";
import { isSupportAiEnabled } from "@/lib/support-ai";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Messages produits",
};

function lockedAdminState() {
  return (
    <PageHeader
      eyebrow="Admin"
      title="Messages indisponibles"
      description="Activez ADMIN_MODE=true dans l'environnement local pour ouvrir cette boite de reception."
    />
  );
}

export default async function AdminMessagesPage() {
  if (!(await isAdminModeEnabled())) {
    return lockedAdminState();
  }

  const messages = await readProductMessages().catch(() => null);
  if (!messages) {
    return (
      <PageHeader
        eyebrow="Admin"
        title="Messages indisponibles"
        description="Impossible de charger les demandes. Vérifiez la connexion à la base de données puis actualisez cette page."
      />
    );
  }
  const assistantOn = isSupportAiEnabled();
  const alertStatus = productAlertStatus();
  const alertSummary = {
    "hors-production": "Les alertes sont désactivées en dehors de la boutique en production.",
    "suspendues": "Les envois sont suspendus par MAXI_EMAILS_ENABLED.",
    "cle-absente": "Les alertes nécessitent une clé RESEND_API_KEY sur le serveur.",
    "expediteur-absent": "Configurez EMAIL_FROM avec un expéditeur vérifié dans Resend.",
    "configurees": `Les alertes de disponibilité sont configurées pour ${IDENTITE_LEGALE.email}. Vérifiez la réception après chaque changement de messagerie.`,
  }[alertStatus];

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Messages produits"
        description="Les demandes des fiches produits restent consultables ici, même si l’alerte par e-mail échoue."
      />
      <section className="container-page pt-6">
        <div className="rounded-lg border border-line bg-paper p-4 text-sm font-bold leading-6">
          <p className={alertStatus === "configurees" ? "mb-2 text-teal" : "mb-2 text-rose"}>
            {alertSummary}
          </p>
          {assistantOn ? (
            <>
              L’assistant prépare des <span className="text-teal">brouillons</span>.
              Vous validez chaque réponse avant son envoi.
            </>
          ) : (
            <>
              Assistant service client :{" "}
              <span className="text-muted">éteint</span>. Pour l&apos;allumer,
              ajoute MAXI_SUPPORT_AI_ENABLED=true dans les variables
              d&apos;environnement.
            </>
          )}
        </div>
      </section>
      <section className="container-page py-8">
        {messages.length > 0 ? (
          <div className="grid gap-4">
            {messages.map((message) => (
              <article
                key={message.id}
                className="rounded-lg border border-line bg-paper p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                  <div>
                    <p className="text-sm font-black uppercase text-teal">
                      {message.customerName}
                    </p>
                    <a
                      href={`mailto:${message.customerEmail}`}
                      className="mt-1 block text-sm font-bold text-muted hover:text-teal"
                    >
                      {message.customerEmail}
                    </a>
                  </div>
                  <div className="text-sm font-bold text-muted">
                    {new Date(message.createdAt).toLocaleString("fr-FR")}
                  </div>
                </div>

                <div className="mt-4 rounded-md bg-[#f6f1e8] p-4">
                  <div className="font-black">{message.productName}</div>
                  <div className="mt-1 text-sm font-bold text-muted">
                    {message.productId.startsWith("devis-") ? "Prix à confirmer" : formatPrice(message.productPrice)} · ID {message.productId}
                  </div>
                  {message.productUrl ? (
                    <Link
                      href={message.productUrl}
                      className="mt-2 inline-flex text-sm font-black text-teal hover:text-foreground"
                    >
                      Voir le produit
                    </Link>
                  ) : null}
                </div>

                <p className="mt-4 whitespace-pre-line text-sm leading-6 text-muted">
                  {message.message}
                </p>

                <SupportReplyCard
                  messageId={message.id}
                  customerEmail={message.customerEmail}
                  productName={message.productName}
                  supportCategory={message.supportCategory}
                  supportStatus={message.supportStatus}
                  supportDraft={message.supportDraft}
                  supportDraftSource={message.supportDraftSource}
                  supportDraftModel={message.supportDraftModel}
                  supportReason={message.supportReason}
                  supportSentAt={message.supportSentAt}
                />
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-paper p-8 text-center shadow-sm">
            <MessageCircle className="mx-auto mb-4 text-teal" size={40} aria-hidden="true" />
            <h2 className="text-2xl font-black">Aucun message pour le moment</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
              Les demandes clients envoyées depuis les fiches produits
              apparaîtront ici.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
