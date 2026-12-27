import { NextResponse } from "next/server";
import { getPublicProducts } from "@/lib/catalog-server";
import { isPublicProductPurchasable } from "@/lib/public-product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const products = await getPublicProducts();
  const items = products
    .filter(
      (product) =>
        !product.availabilityOnRequest &&
        isPublicProductPurchasable(product) &&
        product.stock > 0,
    )
    .map(({ id, stock }) => ({ id, stock }));

  // Ces références doivent rester visibles dans les paniers existants,
  // sans jamais être incluses dans la liste des articles payables.
  const onRequestIds = products
    .filter((product) => product.availabilityOnRequest)
    .map(({ id }) => id);

  return NextResponse.json(
    { items, onRequestIds },
    { headers: { "Cache-Control": "no-store" } },
  );
}
