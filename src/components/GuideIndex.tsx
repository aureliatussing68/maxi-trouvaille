import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Backpack, Laptop, PackageOpen } from "lucide-react";
import { buyingGuides } from "@/lib/buying-guides";
import type { GuideId } from "@/lib/guide-offers";
import type { PublicProduct } from "@/lib/public-product";

const subjects = {
  rangement: { slug: "bocaux-hermetiques-gradues-conservation", icon: PackageOpen, action: "Mesurer la place disponible" },
  bureau: { slug: "support-pc-portable-pliant-aluminium-ajustable", icon: Laptop, action: "Vérifier mon installation" },
  sorties: { slug: "gourde-isotherme-inox-304-paille", icon: Backpack, action: "Estimer le poids de mon sac" },
};

export function relatedProduct(products: PublicProduct[], guide: GuideId) {
  return products.find((item) => item.slug === subjects[guide].slug && item.isPublic && !item.affiliateOffer);
}

export function GuideIndex({ products, home = false }: { products: PublicProduct[]; home?: boolean }) {
  return (
    <section className="container-page py-8 sm:py-11" aria-label="Guides d’achat">
      {home && (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal">Guides d’achat</p>
            <h2 className="mt-2 text-[26px] font-black leading-tight sm:text-3xl">Avant de choisir, prenez vos mesures</h2>
          </div>
          <Link className="focus-ring inline-flex min-h-11 items-center gap-2 text-sm font-bold text-teal hover:underline" href="/guides-achat">
            Tous les guides <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        {buyingGuides.map((guide) => {
          const product = relatedProduct(products, guide.slug);
          const { icon: Icon, action } = subjects[guide.slug];
          return (
            <Link key={guide.slug} href={`/guides-achat/${guide.slug}`}
              className="focus-ring group flex flex-col overflow-hidden rounded-lg border border-line bg-paper transition hover:border-teal hover:shadow-md">
              <div className="flex items-center justify-between gap-3 bg-[#f7f4ee] px-5 py-4">
                <span className="flex items-center gap-2 text-sm font-bold text-teal">
                  <Icon size={20} aria-hidden="true" />{guide.category}
                </span>
                {product && <Image width={104} height={104} src={product.image} alt=""
                  className="size-24 rounded-md bg-paper object-contain sm:size-28" />}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl font-black leading-tight group-hover:text-teal">{guide.title}</h3>
                {!home && <p className="mt-3 text-sm leading-6 text-muted">{guide.lead}</p>}
                <span className="mt-auto flex items-center justify-between gap-2 pt-5 text-sm font-bold">
                  {action}
                  <ArrowRight size={26} className="shrink-0 rounded-full bg-brand p-1" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
