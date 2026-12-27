"use client";

import Link from "next/link";
import {
  CheckCircle2,
  CircleHelp,
  Clock3,
  FlaskConical,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { SHIPPING_STORAGE_KEY } from "@/lib/shipping";

const messages = {
  checking: {
    icon: LoaderCircle,
    title: "Vérification en cours",
    text: "Nous vérifions votre paiement et l’enregistrement de votre commande.",
  },
  pending: {
    icon: Clock3,
    title: "Confirmation en attente",
    text: "Nous attendons encore la confirmation de votre commande. Ne relancez pas le paiement. Vérifiez à nouveau dans quelques instants ou contactez le service client.",
  },
  unavailable: {
    icon: CircleHelp,
    title: "Paiement non vérifié",
    text: "Ce lien ne nous permet pas de confirmer votre commande pour le moment. Si vous avez déjà tenté un paiement, contactez-nous avant de payer à nouveau.",
  },
  test: {
    icon: FlaskConical,
    title: "Paiement de test",
    text: "Cette simulation ne correspond pas à un achat réel. Votre panier est conservé.",
  },
  confirmed: {
    icon: CheckCircle2,
    title: "Paiement confirmé",
    text: "Merci pour votre achat. Votre paiement est validé et votre commande est enregistrée. Pour toute question, notre service client est à votre disposition.",
  },
};

type Status = keyof typeof messages;
const endpoint = "/api/reviews/purchase-token";

export function OrderSuccess({ sessionId }: { sessionId?: string }) {
  const { items, clearCart, isHydrated } = useCart();
  const [status, setStatus] = useState<Status>(
    sessionId ? "checking" : "unavailable",
  );
  const [review, setReview] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    if (!sessionId || !isHydrated || status !== "checking") return;

    const controller = new AbortController();
    async function verify() {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify({ action: "status", sessionId, items }),
        });
        const data = await response.json();
        if (controller.signal.aborted) return;

        if (response.status === 200 && data?.status === "confirmed") {
          setStatus("confirmed");
          if (data.clearCart === true && items.length > 0) {
            clearCart();
            try {
              window.localStorage.removeItem(SHIPPING_STORAGE_KEY);
            } catch {
              // Le stockage peut être désactivé dans le navigateur.
            }
          }
        } else if (response.status === 202 && data?.status === "pending") {
          setStatus("pending");
        } else if (response.status === 200 && data?.status === "test") {
          setStatus("test");
        } else {
          setStatus("unavailable");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("unavailable");
      }
    }

    // Tout changement des articles annule la vérification précédente pour
    // ne pas effacer un panier plus récent.
    void verify();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setStatus("unavailable");
    }, 15000);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [sessionId, status, items, clearCart, isHydrated]);

  async function leaveReview() {
    if (status !== "confirmed" || !sessionId || review === "loading") return;
    setReview("loading");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action: "review", sessionId }),
      });
      const { reviewUrl } = await response.json();
      if (
        response.ok &&
        typeof reviewUrl === "string" &&
        reviewUrl.startsWith("/avis/laisser?token=")
      ) {
        window.location.assign(reviewUrl);
        return;
      }
    } catch {
      // Un échec du lien d’avis ne change pas le statut du paiement.
    }
    setReview("error");
  }

  const { icon: Icon, title, text } = messages[status];
  const retry = status === "pending" || status === "unavailable";
  const primary =
    "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-foreground px-5 py-2.5 text-sm font-black text-white hover:bg-[#2b2b2b] disabled:opacity-60";
  const secondary =
    "focus-ring inline-flex min-h-11 items-center justify-center rounded-md border border-line px-5 py-2.5 text-sm font-black hover:bg-[#f1eadf]";

  return (
    <div className="container-page py-12">
      <div className="rounded-lg border border-line bg-paper p-6 text-center shadow-sm sm:p-8">
        <div role="status" aria-live="polite">
          <Icon
            className={`mx-auto mb-4 text-teal ${status === "checking" ? "motion-safe:animate-spin" : ""}`}
            size={46}
            aria-hidden="true"
          />
          <h1 className="text-2xl font-black">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            {text}
          </p>
        </div>
        {status !== "checking" && (
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {retry && sessionId && (
              <button
                type="button"
                className={primary}
                onClick={() => setStatus("checking")}
              >
                <RefreshCw size={17} aria-hidden="true" />
                Vérifier à nouveau
              </button>
            )}
            {status === "confirmed" && (
              <button
                type="button"
                className={primary}
                disabled={review === "loading"}
                onClick={leaveReview}
              >
                <MessageSquare size={17} aria-hidden="true" />
                {review === "loading" ? "Ouverture…" : "Laisser un avis"}
              </button>
            )}
            {retry ? (
              <Link href="/contact" className={secondary}>
                Contacter le service client
              </Link>
            ) : (
              <Link href="/boutique" className={secondary}>
                Retour à la boutique
              </Link>
            )}
          </div>
        )}
        {review === "error" && (
          <p role="status" className="mt-4 text-sm text-muted">
            Le lien d’avis est indisponible pour le moment.
          </p>
        )}
      </div>
    </div>
  );
}
