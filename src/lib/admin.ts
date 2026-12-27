import { headers } from "next/headers";
import { adminAccessMode, hasAdminAccess } from "@/lib/admin-auth";

// Revérifier la requête au plus près des données, y compris dans les pages
// publiques qui peuvent afficher des commandes ou des aperçus administratifs.
export async function isAdminModeEnabled() {
  if (adminAccessMode() === "disabled") return false;
  return hasAdminAccess(await headers());
}
