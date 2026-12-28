import { makeReader, readDeals } from "../src/lib/awin-feed.mjs";

// Aucune requête réseau. Le lien synthétique de ce test n'est jamais suivi.
let checks = 0;
const check = (condition, name) => {
  if (!condition) throw new Error(name);
  checks++;
};
const trackedFixture = "https://www.awin1.com/pclick.php?p=999999999999999999999&a=3201758&m=83047";
const sample = {
  advertiserIds: ["83047"], locale: "fr_FR", trackingLink: trackedFixture,
  product: {
    link: "https://japannext.fr/products/ecran-pc-bureautique-23-8-wqhd",
    mpn: "JN-IPS238Q", price: "145.00 EUR", availability: "IN_STOCK", condition: "NEW",
  },
};
const ok = results => ({ ok: true, json: async () => ({ results }) });
const token = "dummy-private-token";
const emptyWait = async () => {};
const calls = [];
async function simulate(rows = [sample], status = "ACTIVE", enabled = "ips238q", credential = token) {
  calls.length = 0;
  return readDeals(credential, enabled, async (url, options) => {
    calls.push({url, options});
    if (url.includes("/advertisers?")) {
      return ok([{ id: "83047", type: "ADVERTISER", partnership: { status } }]);
    }
    return ok(rows);
  }, emptyWait);
}

const good = await simulate();
check(calls.length === 2, "Un contrôle et une recherche");
check(calls.every(({url, options}) => url.startsWith("https://api.awin.com/public/v1/publishers/3201758/") &&
  !url.includes(token) && options.headers.Authorization === "Bearer " + token &&
  options.redirect === "error" && options.cache === "no-store" && options.method === "GET"),
"Jeton limité à l’en-tête HTTPS du serveur");
check(calls[0].url.includes("partnershipStatus=ACTIVE") && calls[1].url.includes("advertiserIds=83047") &&
  calls[1].url.includes("locale=fr_FR") && calls[1].url.includes("mpn=JN-IPS238Q"), "Paramètres");
check(good.length === 1 && good[0].href === trackedFixture && good[0].cents === 14500, "Offre acceptée");
check(!JSON.stringify(good).includes(token) && !JSON.stringify(good).includes(sample.product.link), "Projection publique");
check(!(await simulate([], "ACTIVE", "ips238q", "")).length && !calls.length, "Sans jeton");
check(!(await simulate([], "ACTIVE", "")).length && !calls.length, "Sans sélection");
check(!(await simulate([], "ACTIVE", "autre")).length && !calls.length, "Référence inconnue");
for (const status of ["PENDING", "SUSPENDED", "DECLINED", "CLOSED"]) {
  check(!(await simulate([sample], status)).length && calls.length === 1, status);
}
check(!(await simulate([sample], "ACTIVE", "vertical20471")).length && calls.length === 1, "Autre marchand");
check(!(await simulate([sample, sample])).length, "Résultat ambigu");
for (const bad of [
  {joinUrl: "https://ui.awin.com/"}, {locale:"en_GB"}, {advertiserIds:["128037"]},
  {trackingLink:undefined}, {trackingLink:sample.product.link},
  {trackingLink:trackedFixture.replace("3201758", "23")}, {trackingLink:trackedFixture.replace("83047", "24")},
  {trackingLink:trackedFixture.replace("awin1.com", "awin1.com.example.org")},
  {trackingLink:trackedFixture + "&extra=1"}, {trackingLink:trackedFixture + "#suffix"},
]) {
  check(!(await simulate([{...sample,...bad}])).length, "Lien ou programme non conforme");
}
for (const bad of [
  {link:sample.product.link + "?other=1"}, {mpn:"autre"}, {availability:"OUT_OF_STOCK"},
  {availability:"PREORDER"}, {condition:"USED"}, {price:"145.01 EUR"}, {price:"14.25 USD"},
  {price:"0.00 EUR"}, {price:"145 EUR"}, {price:"1.239 EUR"}, {price:23}, {price:null},
]) {
  check(!(await simulate([{...sample,product:{...sample.product,...bad}}])).length, "Article non conforme");
}
for (const fail of [
  async () => ({ok:false,status:429}),
  async () => { throw new Error("timeout"); },
  async () => ok(null),
]) {
  check(!(await readDeals(token, "ips238q", fail, emptyWait)).length, "Indisponibilité");
}
let time = 0;
let reads = 0;
const reader = makeReader(async () => ++reads === 1 ? good : [], () => time);
const [one,two] = await Promise.all([reader(token,"ips238q"),reader(token,"ips238q")]);
check(reads === 1 && one.length === 1 && two.length === 1, "Demandes simultanées");
time = 899999;
check((await reader(token,"ips238q")).length === 1 && reads === 1, "Cache court");
check(!(await reader("", "ips238q")).length && !(await reader(token,"")).length, "Arrêt même avec cache");
time++;
check(!(await reader(token,"ips238q")).length && reads === 2, "Expiration sans prolongation");
check(!(await reader(token,"revodok8")).length && reads === 3, "Changement de sélection");
console.log(checks + " contrôles du flux Awin réussis.");
