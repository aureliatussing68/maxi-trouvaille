"use client";

import Link from "next/link";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { type PayableLine, useCartDetails } from "@/components/CartProvider";
import { CartView } from "@/components/CartView";
import { ShippingSelector } from "@/components/ShippingSelector";
import { useShippingSelection } from "@/components/useShippingSelection";
import { formatPrice } from "@/lib/format";
import { getDisplayProductName } from "@/lib/product-display";
import type { Product } from "@/lib/catalog-client";
import { getAvailableShippingMethods } from "@/lib/shipping";

export function CheckoutView({ products }: { products: Product[] }) {
  const { payable, blocked, isHydrated, overLimit } = useCartDetails(products);
  const methods = getAvailableShippingMethods(payable.map(({ product }) => product));

  // Une visite directe de /paiement passe par les mêmes contrôles que le panier.
  if (!isHydrated || !payable.length || blocked.length || overLimit || !methods.length) {
    return <CartView products={products} />;
  }

  // Si les articles ou leurs prix changent, l’accord est à renouveler.
  const snapshot = payable.map(({ productId, quantity, lineTotal }) => [
    productId,
    quantity,
    lineTotal,
  ]);
  return <CheckoutForm key={JSON.stringify(snapshot)} lines={payable} />;
}

function CheckoutForm({ lines }: { lines: PayableLine[] }) {
  const subtotal = lines.reduce((sum, item) => sum + item.lineTotal, 0);
  const {
    selection,
    setSelection,
    availableMethods,
    selectedMethod,
    shippingPrice,
    validation,
    isHydrated,
  } = useShippingSelection(lines.map(({ product }) => product));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conditionsAcceptees, setConditionsAcceptees] = useState(false);

  async function startCheckout() {
    if (isLoading || !isHydrated || !conditionsAcceptees || !validation.ok) {
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const items = lines.map(({ productId, quantity }) => ({ productId, quantity }));
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          shipping: selection,
          conditionsAcceptees: true,
        }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Le paiement est temporairement indisponible.");
        setIsLoading(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Impossible d’ouvrir le paiement. Vérifiez votre connexion et réessayez.");
      setIsLoading(false);
    }
  }

  return (
    <div className="container-page grid items-start gap-6 py-10 lg:grid-cols-[1fr_380px]">
      <section className="grid gap-4">
        <p className="flex items-start gap-3 rounded-lg bg-[#eef8f6] p-4 text-sm leading-6 text-[#115e59]">
          <ShieldCheck className="mt-0.5 shrink-0" size={20} aria-hidden="true" />
          Livraison en France métropolitaine uniquement. Le paiement par carte
          s’effectue sur la page sécurisée de Stripe.
        </p>
        <fieldset disabled={isLoading || !isHydrated} className="min-w-0">
          <ShippingSelector
            selection={selection}
            onChange={(next) => {
              if (next.methodId !== selection.methodId) setConditionsAcceptees(false);
              setSelection(next);
              setError(null);
            }}
            availableMethods={availableMethods}
            error={validation.ok ? undefined : validation.error}
          />
        </fieldset>
      </section>

      <aside className="rounded-lg border border-line bg-paper p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-black">Votre commande</h2>
          <Link href="/panier" className="focus-ring text-sm font-bold text-teal underline">
            Modifier le panier
          </Link>
        </div>
        <div className="mt-5 grid gap-4">
          {lines.map(({ product, quantity, lineTotal }) => (
            <div key={product.id} className="flex justify-between gap-4 text-sm">
              <div>
                <div className="font-bold">{getDisplayProductName(product)}</div>
                <div className="text-muted">Quantité {quantity}</div>
              </div>
              <div className="shrink-0 font-bold">{formatPrice(lineTotal)}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-3 border-t border-line pt-4 text-sm" aria-live="polite">
          <div className="flex justify-between gap-4">
            <span className="text-muted">Sous-total</span>
            <span className="font-bold">{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted">
              Livraison{selectedMethod ? ` · ${selectedMethod.shortLabel}` : ""}
            </span>
            <span className="shrink-0 font-bold">
              {selectedMethod ? formatPrice(shippingPrice) : "À choisir"}
            </span>
          </div>
          {selectedMethod && (
            <div className="flex justify-between gap-4 text-lg font-black">
              <span>Total à payer</span>
              <span>{formatPrice(subtotal + shippingPrice)}</span>
            </div>
          )}
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-6 text-muted">
          <input
            type="checkbox"
            required
            autoComplete="off"
            disabled={isLoading || !isHydrated}
            checked={conditionsAcceptees}
            onChange={(event) => setConditionsAcceptees(event.target.checked)}
            className="focus-ring mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-line accent-foreground"
          />
          <span>
            J’ai lu et j’accepte les{" "}
            <a className="font-semibold underline" href="/conditions-generales-vente" target="_blank" rel="noopener noreferrer">
              conditions générales de vente
            </a>{" "}
            et la{" "}
            <a className="font-semibold underline" href="/politique-confidentialite" target="_blank" rel="noopener noreferrer">
              politique de confidentialité
            </a>.
          </span>
        </label>
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-rose">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={startCheckout}
          disabled={isLoading || !isHydrated || !validation.ok || !conditionsAcceptees}
          className="focus-ring mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 py-3 text-sm font-black text-white hover:bg-[#2b2b2b] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isLoading ? (
            <Loader2 className="animate-spin" size={18} aria-hidden="true" />
          ) : (
            <CreditCard size={18} aria-hidden="true" />
          )}
          {isLoading ? "Ouverture du paiement…" : "Continuer vers le paiement sécurisé"}
        </button>
        {!conditionsAcceptees && validation.ok && (
          <p className="mt-3 text-sm leading-6 text-muted">
            Cochez la case ci-dessus pour continuer.
          </p>
        )}
      </aside>
    </div>
  );
}
