import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { MerchantOffers } from "@/components/MerchantOffers";
import { merchantOffers } from "@/lib/merchant-offers";
import { GuideCalculator } from "@/components/GuideCalculator";
import { relatedProduct } from "@/components/GuideIndex";
import { buyingGuides } from "@/lib/buying-guides";
import { getPublicProducts } from "@/lib/catalog-server";
import { guideOffers } from "@/lib/guide-offers";
import { getDisplayProductName } from "@/lib/product-display";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const measurementAdvice = {
  rangement: "Vérifiez les dimensions extérieures de chaque bocal avec son couvercle.",
  bureau: "Vérifiez la profondeur du support déplié à l’angle que vous utiliserez.",
  sorties: "Vérifiez le poids à vide avec bouchon, la capacité et le diamètre maximal de la gourde.",
};

async function readGuide(params: Props["params"]) {
  const { slug } = await params;
  return buyingGuides.find((guide) => guide.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await readGuide(params);
  return { title: guide.title, description: guide.lead, alternates: { canonical: `/guides-achat/${guide.slug}` } };
}

export default async function Guide({ params }: Props) {
  const guide = await readGuide(params);
  const [products, deals] = await Promise.all([
    getPublicProducts(), guide.slug === "bureau" ? merchantOffers() : Promise.resolve([]),
  ]);
  const links = guideOffers(guide.slug).filter(link => !deals.some(deal => deal.href === link.href));
  const product = relatedProduct(products, guide.slug);
  return (
    <article className="container-page py-7 sm:py-11">
      <Link href="/guides-achat" className="focus-ring inline-flex min-h-11 items-center gap-2 text-sm font-bold text-teal hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Tous les guides
      </Link>
      <header className="mb-7 mt-4 max-w-3xl">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-teal">{guide.category}</p>
        <h1 className="text-balance text-3xl font-black leading-[1.1] sm:text-5xl">{guide.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted">{guide.lead}</p>
      </header>
      <MerchantOffers deals={deals} />
      {links.length > 0 && (
        <section className="mb-7 rounded-lg border border-line bg-paper p-5">
          <h2 className="text-xl font-bold">Offres des marchands · Liens affiliés</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
            Ces liens passent par Awin. Maxi Trouvaille peut toucher une commission si vous achetez.
            Vérifiez le prix livré et les retours sur le site du marchand, où vous passez et payez votre commande.
          </p>
          <ul className="mt-3 grid gap-2">
            {links.map((link) => <li key={link.href}>
              <a className="focus-ring inline-flex min-h-11 items-center gap-2 font-bold text-teal underline"
                href={link.href} rel="sponsored nofollow noopener noreferrer">
                Acheter {link.title} chez {link.name} <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </li>)}
          </ul>
        </section>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <div className="min-w-0">
          <ol className="grid gap-6 border-t border-line pt-6">
            {guide.steps.map((item, index) => (
              <li key={item.title} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-black" aria-hidden="true">{index + 1}</span>
                <div>
                  <h2 className="text-xl font-bold">{item.title}</h2>
                  <p className="mt-1.5 leading-7 text-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <section className="mt-7 rounded-lg border border-[#c2e6df] bg-[#eef8f6] p-5">
            <h2 className="font-bold text-teal">Un exemple en chiffres</h2>
            <p className="mt-1.5 leading-7">{guide.example}</p>
          </section>
        </div>
        <aside className="min-w-0">
          <GuideCalculator slug={guide.slug} />
          <h2 className="mb-3 mt-6 text-lg font-bold">Avant l’achat</h2>
          <ul className="grid gap-2 text-sm leading-6">
            {guide.checklist.map((line) => <li className="flex items-center gap-2" key={line}>
              <Check size={17} className="shrink-0 text-teal" aria-hidden="true" />{line}
            </li>)}
          </ul>
          <p className="mt-3 text-sm leading-6 text-muted">{measurementAdvice[guide.slug]}</p>
        </aside>
      </div>
      {product && (
        <div className="mt-10 border-t border-line pt-6">
          <h2 className="text-lg font-bold">Dans la boutique Maxi Trouvaille</h2>
          <Link href={`/produit/${product.slug}`} className="focus-ring mt-3 inline-flex items-center gap-4 rounded-md text-sm font-bold hover:text-teal">
            <Image src={product.image} alt="" width={76} height={76} className="size-20 rounded-md object-contain" />
            <span>{getDisplayProductName(product)}
              <span className="mt-1 block font-medium text-teal">{product.availabilityOnRequest ? "Sur demande, sans paiement" : "Consulter la fiche"}</span>
            </span>
          </Link>
        </div>
      )}
      {!product && links.length === 0 && deals.length === 0 && (
        <div className="mt-10 border-t border-line pt-6">
          <Link href="/contact" className="focus-ring inline-flex min-h-11 items-center gap-2 font-bold text-teal underline">
            Nous contacter pour vérifier les mesures
          </Link>
        </div>
      )}
    </article>
  );
}
