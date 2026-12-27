"use client";

import { FormEvent, type Ref, useRef, useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { shippingZoneError } from "@/lib/shipping";
import { formatPrice } from "@/lib/format";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";

type ProductMessageFormProps = {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number | null;
    availabilityOnRequest?: boolean;
  };
  guide?: { question: string; measurements: string };
};

function OptionalMeasurements({ text, inputRef }: { text: string; inputRef: Ref<HTMLTextAreaElement> }) {
  const [include, setInclude] = useState(false);
  return (
    <div className="grid min-w-0 gap-1">
      {text ? (
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={include} onChange={event => setInclude(event.target.checked)}
            className="focus-ring size-5 shrink-0 accent-teal" />
          Joindre mes mesures (facultatif)
        </label>
      ) : null}
      {include && (
        <label className="grid min-w-0 gap-2 text-sm font-bold">
          Mesures à relire ou à corriger
          <textarea ref={inputRef} defaultValue={text} maxLength={500}
            rows={Math.min(8, text.split("\n").length * 2)}
            className="focus-ring min-w-0 rounded-md border border-line px-3 py-3 text-base font-normal" />
        </label>
      )}
      <p className="text-sm leading-5 text-muted">
        {include ? "Ces lignes seront ajoutées au message. Si vous modifiez le calcul, cochez à nouveau la case."
          : text ? "Seules les valeurs différentes des exemples vous seront proposées pour relecture."
          : "Les mesures sont facultatives. Modifiez les exemples du calculateur pour pouvoir joindre vos valeurs."}
      </p>
    </div>
  );
}

export function ProductMessageForm({ product, guide }: ProductMessageFormProps) {
  const onRequest = product.availabilityOnRequest === true;
  const quote = product.price === null;
  const defaultMessage = guide
    ? `Bonjour, pouvez-vous confirmer la disponibilité, le prix livré et le délai estimé ? ${guide.question} Merci.`
    : onRequest
      ? "Bonjour, pouvez-vous me confirmer la disponibilité, le prix livraison comprise et le délai estimé ? Merci."
      : "Bonjour, ce produit est-il toujours disponible ?";
  const [postalCode, setPostalCode] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [message, setMessage] = useState(defaultMessage);
  const measurementsRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "direct">(
    "idle",
  );
  const [feedback, setFeedback] = useState("");

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "idle" && status !== "error") return;
    if (quote || postalCode.trim()) {
      const problem = shippingZoneError({ customer: { postalCode } });
      if (problem) {
        setStatus("error");
        setFeedback(problem);
        return;
      }
    }
    const measurements = measurementsRef.current?.value.trim();
    const body = measurements ? `${message.trim()}\n\n${measurements}` : message;
    if (measurements && body.length > 1950) {
      setStatus("error");
      setFeedback("Limitez le message et les mesures à 1 950 caractères au total.");
      return;
    }
    setStatus("sending");
    setFeedback("");

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          message: body,
          productId: product.id,
          postalCode: postalCode.trim() || undefined,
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
      setPostalCode("");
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
      className={guide ? "scroll-mt-20 border-t border-line" : "container-page scroll-mt-20 pb-12"}
    >
      <div className={guide ? "p-4" : "rounded-lg border border-line bg-paper p-4 shadow-sm sm:p-6"}>
        <div className="flex items-start gap-3">
          <MessageCircle className="mt-1 shrink-0 text-teal" size={24} aria-hidden="true" />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-xs font-bold uppercase tracking-wide text-teal">Service client</p>
            <h2 id="titre-message-produit" className="mt-1 text-xl font-black sm:text-2xl">
              {quote ? product.name : onRequest ? "Demande de disponibilité" : "Envoyer un message"}
            </h2>
            {product.price !== null && (
              <p className="mt-2 text-sm font-bold text-muted">
                {product.name} · {formatPrice(product.price)}{onRequest ? " (prix indicatif hors port)" : ""}
              </p>
            )}
            {onRequest ? (
              <p className="mt-2 text-sm leading-5 text-muted">
                Nous vous répondrons par e-mail. Cette demande est sans engagement,
                sans réservation et sans paiement.
              </p>
            ) : null}
          </div>
        </div>

        <form method="post" onSubmit={submitMessage} className="mt-5 grid gap-4">
          {status !== "sent" && <fieldset
            className="grid min-w-0 gap-4"
            disabled={status === "sending" || status === "direct"}
          >
            <div className={guide ? "grid min-w-0 gap-4" : "grid min-w-0 gap-4 sm:grid-cols-2"}>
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

            {onRequest && (
              <label className="grid min-w-0 gap-1 text-sm font-bold">
                Code postal de livraison{quote ? "" : " (facultatif)"}
                <input
                  autoComplete="postal-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{5}"
                  maxLength={5}
                  required={quote}
                  value={postalCode}
                  onChange={(event) => setPostalCode(event.target.value)}
                  className="focus-ring mt-1 min-h-12 w-full min-w-0 max-w-48 rounded-md border border-line px-3 text-base"
                  placeholder="Ex. 67000"
                />
                <span className="text-sm font-normal text-muted">
                  Pour estimer le port en France métropolitaine, Corse comprise. Inutile de donner votre adresse complète.
                </span>
              </label>
            )}
            <label className="grid gap-2 text-sm font-bold">
              Message
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
                maxLength={onRequest ? 1950 : 2000}
                rows={guide ? 6 : 4}
                className="focus-ring min-w-0 rounded-md border border-line px-3 py-3 text-base font-normal"
              />
            </label>

            {guide && (
              <OptionalMeasurements key={guide.measurements} text={guide.measurements} inputRef={measurementsRef} />
            )}
            <p className="text-sm leading-5 text-muted">
              Pour vous répondre, Maxi Trouvaille enregistre votre demande et transmet
              le produit, votre message, {onRequest ? "le code postal si renseigné et " : "et "}votre adresse e-mail à sa boîte de service
              client via Resend et OVHcloud. Ne joignez aucune information bancaire.{" "}
              <a className="focus-ring font-bold text-teal underline" href="/politique-confidentialite">
                Confidentialité et droits
              </a>
            </p>

          </fieldset>}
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

          {status !== "direct" && status !== "sent" && <button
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
        {status === "sent" ? (
          <a className="focus-ring mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-teal px-4 font-bold text-white"
            href={quote ? "/nouveautes#selection-saison" : "/boutique"}>
            {quote ? "Voir les autres nouveautés" : "Retour à la boutique"}
          </a>
        ) : <p className="mt-4 text-sm text-muted">
          {status === "direct" ? "Adresse du service client" : "Vous préférez écrire directement au service client ?"}{" "}
          <a
            href={`mailto:${IDENTITE_LEGALE.email}?subject=${encodeURIComponent("Demande produit – " + product.name)}`}
            className="focus-ring break-words font-bold text-teal underline underline-offset-2"
          >
            {IDENTITE_LEGALE.email}
          </a>
        </p>}
      </div>
    </section>
  );
}
