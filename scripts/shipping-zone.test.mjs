// Node 22+ avec tsx/cjs. Aucune clé, base de données ou requête externe.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const load = createRequire(import.meta.url);
const { validateShippingSelection } = load("../src/lib/shipping");
const { POST } = load("../src/app/api/checkout/route");

function address(postalCode, country) {
  return {
    methodId: "colissimo",
    customer: {
      firstName: "Test", lastName: "Fictif", street: "1 rue Test", postalCode,
      city: "Ville", phone: "0100000000", email: "test@example.invalid", country,
    },
  };
}

test("les codes métropolitains, dont les zéros initiaux et la Corse, conservent le tarif", () => {
  for (const cp of ["01000", "06000", " 08000 ", "20000", "20200", "67000", "75116", "95880"]) {
    const result = validateShippingSelection(address(cp, "FR"), [{}]);
    assert.ok(result.ok, cp);
    assert.equal(result.method.price, 390);
  }
  assert.ok(validateShippingSelection(address("68650"), [{}]).ok);
});

test("le formulaire et l’API refusent une destination hors zone avant tout accès au paiement", async () => {
  const invalid = [
    ...["00000", "96000", "97100", "97400", "97600", "98000", "98714", "98800",
      "99130", "1234", "2A000", "7500X", "750000", 67000].map(cp => address(cp)),
    address("10115", "DE"), address("10001", "US"),
    { ...address("75001"), country: "Belgique" },
    { ...address("10001", "FR"), countryCode: "US" },
  ];
  for (const shipping of invalid) {
    assert.equal(validateShippingSelection(shipping, [{}]).ok, false);
    const response = await POST(new Request("https://example.invalid/api/checkout", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: "fixture", quantity: 1 }], conditionsAcceptees: true, shipping,
      }),
    }));
    assert.equal(response.status, 400);
    if (shipping.customer.postalCode === "98000") {
      assert.match((await response.json()).error, /France métropolitaine/);
    }
  }
});
