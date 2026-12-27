import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProductMessageForm } from "@/components/ProductMessageForm";
import { quoteProduct, seasonalQuote } from "@/lib/seasonal-quotes";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = seasonalQuote((await params).slug);
  return { title: item ? `Prix livré · ${item.name} ${item.reference}` : "Demande de prix",
    robots: { index: false, follow: true } };
}

export default async function QuotePage({ params }: Props) {
  const item = seasonalQuote((await params).slug);
  if (!item) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="container-page pb-4 pt-5">
        <Link className="focus-ring inline-flex min-h-11 items-center gap-2 text-sm font-bold text-teal hover:underline"
          href="/nouveautes#selection-saison">
          <ArrowLeft size={17} aria-hidden="true" /> Retour aux nouveautés
        </Link>
        <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">Demander le prix livré</h1>
      </div>
      <ProductMessageForm key={item.slug} product={quoteProduct(item)} />
    </div>
  );
}
