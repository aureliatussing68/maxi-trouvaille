import { test } from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const load = createRequire(import.meta.url);
const { shopTerms, findQuotes, productMatches, findGuides } = load("../src/lib/shop-search");

test("les mots dans le désordre, accents, pluriels et traits d’union fonctionnent", () => {
  const product = { name: "Support PC portable pliant", categoryId: "dropshipping-high-tech",
    shortDescription: "", description: "", features: ["Câble USB-C"], supplierSku: "SECRET14" };
  for (const q of ["support portable", "portable SUPPORT", "cable usb c", "câbles", "support high tech", "USB-C"]) {
    assert.equal(productMatches(product, shopTerms(q)), true, q);
  }
  for (const q of ["support pantalon", "SECRET14", "03568", "DDR4"]) {
    assert.equal(productMatches(product, shopTerms(q)), false, q);
  }
  assert.equal(productMatches({...product, features:["USB classique"]}, shopTerms("usb-c")), false);
});

test("les demandes de prix sont séparées des achats directs", () => {
  const quotes = (query, category = "all", filter = "all") =>
    findQuotes(shopTerms(query), category, filter).map(item => item.slug);
  for (const q of ["03568", "amio03568", "AMIO-03568", "organiseur coffre", "organisateur de coffre"]) {
    assert.deepEqual(quotes(q), ["amio-03568"], q);
  }
  for (const q of ["taies d’oreiller", "50x70 cm", "70 × 50", "PD25833", "amboise 25833"]) {
    assert.deepEqual(quotes(q), ["amboise-pd25833"], q);
  }
  for (const q of ["PRH090220X120", "Ribiland 220 x 120", "housse table"]) {
    assert.deepEqual(quotes(q), ["ribiland-prh090220x120"], q);
  }
  assert.deepEqual(quotes("03568", "dropshipping-maison"), []);
  assert.deepEqual(quotes("taies", "dropshipping-auto-moto"), []);
  assert.deepEqual(quotes("", "all", "available"), []);
  assert.deepEqual(quotes("", "all", "promotion"), []);
  assert.equal(quotes("", "all", "quotes").length, 3);
  assert.deepEqual(quotes("organisateur 60 L"), []);
});

test("une recherche ciblée peut aussi proposer un guide pertinent", () => {
  for (const [q, guide] of [["support portable", "bureau"], ["boite rangement", "rangement"], ["gourde inox", "sorties"]]) {
    assert.deepEqual(findGuides(shopTerms(q)).map(item => item.slug), [guide]);
  }
  for (const q of ["", "DDR4", "PRH090220X120"]) assert.deepEqual(findGuides(shopTerms(q)), []);
});
