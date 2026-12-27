import { randomUUID } from "node:crypto";
import { approvedUnits } from "@/lib/sale-policy";
import postgres from "postgres";
import { isDropshippingProduct, type Product } from "@/lib/catalog";
import type { ShippingValidationResult } from "@/lib/shipping";
import {
  dropshippingStatusLabels,
  sanitizeDropshippingStatus,
  type DropshippingOrder,
  type DropshippingOrderStatus,
} from "@/lib/dropshipping-shared";

let sqlClient: ReturnType<typeof postgres> | null = null;
let schemaReady: Promise<void> | null = null;

function getDatabaseUrl() {
  return (
    process.env.DROPSHIPPING_ORDERS_DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    ""
  );
}

function getSqlClient() {
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    throw new Error("orders_database_required");
  }

  sqlClient ??= postgres(databaseUrl, {
    max: 4,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });

  return sqlClient;
}

async function ordersDb() {
  const sql = getSqlClient();
  schemaReady ??= sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext('maxi_schema_v2'))`;
    await tx`
      CREATE TABLE IF NOT EXISTS dropshipping_orders (
        id text PRIMARY KEY, stripe_session_id text NOT NULL DEFAULT '',
        data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    await tx`CREATE INDEX IF NOT EXISTS maxi_sessions ON dropshipping_orders(stripe_session_id)`;
    await tx`CREATE TABLE IF NOT EXISTS maxi_order_units (
      session_id text NOT NULL, product_id text NOT NULL, live boolean NOT NULL,
      quantity integer NOT NULL CHECK (quantity > 0),
      state text NOT NULL CHECK (state IN ('reserved','paid','released')),
      PRIMARY KEY (session_id, product_id)
    )`;
    await tx`CREATE TABLE IF NOT EXISTS maxi_order_effects (
      session_id text NOT NULL, kind text NOT NULL,
      state text NOT NULL DEFAULT 'pending',
      started_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (session_id, kind)
    )`;
  }).catch((error) => {
    schemaReady = null;
    throw error;
  });
  await schemaReady;
  return sql;
}

type PaidShippingValidation = Extract<ShippingValidationResult, { ok: true }>;

type CartLine = {
  productId: string;
  quantity: number;
};

export async function readDropshippingOrders(): Promise<DropshippingOrder[]> {
  const sql = await ordersDb();
  const rows = await sql`SELECT data FROM dropshipping_orders ORDER BY created_at DESC`;
  return rows.map((row) => row.data as DropshippingOrder);
}

export async function findPaidOrderBySession(sessionId: string): Promise<DropshippingOrder | null> {
  const sql = await ordersDb();
  const rows = await sql`SELECT data FROM dropshipping_orders WHERE stripe_session_id = ${sessionId} LIMIT 2`;
  if (rows.length !== 1 || rows[0].data.paymentStatus !== "paid") return null;
  return rows[0].data as DropshippingOrder;
}

export async function committedUnits(live: boolean) {
  const sql = await ordersDb();
  const rows = await sql`
    SELECT product_id, SUM(quantity) AS quantity FROM maxi_order_units
    WHERE live = ${live} AND state <> 'released' GROUP BY product_id
  `;
  return new Map<string, number>(rows.map((row) => [row.product_id, Number(row.quantity)]));
}

function createOrderNumber() {
  const date = new Date();
  const day = date.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  return `MT-DROP-${day}-${suffix}`;
}

function getQuantity(productId: string, cartLines: CartLine[]) {
  return cartLines.find((line) => line.productId === productId)?.quantity ?? 1;
}

export async function recordDropshippingCheckoutDraft({
  stripeSessionId,
  products,
  cartLines,
  shippingValidation,
}: {
  stripeSessionId: string;
  products: Product[];
  cartLines: CartLine[];
  shippingValidation: PaidShippingValidation;
}) {
  const dropshippingProducts = products.filter(isDropshippingProduct);

  if (!products.length || dropshippingProducts.length !== products.length ||
    products.length !== cartLines.length || new Set(products.map((p) => p.id)).size !== products.length) {
    throw new Error("invalid_order");
  }
  const live = stripeSessionId.startsWith("cs_live_");
  if (!live && !stripeSessionId.startsWith("cs_test_")) throw new Error("invalid_session");

  const now = new Date().toISOString();
  const lines = dropshippingProducts.map((product) => {
    const quantity = getQuantity(product.id, cartLines);
    const supplierPriceCents = product.dropshipping?.supplierPriceCents ?? 0;
    const soldPriceCents = product.price;
    const marginCents =
      product.dropshipping?.marginCents ?? Math.max(0, soldPriceCents - supplierPriceCents);

    return {
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      image: product.image,
      quantity,
      supplierName: product.dropshipping?.supplierName ?? "Fournisseur partenaire",
      supplierUrl: product.dropshipping?.supplierUrl ?? "",
      supplierSku: product.dropshipping?.supplierSku ?? "",
      supplierPriceCents,
      soldPriceCents,
      marginCents,
      supplierStock: product.dropshipping?.supplierStock,
      deliveryEstimate: product.dropshipping?.deliveryEstimate ?? "8 a 15 jours ouvres",
    };
  });

  const supplierTotalCents = lines.reduce(
    (total, line) => total + line.supplierPriceCents * line.quantity,
    0,
  );
  const soldTotalCents = lines.reduce(
    (total, line) => total + line.soldPriceCents * line.quantity,
    0,
  );

  const customer = shippingValidation.selection.customer;
  const order: DropshippingOrder = {
    id: `drop_${randomUUID()}`,
    orderNumber: createOrderNumber(),
    stripeSessionId,
    paymentStatus: "stripe-session-created",
    status: "a-traiter",
    stockDecrementStatus: "pending-payment",
    customer: {
      name: `${customer.firstName} ${customer.lastName}`.trim(),
      email: customer.email,
      phone: customer.phone,
    },
    shippingAddress: {
      street: customer.street,
      postalCode: customer.postalCode,
      city: customer.city,
      country: "France",
      methodLabel: shippingValidation.method.label,
    },
    lines,
    supplierTotalCents,
    soldTotalCents,
    estimatedMarginCents: Math.max(0, soldTotalCents - supplierTotalCents),
    shippingPriceCents: shippingValidation.method.price,
    internalNote:
      "Commande fournisseur à vérifier avant transmission.",
    createdAt: now,
    updatedAt: now,
  };


  const sql = await ordersDb();
  // Same lock order for overlapping carts. Check capacity under the lock,
  // before making any Stripe URL available to the customer.
  return sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(1, hashtext(${stripeSessionId}))`;
    const existing = await tx`SELECT id FROM dropshipping_orders WHERE stripe_session_id = ${stripeSessionId}`;
    if (existing.length) throw new Error("duplicate_session");
    for (const product of [...products].sort((a, b) => a.id < b.id ? -1 : 1)) {
      const quantity = cartLines.find((line) => line.productId === product.id)?.quantity;
      if (!quantity || !Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("invalid_quantity");
      await tx`SELECT pg_advisory_xact_lock(2, hashtext(${product.id}))`;
      const [used] = await tx`
        SELECT COALESCE(SUM(quantity), 0) AS total FROM maxi_order_units
        WHERE product_id = ${product.id} AND live = ${live} AND state <> 'released'
      `;
      if (Number(used.total) + quantity > approvedUnits(product)) throw new Error("stock_unavailable");
      await tx`INSERT INTO maxi_order_units(session_id, product_id, live, quantity, state)
        VALUES (${stripeSessionId}, ${product.id}, ${live}, ${quantity}, 'reserved')`;
    }
    await tx`INSERT INTO dropshipping_orders(id, stripe_session_id, data, created_at, updated_at)
      VALUES (${order.id}, ${stripeSessionId}, ${tx.json(order as never)}, ${now}, ${now})`;
    return order;
  });
}

export async function releaseExpiredOrder(sessionId: string) {
  const sql = await ordersDb();
  await sql.begin(async (tx) => {
    const rows = await tx`SELECT data FROM dropshipping_orders
      WHERE stripe_session_id = ${sessionId} FOR UPDATE`;
    if (rows.length !== 1 || rows[0].data.paymentStatus !== "stripe-session-created") return;
    await tx`UPDATE maxi_order_units SET state = 'released'
      WHERE session_id = ${sessionId} AND state = 'reserved'`;
    await tx`UPDATE dropshipping_orders SET updated_at = now(),
      data = data || jsonb_build_object('paymentStatus','failed','stockDecrementStatus','skipped','updatedAt',now())
      WHERE stripe_session_id = ${sessionId}`;
  });
}

export async function markDropshippingOrderPaid(sessionId: string, amount: number, live: boolean) {
  const sql = await ordersDb();
  return sql.begin(async (tx) => {
    const rows = await tx`SELECT data FROM dropshipping_orders
      WHERE stripe_session_id = ${sessionId} FOR UPDATE`;
    if (rows.length !== 1) throw new Error("order_not_unique");
    const order = rows[0].data as DropshippingOrder;
    if (order.stripeSessionId !== sessionId || !Number.isSafeInteger(amount) || amount <= 0 ||
        order.soldTotalCents + order.shippingPriceCents !== amount) throw new Error("amount_mismatch");
    if (order.paymentStatus === "paid") return order;
    if (order.paymentStatus !== "stripe-session-created") throw new Error("order_closed");
    const reserved = await tx`UPDATE maxi_order_units SET state = 'paid'
      WHERE session_id = ${sessionId} AND live = ${live} AND state = 'reserved'
      RETURNING product_id, quantity`;
    const reconciled = reserved.length === order.lines.length && reserved.length > 0 &&
      order.lines.every((line) => reserved.some((row) => row.product_id === line.productId && row.quantity === line.quantity));
    const now = new Date().toISOString();
    const paid: DropshippingOrder = {
      ...order, paymentStatus: "paid", updatedAt: now,
      ...(reconciled ? {
        stockDecrementStatus: "done", stockDecrementedAt: now,
        stockDecrementSource: "stripe-webhook", stockDecrementLineCount: reserved.length,
      } : {
        stockDecrementStatus: "failed", stockDecrementError: "manual_stock_check_required",
        status: "probleme-fournisseur",
        internalNote: "Paiement reçu sans réservation correspondante. Vérifier le stock manuellement.",
      }),
    };
    await tx`UPDATE dropshipping_orders SET data = ${tx.json(paid as never)}, updated_at = now()
      WHERE id = ${order.id}`;
    if (live) {
      await tx`INSERT INTO maxi_order_effects(session_id,kind)
        VALUES (${sessionId}, 'customer'), (${sessionId}, 'merchant') ON CONFLICT DO NOTHING`;
      if (reconciled && process.env.CJ_ENABLED === "true" && !order.supplierOrderReference) {
        await tx`INSERT INTO maxi_order_effects(session_id,kind)
          VALUES (${sessionId}, 'supplier') ON CONFLICT DO NOTHING`;
      }
    }
    return paid;
  });
}

export async function readOrderEffects(): Promise<Array<{ sessionId: string; kind: string; state: string }>> {
  const sql = await ordersDb();
  const rows = await sql`SELECT session_id, kind, state FROM maxi_order_effects`;
  return rows.map(({ session_id, kind, state }) => ({ sessionId: session_id, kind, state }));
}

type Effect = "customer" | "merchant" | "supplier";

// Only actions created alongside the first payment can run. In particular,
// replays of historical paid orders never trigger a new email or purchase.
export async function claimOrderEffect(sessionId: string, kind: Effect) {
  const sql = await ordersDb();
  const rows = await sql`UPDATE maxi_order_effects SET state = 'started', started_at = now()
    WHERE session_id = ${sessionId} AND kind = ${kind} AND state = 'pending'
    RETURNING kind`;
  return rows.length === 1;
}

export async function finishOrderEffect(sessionId: string, kind: Effect, ok: boolean) {
  const sql = await ordersDb();
  await sql`UPDATE maxi_order_effects SET state = ${ok ? "done" : "manual"}
    WHERE session_id = ${sessionId} AND kind = ${kind} AND state = 'started'`;
}

async function editOrder(orderId: string, change: (order: DropshippingOrder) => DropshippingOrder) {
  const sql = await ordersDb();
  return sql.begin(async (tx) => {
    const [row] = await tx`SELECT data FROM dropshipping_orders WHERE id = ${orderId} FOR UPDATE`;
    if (!row) return null;
    const order = change(row.data as DropshippingOrder);
    await tx`UPDATE dropshipping_orders SET data = ${tx.json(order as never)}, updated_at = now()
      WHERE id = ${orderId}`;
    return order;
  });
}

export async function updateDropshippingOrder(
  orderId: string,
  patch: {
    status?: DropshippingOrderStatus;
    trackingNumber?: string;
    supplierChannel?: "cj";
    supplierOrderReference?: string;
    internalNote?: string;
    followUpMessagePreparedAt?: string;
  },
) {
  return editOrder(orderId, (order) => {
    const status = patch.status ? sanitizeDropshippingStatus(patch.status) : order.status;
    const trackingNumber = patch.trackingNumber ?? order.trackingNumber;
    if (order.paymentStatus !== "paid" || !order.stripeSessionId?.startsWith("cs_live_") ||
        ((status === "expedie" || status === "livre") && !trackingNumber?.trim())) {
      throw new Error("invalid_order_transition");
    }
    return {
      ...order, status, trackingNumber,
      supplierChannel: patch.supplierChannel ??
        (patch.supplierOrderReference !== undefined && patch.supplierOrderReference !== order.supplierOrderReference
          ? undefined : order.supplierChannel),
      supplierOrderReference: patch.supplierOrderReference ?? order.supplierOrderReference,
      internalNote: patch.internalNote ?? order.internalNote,
      followUpMessagePreparedAt: patch.followUpMessagePreparedAt ?? order.followUpMessagePreparedAt,
      updatedAt: new Date().toISOString(),
    };
  });
}

export async function markDropshippingOrderEmailSent(
  orderId: string,
  field: "confirmationEmailSentAt" | "shippingEmailSentAt",
) {
  return editOrder(orderId, (order) => {
    const now = new Date().toISOString();
    return order[field] ? order : { ...order, [field]: now, updatedAt: now };
  });
}

export function getDropshippingConnectorStatus() {
  const aliexpressReady = Boolean(
    process.env.ALIEXPRESS_API_KEY ||
      process.env.ALIEXPRESS_APP_KEY ||
      process.env.ALIEXPRESS_APP_SECRET ||
      process.env.ALIEXPRESS_API_SECRET,
  );

  return [
    {
      name: "Stripe",
      ready: Boolean(process.env.STRIPE_SECRET_KEY),
      detail: "Paiement client et webhook commandes",
    },
    {
      name: "AliExpress API / Affiliate",
      ready: aliexpressReady,
      detail: "Lecture/test et import brouillon uniquement, validation manuelle avant publication",
    },
    {
      name: "DSers",
      ready: Boolean(process.env.DSERS_API_KEY),
      detail: "Espace de connexion pret a renseigner si compte disponible",
    },
    {
      name: "AutoDS",
      ready: Boolean(process.env.AUTODS_API_KEY),
      detail: "Espace de connexion pret a renseigner si compte disponible",
    },
  ];
}

export function getDropshippingStatusLabel(status: DropshippingOrderStatus) {
  return dropshippingStatusLabels[status];
}
