import type { Metadata } from "next";
import Link from "next/link";
import { DropshippingAdminPanel } from "@/components/DropshippingAdminPanel";
import { PageHeader } from "@/components/PageHeader";
import { isAdminModeEnabled } from "@/lib/admin";
import { categories } from "@/lib/catalog";
import { readQuickProducts } from "@/lib/catalog-server";
import { dropshippingOrderStatuses } from "@/lib/dropshipping-shared";
import {
  getDropshippingConnectorStatus,
  readDropshippingOrders,
  readOrderEffects,
} from "@/lib/dropshipping-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin produits partenaires",
};

type AdminDropshippingPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function getSearchParamValue(
  params: Record<string, string | string[] | undefined>,
  key: string,
) {
  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function AdminDropshippingPage({
  searchParams,
}: AdminDropshippingPageProps) {
  const adminEnabled = await isAdminModeEnabled();

  if (!adminEnabled) {
    return (
      <>
        <PageHeader
          eyebrow="Admin"
          title="Produits partenaires verrouillés"
          description="Activez ADMIN_MODE=true dans l'environnement local pour ouvrir cette page."
        />
        <section className="container-page py-10">
          <div className="rounded-lg border border-line bg-paper p-6 text-sm font-bold text-muted shadow-sm">
            Le mode admin est désactivé.
          </div>
        </section>
      </>
    );
  }

  const [orders, effects, connectorStatus, quickProducts] = await Promise.all([
    readDropshippingOrders().catch(() => null),
    readOrderEffects().catch(() => null),
    Promise.resolve(getDropshippingConnectorStatus()),
    readQuickProducts(),
  ]);
  // Ne transmettre au panneau que les commandes réelles effectivement payées.
  const paidOrders = (orders ?? []).filter(
    (order) =>
      order.paymentStatus === "paid" &&
      /^cs_live_[A-Za-z0-9_]+$/.test(order.stripeSessionId ?? "") &&
      dropshippingOrderStatuses.includes(order.status),
  );
  const paidSessions = new Set(paidOrders.map((order) => order.stripeSessionId));
  const effectBySession: Record<string, Record<string, string>> = {};
  for (const { sessionId, kind, state } of effects ?? []) {
    if (!paidSessions.has(sessionId) || !["customer", "merchant", "supplier"].includes(kind)) continue;
    (effectBySession[sessionId] ??= {})[kind] = state;
  }

  const partnerDraftProducts = quickProducts.filter(
    (product) => product.status === "draft" && product.dropshipping?.enabled,
  );
  const dropshippingCategories = categories.filter(
    (category) => category.id === "dropshipping" || category.parentId === "dropshipping",
  );
  const query = searchParams ? await searchParams : {};
  const categoryId = getSearchParamValue(query, "categoryId");
  const prefillCategoryId = dropshippingCategories.some(
    (category) => category.id === categoryId,
  )
    ? categoryId
    : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Commandes partenaires"
        description="Vérifiez les paiements réels, la transmission au fournisseur et les notifications. Actualisez la page pour obtenir le dernier état."
      />
      <section className="container-page pt-8">
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/pilotage"
            className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md bg-foreground px-4 text-sm font-black text-white hover:bg-[#2b2b2b]"
          >
            Ouvrir le pilotage
          </Link>
          <Link
            href="/admin/selection-produits"
            className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md border border-line px-4 text-sm font-black hover:bg-[#f1eadf]"
          >
            Voir la sélection fournisseurs à valider
          </Link>
          <Link
            href="/admin/decision-hold"
            className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md border border-line px-4 text-sm font-black hover:bg-[#f1eadf]"
          >
            Décision HOLD compacte
          </Link>
        </div>
      </section>
      <DropshippingAdminPanel
        initialOrders={paidOrders}
        ordersUnavailable={orders === null}
        effects={effects === null ? null : effectBySession}
        initialDraftProducts={partnerDraftProducts}
        connectorStatus={connectorStatus}
        dropshippingCategories={dropshippingCategories}
        prefill={{
          candidateId: getSearchParamValue(query, "candidateId"),
          candidateCategory: getSearchParamValue(query, "candidateCategory"),
          sourceMode: getSearchParamValue(query, "sourceMode"),
          sourceGeneratedAt: getSearchParamValue(query, "sourceGeneratedAt"),
          title: getSearchParamValue(query, "title"),
          supplierUrl: getSearchParamValue(query, "supplierUrl"),
          categoryId: prefillCategoryId,
          description: getSearchParamValue(query, "description"),
          deliveryEstimate: getSearchParamValue(query, "deliveryEstimate"),
        }}
      />
    </>
  );
}
