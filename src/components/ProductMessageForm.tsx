"use client";

import { FormEvent, useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";

type ProductMessageFormProps = {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number;
    availabilityOnRequest?: boolean;
  };
};

export function ProductMessageForm({ product }: ProductMessageFormProps) {
  const onRequest = product.availabilityOnRequest === true;
  const defaultMessage = onRequest
    ? "Bonjour, pouvez-vous me confirmer la disponibilité de cet article et son délai de livraison estimé ? Merci."
    : "Bonjour, ce produit est-il toujours disponible ?";
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [message, setMessage] = useState(defaultMessage);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "direct">(
    "idle",
  );
  const [feedback, setFeedback] = useState("");

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || status === "direct") return;
    setStatus("sending");
    setFeedback("");

    try {
      const productUrl =
        typeof window === "undefined"
          ? `/produit/${product.slug}`
          : `${window.location.origin}/produit/${product.slug}`;
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          message,
          productId: product.id,
          productName: product.name,
          productPrice: product.price,
          productUrl,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        autoReply?: string;
        directContact?: boolean;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Impossible d’envoyer le message. Veuillez réessayer.");
      }

      setStatus(data.directContact ? "direct" : "sent");
      setFeedback(
        typeof data.autoReply === "string" && data.autoReply.trim()
          ? data.autoReply.trim()
          : onRequest
            ? "Demande reçue. Aucune commande ni aucun paiement n’ont été effectués."
            : "Votre message a bien été enregistré.",
      );
      if (data.directContact) return;
      setCustomerName("");
      setCustomerEmail("");
      setMessage(defaultMessage);
    } catch (error) {
      setStatus("error");
      setFeedback(
        error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message
          : "Envoi impossible. Vérifiez votre connexion et réessayez.",
      );
    }
  }

  return (
    <section
      id="message-produit"
      tabIndex={-1}
      aria-labelledby="titre-message-produit"
      className="container-page scroll-mt-20 pb-12"
    >
      <div className="rounded-lg border border-line bg-paper p-4 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <MessageCircle className="mt-1 shrink-0 text-teal" size={24} aria-hidden="true" />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-xs font-bold uppercase tracking-wide text-teal">Service client</p>
            <h2 id="titre-message-produit" className="mt-1 text-xl font-black sm:text-2xl">
              {onRequest ? "Demande de disponibilité" : "Envoyer un message"}
            </h2>
            <p className="mt-2 text-sm font-bold text-muted">
              {product.name} · {formatPrice(product.price)}{onRequest ? " (prix indicatif hors port)" : ""}
            </p>
            {onRequest ? (
              <p className="mt-2 text-sm leading-5 text-muted">
                Nous vous répondrons par e-mail. Cette demande est sans engagement,
                sans réservation et sans paiement.
              </p>
            ) : null}
          </div>
        </div>

        <form onSubmit={submitMessage} className="mt-5 grid gap-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-bold">
              Nom
              <input
                value={customerName}
                autoComplete="name"
                maxLength={120}
                onChange={(event) => setCustomerName(event.target.value)}
                required
                className="focus-ring min-h-12 min-w-0 rounded-md border border-line px-3 text-base"
                placeholder="Votre nom"
              />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Adresse e-mail
              <input
                value={customerEmail}
                autoComplete="email"
                maxLength={180}
                onChange={(event) => setCustomerEmail(event.target.value)}
                required
                type="email"
                className="focus-ring min-h-12 min-w-0 rounded-md border border-line px-3 text-base"
                placeholder="vous@exemple.fr"
              />
            </label>
          </div>

          <label className="grid gap-2 text-sm font-bold">
            Message
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              required
              maxLength={2000}
              rows={4}
              className="focus-ring min-w-0 rounded-md border border-line px-3 py-3 text-base font-normal"
            />
          </label>

          <p className="text-sm leading-5 text-muted">
            Pour vous répondre, Maxi Trouvaille enregistre votre demande et transmet
            le produit, votre message et votre adresse e-mail à sa boîte de service
            client via Resend et OVHcloud. Ne joignez aucune information bancaire.{" "}
            <a className="focus-ring font-bold text-teal underline" href="/politique-confidentialite">
              Confidentialité et droits
            </a>
          </p>

          {feedback ? (
            <div
              role={status === "error" || status === "direct" ? "alert" : "status"}
              className={`whitespace-pre-line rounded-md p-3 text-sm font-bold ${
                status === "error" || status === "direct"
                  ? "bg-[#fff1f2] text-rose"
                  : "bg-[#eef8f6] text-teal"
              }`}
            >
              {feedback}
            </div>
          ) : null}

          {status !== "direct" && <button
            type="submit"
            disabled={status === "sending"}
            className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-foreground px-5 py-3 text-sm font-bold text-white hover:bg-[#2b2b2b] disabled:cursor-not-allowed disabled:opacity-65 sm:w-fit"
          >
            {status === "sending" ? (
              <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            ) : (
              <Send size={18} aria-hidden="true" />
            )}
            {status === "sending"
              ? "Envoi en cours…"
              : onRequest
                ? "Envoyer ma demande"
                : "Envoyer le message"}
          </button>}
        </form>
        <p className="mt-4 text-sm text-muted">
          {status === "direct" ? "Adresse du service client" : "Vous préférez écrire directement au service client ?"}{" "}
          <a
            href={`mailto:${IDENTITE_LEGALE.email}?subject=${encodeURIComponent("Demande produit – " + product.name)}`}
            className="focus-ring break-words font-bold text-teal underline underline-offset-2"
          >
            {IDENTITE_LEGALE.email}
          </a>
        </p>
      </div>
    </section>
  );
}
