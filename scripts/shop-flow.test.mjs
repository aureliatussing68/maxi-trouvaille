// Run with Node 22+ and tsx/cjs, using a fresh local PostgreSQL database.
// All Stripe and email traffic is intercepted. No real credentials required.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const load = createRequire(import.meta.url);
const stripeSdk = load("stripe");
const postgres = load("postgres");
const { NextRequest } = load("next/server");
const { getPublicProducts, getPublicCatalogProductBySlug, getAllProducts } = load("../src/lib/catalog-server");
const { committedUnits, findPaidOrderBySession, readDropshippingOrders, updateDropshippingOrder } = load("../src/lib/dropshipping-server");
const { isQuarantined } = load("../src/lib/sale-policy");
const { readProductMessages } = load("../src/lib/product-messages");
const { notifyProductRequest, productAlertStatus } = load("../src/lib/product-alert");
const { getEmailSettings } = load("../src/lib/mailer");
const { POST: checkout } = load("../src/app/api/checkout/route");
const { POST: webhook } = load("../src/app/api/stripe/webhook/route");
const { POST: status } = load("../src/app/api/reviews/purchase-token/route");
const { POST: message } = load("../src/app/api/messages/route");

function request(body, headers = {}) {
  return new NextRequest("https://example.invalid/", {
    method: "POST", headers, body: JSON.stringify(body),
  });
}

test("shop flow", async (t) => {
  const url = new URL(process.env.MAXI_TEST_DATABASE_URL || "about:blank");
  assert.ok(url.hostname === "127.0.0.1" && /^\/maxi_test_\d+$/.test(url.pathname)
    && url.protocol === "postgres:" && !url.search, "Fresh local maxi_test_<digits> database required");
  const sql = postgres(url.href, { max: 1 });
  t.after(() => sql.end());
  const [tables] = await sql`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'`;
  assert.equal(tables.n, 0, "Empty test database required");
  Object.assign(process.env, {
    DATABASE_URL: url.href, POSTGRES_URL: url.href, DROPSHIPPING_ORDERS_DATABASE_URL: url.href,
    PRODUCT_MESSAGES_DATABASE_URL: url.href, PRODUCT_STATS_DATABASE_URL: url.href,
    STRIPE_SECRET_KEY: "sk_live_" + "fixture".repeat(6), STRIPE_ENABLE_LIVE_PAYMENTS: "true",
    STRIPE_WEBHOOK_SECRET: "whsec_local_fixture_only", NEXT_PUBLIC_SITE_URL: "https://example.invalid",
    CJ_ENABLED: "false", CJ_AUTOPAY: "false", MAXI_VERIFIED_STOCK: "{}",
    MAXI_EMAILS_ENABLED: "false", OPENAI_API_KEY: "", VERCEL_ENV: "", NODE_ENV: "test",
    RESEND_API_KEY: "fixture", MAXI_ORDER_NOTIFICATION_EMAIL: "merchant@example.invalid",
    EMAIL_FROM: "from@example.invalid",
  });
  const emails = [], requestAlerts = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    const key = new Headers(init.headers).get("idempotency-key");
    if (key?.startsWith("demande-produit/")) {
      requestAlerts.push({ key, data: JSON.parse(init.body) });
      if (requestAlerts.length === 2) return new Response("mock failure", { status: 503 });
    } else {
      emails.push(key);
    }
    return Response.json({ id: "fake" });
  });
  const sessions = new Map(), expired = [];
  t.mock.method(stripeSdk.StripeResource.prototype, "_makeRequest", async (method, path, body) => {
    const id = path.split("/")[4];
    if (method === "GET") return sessions.get(id);
    if (path.endsWith("/expire")) { expired.push(id); return {}; }
    assert.equal(path, "/v1/checkout/sessions");
    const mode = body.metadata.checkoutMode;
    const sid = `cs_${mode}_fixture${sessions.size}`;
    const session = {
      id: sid, mode: body.mode, status: "open", payment_status: "unpaid",
      currency: "eur", livemode: mode === "live", metadata: body.metadata,
      amount_total: body.line_items.reduce((n, l) => n + l.quantity * l.price_data.unit_amount, 0),
      url: `https://checkout.stripe.com/c/pay/${sid}`,
    };
    sessions.set(sid, session);
    return session;
  });

  const stripe = new stripeSdk(process.env.STRIPE_SECRET_KEY);
  let events = 0;
  function notify(session, kind = "completed", valid = true) {
    const event = { id: `evt_fixture${++events}`, type: `checkout.session.${kind}`,
      livemode: session.livemode, data: { object: session } };
    const signature = stripe.webhooks.generateTestHeaderString({
      payload: JSON.stringify(event), secret: valid ? process.env.STRIPE_WEBHOOK_SECRET : "wrong",
    });
    return webhook(request(event, { "stripe-signature": signature }));
  }
  const customer = { firstName: "Test", lastName: "Fictif", email: "test@example.invalid",
    street: "1 rue Test", postalCode: "67000", city: "Strasbourg", phone: "0100000000" };
  const products = await getPublicProducts();
  const hidden = (await getAllProducts()).filter(isQuarantined);
  const p = products[0];
  const items = [{ productId: p.id, quantity: 1 }];
  const cart = { items, shipping: { methodId: "colissimo", customer }, conditionsAcceptees: true };
  await t.test("unverified goods, blocked direct links and invalid carts", async () => {
    assert.ok(products.length > 0 && products.every((row) => row.availabilityOnRequest && !row.isPurchasable && !row.stock));
    assert.ok(hidden.length);
    for (const product of hidden) assert.equal(await getPublicCatalogProductBySlug(product.slug), undefined);
    assert.equal((await checkout(request(cart))).status, 503);
    assert.equal((await checkout(request({ ...cart, conditionsAcceptees: false }))).status, 400);
    for (const quantity of [-1, 0, "2", 1.5, 51]) {
      assert.equal((await checkout(request({ ...cart, items: [{ productId: p.id, quantity }] }))).status, 400);
    }
    assert.equal(sessions.size, 0);
  });
  await t.test("simultaneous availability requests persist only once", async () => {
    const body = { productId: p.id, customerName: "Test", customerEmail: customer.email, message: "Disponible ?" };
    const results = await Promise.all([message(request(body)), message(request(body))]);
    assert.deepEqual(results.map(r => r.status), [200, 200]);
    const rows = await readProductMessages();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].productPrice, p.price);
    assert.equal(sessions.size, 0);
  });
  await t.test("product alerts use the support inbox independently of checkout", async (t) => {
    const [saved] = await readProductMessages();
    const env = { ...process.env };
    try {
      Object.assign(process.env, {
        NODE_ENV: "production", VERCEL_ENV: "preview", MAXI_EMAILS_ENABLED: "true",
        MAXI_ORDER_NOTIFICATION_EMAIL: "", EMAIL_REPLY_TO: "other@example.invalid",
      });
      assert.equal(productAlertStatus(), "hors-production");
      await notifyProductRequest(saved);
      process.env.VERCEL_ENV = "production";
      process.env.MAXI_EMAILS_ENABLED = "false";
      await notifyProductRequest(saved);
      assert.equal(requestAlerts.length, 0);
      process.env.MAXI_EMAILS_ENABLED = "true";
      assert.equal(getEmailSettings().notificationTo, "");
      assert.equal(productAlertStatus(), "configurees");
      const body = {
        productId: p.id, productName: "Titre injecté", customerName: "NomPrive",
        customerEmail: "demande+client@example.invalid", message: "Taille ?\n<img src=x> & couleurs",
        to: "other@example.invalid", replyTo: "someone@example.invalid",
      };
      for (const customerEmail of ["client@example.invalid\r\nBcc: other@example.invalid",
        "a@example.invalid,b@example.invalid", "client@example.invalid?cc=other"]) {
        assert.equal((await message(request({ ...body, customerEmail }))).status, 400);
      }
      const results = await Promise.all([message(request(body)), message(request(body))]);
      for (const res of results) {
        assert.equal(res.status, 200);
        assert.equal((await res.json()).directContact, undefined);
      }
      const row = (await readProductMessages()).find(m => m.customerEmail === body.customerEmail);
      assert.ok(row);
      assert.equal(requestAlerts.length, 1);
      const {key, data} = requestAlerts[0];
      assert.equal(key, "demande-produit/" + row.id);
      assert.deepEqual(data.to, ["contact@maxitrouvaille.fr"]);
      assert.equal(data.reply_to, body.customerEmail);
      assert.match(data.subject, /^Maxi Trouvaille – Demande produit [A-F0-9]{8}$/);
      assert.ok(data.text.includes(row.productName));
      assert.ok(data.text.includes(body.customerEmail));
      assert.match(data.html, /Taille \?<br>&lt;img src=x&gt; &amp; couleurs/);
      assert.doesNotMatch(data.html, /<img|\/admin\/messages/);
      for (const field of [body.customerName, body.to, body.replyTo, body.productName]) {
        assert.ok(!JSON.stringify(data).includes(field));
      }
      process.env.MAXI_ORDER_NOTIFICATION_EMAIL = "merchant@example.invalid";
      const refused = await message(request({ ...body, message:"Deuxième demande" }));
      assert.equal(refused.status, 200);
      assert.equal((await refused.json()).directContact, true);
      assert.notEqual(requestAlerts[1].data.subject, data.subject);
      assert.deepEqual(requestAlerts[1].data.to, data.to);
      const incidents = await sql`SELECT kind, reason FROM email_incidents WHERE kind = 'demande-produit'`;
      assert.equal(incidents.length, 1);
      assert.equal(incidents[0].reason, "reponse_503");
      assert.equal((await readProductMessages()).length, 3);
      await t.test("seasonal quotes are approved references, never cart lines", async () => {
        const { seasonalQuotes, quoteProduct } = load("../src/lib/seasonal-quotes");
        const quote = { ...body, productId: quoteProduct(seasonalQuotes[0]).id,
          productUrl: "https://example.invalid/", productPrice: 8900 };
        for (const postalCode of [undefined, "", "1234", 67000, "00000", "97100", "67000\nAutre"]) {
          assert.equal((await message(request({ ...quote, postalCode }))).status, 400);
        }
        assert.equal((await message(request({ ...quote, postalCode: "67000", country: "DE" }))).status, 400);
        assert.equal((await message(request({ ...quote, productId: "devis-inconnu", postalCode: "67000" }))).status, 404);
        assert.equal((await message(request({ ...quote, postalCode: "67000", message: "x".repeat(2000) }))).status, 400);
        assert.equal((await readProductMessages()).length, 3);
        assert.equal(requestAlerts.length, 2);
        for (const [index, item] of seasonalQuotes.entries()) {
          const productId = quoteProduct(item).id;
          const postalCode = ["67000", "01000", "20000"][index];
          const data = { ...quote, productId, postalCode };
          const responses = await Promise.all([message(request(data)), message(request(data))]);
          for (const res of responses) {
            assert.equal(res.status, 200);
            assert.equal((await res.json()).directContact, undefined);
          }
          const rows = (await readProductMessages()).filter(m => m.productId === productId);
          assert.equal(rows.length, 1);
          assert.equal(rows[0].productName, quoteProduct(item).name);
          assert.equal(rows[0].productPrice, 0);
          assert.equal(rows[0].productUrl, "https://maxitrouvaille.fr/demande-prix/" + item.slug);
          assert.ok(rows[0].message.includes(postalCode));
          const outgoing = requestAlerts.at(-1).data;
          assert.equal(requestAlerts.length, 3 + index);
          assert.deepEqual(outgoing.to, ["contact@maxitrouvaille.fr"]);
          assert.equal(outgoing.reply_to, body.customerEmail);
          assert.ok(outgoing.text.includes(item.reference) && outgoing.text.includes(postalCode));
          assert.ok(!outgoing.text.includes(quote.productName));
          assert.ok(!products.some(item => item.id === productId));
          const attempt = await checkout(request({ ...cart, items: [{ productId, quantity: 1 }] }));
          assert.ok(!attempt.ok);
        }
        assert.equal(sessions.size, 0);
        assert.equal((await readDropshippingOrders()).length, 0);
      });
      await t.test("catalog enquiries can include an optional shipping postcode", async () => {
        const question = { ...body, customerName: "Visiteur", message: "Prix livré ?" };
        assert.equal((await message(request({ ...question, postalCode: "97400" }))).status, 400);
        assert.equal((await message(request({ ...question, postalCode: "68000" }))).status, 200);
        assert.ok(requestAlerts.at(-1).data.text.includes("68000"));
        assert.equal(sessions.size, 0);
      });
    } finally {
      for (const key of ["NODE_ENV", "VERCEL_ENV", "MAXI_EMAILS_ENABLED", "MAXI_ORDER_NOTIFICATION_EMAIL", "EMAIL_REPLY_TO"]) {
        if (env[key] === undefined) delete process.env[key];
        else process.env[key] = env[key];
      }
    }
  });
  process.env.MAXI_VERIFIED_STOCK = JSON.stringify({ [p.slug]: 1, [hidden[0].slug]: 2 });
  await t.test("missing merchant notification configuration blocks live checkout", async () => {
    assert.equal((await checkout(request(cart))).status, 503);
    assert.equal(sessions.size, 0);
  });
  process.env.MAXI_EMAILS_ENABLED = "true";
  await t.test("order storage failure rolls back the reservation and expires the link", async () => {
    await committedUnits(true);
    await sql`ALTER TABLE dropshipping_orders ADD CONSTRAINT fixture_failure CHECK (false)`;
    try {
      const result = await checkout(request(cart));
      assert.equal(result.status, 503);
      assert.equal((await result.json()).url, undefined);
      assert.equal(expired.length, 1);
      assert.equal((await committedUnits(true)).size, 0);
    } finally {
      await sql`ALTER TABLE dropshipping_orders DROP CONSTRAINT fixture_failure`;
      expired.length = 0;
    }
  });
  await t.test("last unit, no leaked payment link and release only after signed expiry", async () => {
    assert.equal((await getPublicCatalogProductBySlug(p.slug)).stock, 1);
    assert.equal((await checkout(request({ ...cart, items: [{ productId: hidden[0].id, quantity: 1 }] }))).status, 409);
    const results = await Promise.all([checkout(request(cart)), checkout(request(cart))]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    assert.equal((await results.find(r => r.status === 409).json()).url, undefined);
    assert.equal(expired.length, 1);
    const rows = await readDropshippingOrders();
    assert.equal(rows.length, 1);
    const session = sessions.get(rows[0].stripeSessionId);
    assert.ok(session && !expired.includes(session.id));
    assert.equal((await committedUnits(true)).get(p.id), 1);
    assert.equal((await getPublicCatalogProductBySlug(p.slug)).availabilityOnRequest, true);
    session.status = "expired";
    assert.equal((await notify(session, "expired", false)).status, 400);
    assert.equal((await committedUnits(true)).get(p.id), 1);
    assert.equal((await notify(session, "expired")).status, 200);
    assert.equal((await committedUnits(true)).size, 0);
  });
  await t.test("unpaid, bad amount, missing record, six paid notifications and late expiry", async () => {
    const response = await checkout(request(cart));
    assert.equal(response.status, 200);
    const id = (await response.json()).url.split("/").pop();
    const cookie = response.headers.get("set-cookie").split(";")[0];
    assert.equal(cookie, "mt_checkout_session=" + id);
    const session = sessions.get(id);
    assert.equal((await notify(session)).status, 200);
    assert.equal(await findPaidOrderBySession(id), null);
    Object.assign(session, { payment_status: "paid", status: "complete" });
    assert.equal((await notify({ ...session, amount_total: 1 })).status, 503);
    assert.equal((await notify({ ...session, id: "cs_live_unregistered" })).status, 503);
    assert.equal(emails.length, 0);
    const body = { action: "status", sessionId: id, items };
    assert.equal((await status(request(body))).status, 202);
    const deliveries = await Promise.all(Array.from({ length: 6 }, () => notify(session)));
    assert.ok(deliveries.every(r => r.status === 200));
    const paid = await findPaidOrderBySession(id);
    assert.equal(paid.stockDecrementStatus, "done");
    assert.ok(paid.confirmationEmailSentAt);
    await assert.rejects(updateDropshippingOrder(paid.id, { status: "expedie" }), /invalid_order_transition/);
    assert.equal(paid.soldTotalCents + paid.shippingPriceCents, session.amount_total);
    assert.deepEqual(emails.sort(), ["alerte-commercant/" + paid.orderNumber, "confirmation-client/" + paid.orderNumber]);
    assert.equal((await notify({ ...session, payment_status: "unpaid", status: "expired" }, "expired")).status, 200);
    assert.equal((await committedUnits(true)).get(p.id), 1);
    assert.deepEqual(await (await status(request(body))).json(), { status: "confirmed", clearCart: false });
    assert.deepEqual(await (await status(request(body, { cookie }))).json(), { status: "confirmed", clearCart: true });
    const effects = await sql`SELECT state FROM maxi_order_effects WHERE session_id = ${id}`;
    assert.equal(effects.length, 2);
    assert.ok(effects.every(row => row.state === "done"));
  });
  await t.test("older paid orders without an outbox never trigger re-sending", async () => {
    const [existing] = (await readDropshippingOrders()).filter(o => o.paymentStatus === "paid");
    const id = "cs_live_legacy";
    const old = { ...existing, id: "legacy", stripeSessionId: id, stockDecrementStatus: "failed" };
    delete old.confirmationEmailSentAt;
    await sql`INSERT INTO dropshipping_orders (id, stripe_session_id, data)
      VALUES ('legacy', ${id}, ${sql.json(old)})`;
    assert.equal((await notify({ ...sessions.get(existing.stripeSessionId), id })).status, 200);
    assert.equal(emails.length, 2);
    assert.equal((await committedUnits(true)).get(p.id), 1);
    assert.equal((await findPaidOrderBySession(id)).stockDecrementStatus, "failed");
  });
  await t.test("test payments never consume live capacity or send emails", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_" + "fixture".repeat(6);
    const response = await checkout(request(cart));
    assert.equal(response.status, 200);
    const id = (await response.json()).url.split("/").pop();
    const session = sessions.get(id);
    Object.assign(session, { payment_status: "paid", status: "complete" });
    assert.equal((await notify(session)).status, 200);
    assert.equal((await committedUnits(false)).get(p.id), 1);
    assert.equal((await committedUnits(true)).get(p.id), 1);
    assert.equal(emails.length, 2);
  });
});
