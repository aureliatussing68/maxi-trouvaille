// Éditeur Maxi Trouvaille. Le jeton reste sur le serveur et ne figure jamais dans une URL.
const publisher = "3201758";
const endpoint = "https://api.awin.com/public/v1/publishers/" + publisher + "/";

// Sélection éditoriale. Seuls les identifiants explicitement activés côté serveur
// sont interrogés. Un prix supérieur au plafond suspend le bouton d'achat.
const candidates = [
  {
    key: "ips238q", merchant: "83047", seller: "JAPANNEXT", mpn: "JN-IPS238Q",
    title: "Écran 23,8 pouces WQHD JN-IPS238Q", note: "Pour travailler sur deux documents côte à côte. Prévoyez 54,1 cm de largeur et une sortie HDMI ou DisplayPort.",
    url: "https://japannext.fr/products/ecran-pc-bureautique-23-8-wqhd", max: 14500,
  },
  {
    key: "revodok8", merchant: "128037", seller: "UGREEN", text: "Revodok Pro 8",
    title: "Hub USB-C Revodok Pro 8 en 1", note: "Pour relier un écran HDMI et vos accessoires. Vérifiez que le port USB-C de votre portable transmet la vidéo.",
    url: "https://fr.ugreen.com/products/revodok-8in1-hub-usb-c-hdmi-4k60hz-10gbps-pd100w", max: 2699,
  },
  {
    key: "vertical20471", merchant: "128037", seller: "UGREEN", text: "UGREEN Support Ordinateur Vertical",
    title: "Support vertical 20471", note: "Pour libérer le bureau en rangeant le portable fermé. Mesurez son épaisseur avec la coque, entre 12 et 26 mm.",
    url: "https://fr.ugreen.com/products/20471", max: 2099,
  },
  {
    key: "ips2152", merchant: "83047", seller: "JAPANNEXT", mpn: "JN-IPS2152FHDR-T",
    title: "Écran tactile Full HD 21,5 pouces JN-IPS2152FHDR-T", note: "Pour un poste Windows compact. Pour utiliser le tactile, prévoyez aussi une liaison USB.",
    url: "https://japannext.fr/products/ecran-pc-bureautique-21-5-fhd-tactile-hub-usb-kvm", max: 22900,
  },
];

function tracked(link, merchant) {
  // Accepter uniquement le lien produit officiel renvoyé par Awin. Ne pas le reconstruire.
  if (typeof link !== "string" || !/^https:\/\/www\.awin1\.com\/pclick\.php\?[amp]=[1-9]\d{0,24}(&[amp]=[1-9]\d{0,24}){2}$/.test(link)) return false;
  const fields = link.split("?")[1].split("&");
  return fields.includes("a=" + publisher) && fields.includes("m=" + merchant)
    && fields.some(field => field.startsWith("p="));
}

function pick(item, rows) {
  if (!Array.isArray(rows)) return [];
  const exact = rows.filter(row => row?.locale === "fr_FR" &&
    Array.isArray(row.advertiserIds) && row.advertiserIds.includes(item.merchant) &&
    row.product?.link === item.url &&
    (!item.mpn || row.product.mpn === item.mpn));
  if (exact.length !== 1) return [];
  const { product, trackingLink, joinUrl } = exact[0];
  if (joinUrl || !tracked(trackingLink, item.merchant) ||
      product.availability !== "IN_STOCK" || product.condition !== "NEW" ||
      typeof product.price !== "string") return [];
  const price = /^(\d{1,5})\.(\d{2}) EUR$/.exec(product.price);
  if (!price) return [];
  const cents = Number(price[1]) * 100 + Number(price[2]);
  if (cents < 1 || cents > item.max) return [];
  return [{ key: item.key, seller: item.seller, title: item.title,
    note: item.note, cents, href: trackingLink, guide: "bureau" }];
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function readDeals(token, enabled, request = fetch, wait = pause) {
  if (!token || !enabled) return [];
  const selected = new Set(enabled.split(",").map(key => key.trim()));
  const items = candidates.filter(item => selected.has(item.key));
  if (!items.length) return [];
  const signal = AbortSignal.timeout(4200);
  async function get(path) {
    const response = await request(endpoint + path, {
      method: "GET", signal, cache: "no-store", redirect: "error",
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (!response.ok) throw new Error("Flux indisponible");
    return response.json();
  }
  try {
    const page = await get("advertisers?partnershipStatus=ACTIVE&limit=1000&offset=0");
    if (!Array.isArray(page?.results)) return [];
    const active = new Set(page.results.filter(row => row?.type === "ADVERTISER"
      && row.partnership?.status === "ACTIVE").map(row => row.id));
    const offers = [];
    for (const item of items) {
      if (!active.has(item.merchant)) continue;
      await wait(260);
      const query = item.mpn ? "mpn=" + encodeURIComponent(item.mpn) : "text=" + encodeURIComponent(item.text);
      const products = await get("products?locale=fr_FR&limit=100&advertiserIds=" + item.merchant + "&" + query);
      const [offer] = pick(item, products?.results);
      if (offer && !offers.some(other => other.href === offer.href)) offers.push(offer);
    }
    return offers;
  } catch {
    // Refus, limite API, réponse incomplète ou délai dépassé. Aucun lien brut de repli.
    return [];
  }
}

// Cache en mémoire par instance. Aucune réponse API complète ni donnée d'identification
// dans le cache. Une panne après expiration ne prolonge pas les anciennes offres.
export function makeReader(read = readDeals, now = Date.now) {
  let last;
  return async (token, enabled) => {
    if (!token || !enabled) return [];
    if (!last || last.enabled !== enabled || now() >= last.until) {
      last = { enabled, until: now() + 15 * 60 * 1000, result: read(token, enabled).catch(() => []) };
    }
    return last.result;
  };
}
