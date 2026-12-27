"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { MAX_CART_UNITS, useCart, useCartDetails } from "@/components/CartProvider";
import {
  getClientProductImageAlt,
  getClientPublicDeliveryEstimate,
  type Product,
} from "@/lib/catalog-client";
import { formatPrice } from "@/lib/format";
import { getDisplayProductName } from "@/lib/product-display";
import { getAvailableShippingMethods } from "@/lib/shipping";

const issueText = {
  "on-request": "Sur demande. Vérifiez la disponibilité et le délai depuis la fiche avant tout achat.",
  unavailable: "Cet article ne peut plus être commandé en ligne pour le moment.",
  quantity: "La quantité choisie n’est plus disponible. Réduisez-la ou retirez cet article.",
  removed: "Cette référence ne figure plus dans notre catalogue. Retirez-la pour poursuivre.",
};

const primary =
  "focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-foreground px-5 py-3 text-sm font-black text-white hover:bg-[#2b2b2b]";

export function CartView({ products }: { products: Product[] }) {
  const { updateQuantity, removeItem, totalQuantity } = useCart();
  const { payable, blocked, isHydrated, overLimit } = useCartDetails(products);
  const methods = getAvailableShippingMethods(payable.map((item) => item.product));
  const subtotal = payable.reduce((sum, item) => sum + item.lineTotal, 0);
  const canContinue =
    !overLimit && !blocked.length && payable.length > 0 && methods.length > 0;

  if (!isHydrated) {
    return <p role="status" className="container-page py-10">Chargement du panier…</p>;
  }

  if (!payable.length && !blocked.length) {
    return (
      <div className="container-page py-6 sm:py-12">
        <div className="rounded-lg border border-line bg-paper p-4 text-center shadow-sm sm:p-8">
          <ShoppingBag className="mx-auto mb-4 text-teal" size={42} aria-hidden="true" />
          <h2 className="text-2xl font-black">Votre panier est vide</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted">
            Le panier regroupe les achats directs sur Maxi Trouvaille. Les demandes de
            prix ou de disponibilité sont gratuites et vous recevez notre réponse par e-mail.
          </p>
          <div className="mx-auto mt-5 grid max-w-xs gap-2">
            <Link href="/boutique" className={primary}>Découvrir la boutique</Link>
            <Link href="/guides-achat" className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md border border-line text-sm font-bold text-teal">
              Voir les guides d’achat
            </Link>
            <Link href="/faq#paiement" className="focus-ring inline-flex min-h-11 items-center justify-center text-sm font-bold text-teal underline">
              Où et quand dois-je payer ?
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function removeButton(productId: string, name: string) {
    return (
      <button
        type="button"
        className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-bold text-rose hover:bg-[#fff1f2]"
        aria-label={`Retirer du panier : ${name}`}
        onClick={() => removeItem(productId)}
      >
        <Trash2 size={16} aria-hidden="true" />
        Retirer
      </button>
    );
  }

  return (
    <div className="container-page grid items-start gap-8 py-10 lg:grid-cols-[1fr_360px]">
      <section aria-label="Articles du panier" className="grid gap-4">
        {overLimit && (
          <p role="status" className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] p-4 text-sm leading-6 text-[#9a3412]">
            Vous pouvez commander jusqu’à {MAX_CART_UNITS} articles à la fois.
            Réduisez les quantités avant de continuer.
          </p>
        )}
        {blocked.length > 0 && (
          <div role="status" className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] p-4 text-sm leading-6 text-[#9a3412]">
            <h2 className="font-black">Panier à vérifier</h2>
            <p>
              Le paiement est suspendu pour l’ensemble du panier. Corrigez ou
              retirez les articles signalés ci-dessous avant de continuer.
            </p>
          </div>
        )}
        {blocked.map(({ productId, product, quantity, reason }) => (
          <article key={productId} className="rounded-lg border border-[#fed7aa] bg-paper p-4 shadow-sm">
            <h3 className="font-black">{product ? getDisplayProductName(product) : "Article retiré du catalogue"}</h3>
            <p className="mt-1 text-sm text-muted">Quantité demandée {quantity}</p>
            <p className="mt-2 text-sm leading-6 text-[#9a3412]">{issueText[reason]}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {reason === "on-request" && product && (
                <Link
                  href={`/produit/${product.slug}`}
                  className="focus-ring inline-flex min-h-11 items-center gap-1 text-sm font-bold text-teal underline"
                >
                  Voir la fiche et demander la disponibilité
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
              {reason === "quantity" && (
                <button
                  type="button"
                  className="focus-ring min-h-11 text-sm font-bold text-teal underline"
                  onClick={() => updateQuantity(productId, 1)}
                >
                  Passer à une unité
                </button>
              )}
              {removeButton(productId, product ? getDisplayProductName(product) : "article retiré")}
            </div>
          </article>
        ))}
        {payable.map(({ product, quantity, lineTotal, stock }) => (
          <article
            key={product.id}
            className="grid grid-cols-[80px_1fr] gap-4 rounded-lg border border-line bg-paper p-4 shadow-sm sm:grid-cols-[128px_1fr]"
          >
            <div className="relative aspect-square overflow-hidden rounded-md bg-[#ede7db]">
              <Image
                src={product.image}
                alt={getClientProductImageAlt(product)}
                fill
                sizes="(max-width: 639px) 80px, 128px"
                className="object-cover"
              />
            </div>
            <div className="grid min-w-0 gap-4">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black">
                    <Link href={`/produit/${product.slug}`} className="focus-ring hover:text-teal">
                      {getDisplayProductName(product)}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-muted">{product.condition}</p>
                  <p className="mt-2 text-xs font-bold text-muted">
                    {getClientPublicDeliveryEstimate(product)}
                  </p>
                </div>
                <div>
                  <div className="text-lg font-black">{formatPrice(lineTotal)}</div>
                  <div className="text-sm text-muted">{formatPrice(product.price)} / unité</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex h-11 items-center rounded-md border border-line">
                  <button
                    type="button"
                    className="focus-ring flex h-11 w-11 items-center justify-center rounded-l-md hover:bg-[#f1eadf] disabled:opacity-40"
                    aria-label={`Retirer une unité de ${getDisplayProductName(product)}`}
                    disabled={quantity <= 1}
                    onClick={() => updateQuantity(product.id, quantity - 1)}
                  >
                    <Minus size={16} aria-hidden="true" />
                  </button>
                  <span className="w-10 text-center text-sm font-black">{quantity}</span>
                  <button
                    type="button"
                    className="focus-ring flex h-11 w-11 items-center justify-center rounded-r-md hover:bg-[#f1eadf] disabled:opacity-40"
                    aria-label={`Ajouter une unité de ${getDisplayProductName(product)}`}
                    disabled={quantity >= stock || totalQuantity >= MAX_CART_UNITS}
                    onClick={() => updateQuantity(product.id, quantity + 1)}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
                {removeButton(product.id, getDisplayProductName(product))}
              </div>
            </div>
          </article>
        ))}
      </section>
      <aside className="h-fit rounded-lg border border-line bg-paper p-5 shadow-sm">
        <h2 className="text-xl font-black">Récapitulatif</h2>
        {payable.length > 0 && (
          <div className="mt-5 flex justify-between gap-4 text-sm">
            <span className="text-muted">
              {blocked.length ? "Articles commandables uniquement" : "Sous-total hors livraison"}
            </span>
            <span className="shrink-0 font-bold">{formatPrice(subtotal)}</span>
          </div>
        )}
        <div className="mt-4 grid gap-2 text-sm leading-6 text-muted">
          {blocked.length > 0 ? (
            <p>Les articles signalés sont exclus du calcul. Aucun paiement ne peut être engagé.</p>
          ) : !methods.length ? (
            <p>
              Aucun mode de livraison commun à ces articles.
              {" "}<Link href="/contact" className="focus-ring font-bold underline">Contactez-nous</Link>
              {" "}ou modifiez votre panier.
            </p>
          ) : (
            <>
              <p>Livraison en France métropolitaine uniquement.</p>
              {methods.map((method) => (
                <div key={method.id} className="flex justify-between gap-4">
                  <span>{method.shortLabel}</span>
                  <span>{formatPrice(method.price)}</span>
                </div>
              ))}
              <p>Vous choisirez la livraison et vérifierez le total à l’étape suivante.</p>
            </>
          )}
        </div>
        <div className="mt-6">
          {canContinue ? (
            <Link href="/paiement" className={primary}>
              Continuer vers la livraison
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-md bg-muted/20 px-5 text-sm font-black text-muted">
              Paiement indisponible
            </button>
          )}
        </div>
        <Link
          href="/boutique"
          className="focus-ring mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-md border border-line px-5 py-3 text-sm font-black hover:bg-[#f1eadf]"
        >
          Continuer mes achats
        </Link>
      </aside>
    </div>
  );
}
