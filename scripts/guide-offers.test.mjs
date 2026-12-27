import { test } from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const load = createRequire(import.meta.url);
const { guideOffers } = load("../src/lib/guide-offers");
const { buyingGuides } = load("../src/lib/buying-guides");
function fixture(merchantId, destination) {
  const title = "Exemple hors ligne";
  const trackingLink = "https://www.awin1.com/cread.php?awinmid=" + merchantId + "&awinaffid=123456&ued=" + encodeURIComponent(destination);
  return { guide: "bureau", title, merchantId, destination, trackingLink, expiresAt: "2027-01-01T00:00:00.000Z" };
}
const offer = fixture("128037", "https://fr.ugreen.com/products/exemple");
const now = Date.UTC(2026, 11, 27);
const profile = { publisherId: "123456", approved: ["128037"], placements: [offer] };

test("pas de publicité sans accord individuel et sans compte correspondant", () => {
  for (const { slug } of buyingGuides) assert.deepEqual(guideOffers(slug, { ...profile, approved: [] }, now), []);
  for (const publisherId of ["", "123", "n/a"]) assert.deepEqual(guideOffers("bureau", { ...profile, publisherId }, now), []);
  assert.deepEqual(guideOffers("bureau", profile, Date.parse(offer.expiresAt)), []);
  assert.deepEqual(guideOffers("sorties", profile, now), []);
});
test("les cinq programmes français restent séparés et les doublons sont filtrés", () => {
  for (const [id, host] of [["38644", "www.vitrinemagique.com"], ["121144", "juskys.fr"], ["83047", "japannext.fr"], ["6948", "www.cdiscount.com"], ["128037", "fr.ugreen.com"]]) {
    const row = fixture(id, "https://" + host + "/article");
    const result = guideOffers("bureau", { ...profile, approved: [id], placements: [row, row] }, now);
    assert.equal(result.length, 1);
    assert.equal(result[0].href, row.trackingLink);
    assert.deepEqual(Object.keys(result[0]).sort(), ["href", "name", "title"]);
  }
});
test("refus des substitutions de marchand, d'article et des données de suivi libres", () => {
  const wrong = ["http://fr.ugreen.com/a", "https://fr.ugreen.com.evil.example/a", "https://fr.ugreen.com@evil.example/a",
    "https://juskys.fr/path", "https://fr.ugreen.com/a#tracking", "https://fr.ugreen.com/a?email=client",
    "https://fr.ugreen.com/../redirect", "https://fr.ugreen.com/%2f", "https://fr.ugreen.com/"].map((url) => fixture("128037", url));
  wrong.push({ ...offer, expiresAt: "jamais" }, { ...offer, destination: offer.destination + "2" });
  for (const url of [offer.trackingLink.replace("128037", "121144"), offer.trackingLink.replace("awin1.com","awin1.com.example.org"),
    offer.trackingLink + "&extra=info", offer.trackingLink + "&ued=x", offer.destination])
    wrong.push({ ...offer, trackingLink: url });
  for (const row of wrong) assert.deepEqual(guideOffers("bureau", { ...profile, placements: [row] }, now), []);
});
