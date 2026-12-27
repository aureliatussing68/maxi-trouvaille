import { test } from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const load = createRequire(import.meta.url);
const { affiliateLink, reservedForPartner } = load("../src/lib/affiliate-offers");
const { pausedListings } = load("../src/lib/paused-listings");
const { isQuarantined, approvedUnits } = load("../src/lib/sale-policy");

const source = "https://fr.aliexpress.com/item/1111111111111.html";
const item = { slug: "fiche-test", dropshipping: { supplierUrl: source, enabled: true } };
const url = "https://www.awin1.com/cread.php?awinmid=26009&awinaffid=111111&ued=" + encodeURIComponent(source);
const offer = { slug: item.slug, expiresAt: "2027-01-01T00:00:00.000Z", url };
const config = { publisherId: "111111", offers: [offer] };
const now = Date.UTC(2026, 11, 27);
test("le lien concerne le bon compte, le bon article et le programme français", () => {
  assert.equal(affiliateLink(item, config, now), url);
  assert.equal(affiliateLink(item, { ...config, publisherId: "" }, now), undefined);
  assert.equal(affiliateLink(item, { ...config, publisherId: "111112" }, now), undefined);
  assert.equal(affiliateLink(item, { ...config, offers: [offer, offer] }, now), undefined);
  assert.equal(affiliateLink({ ...item, slug: "autre" }, config, now), undefined);
  assert.equal(affiliateLink(item, config, Date.parse(offer.expiresAt)), undefined);
  assert.ok(reservedForPartner(item.slug, config));
});
test("pas de lien brut, de destination modifiée ou de données personnelles", () => {
  for (const bad of [source, url.replace("https:", "http:"), url.replace(".com/", ".com.example.org/"),
    url.replace("26009", "1"), url.replace("1111111111111", "1111111111112"),
    url + "&ued=" + encodeURIComponent(source), url + "&email=test", url + "#x",
    url.replace("www.awin1.com", "www.awin1.com@example.org")]) {
    assert.equal(affiliateLink(item, { ...config, offers: [{ ...offer, url: bad }] }, now), undefined);
  }
});
test("les RAM suspendues restent hors boutique même si un ancien plafond existe", () => {
  for (const slug of ["barrettes-ram-ddr4-cusu-16-32-go", "memoire-ram-ddr4-3200-bureau"]) {
    assert.ok(pausedListings.has(slug));
    assert.ok(isQuarantined({ slug }));
    assert.equal(approvedUnits({ ...item, slug, stock: 5 }), 0);
  }
});
