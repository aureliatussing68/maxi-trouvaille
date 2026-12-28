import "server-only";
import { makeReader } from "./awin-feed.mjs";

const read = makeReader();

export function merchantOffers() {
  // Une préversion ou une installation sans autorisation ne doit contacter aucun annonceur.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return Promise.resolve([]);
  return read(process.env.AWIN_PUBLISHER_TOKEN?.trim() ?? "", process.env.AWIN_APPROVED_OFFERS ?? "");
}
