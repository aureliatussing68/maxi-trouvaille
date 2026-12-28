import { ArrowUpRight, Cable, Laptop, Monitor } from "lucide-react";
import type { Deal } from "@/lib/awin-feed.mjs";
import { formatPrice } from "@/lib/format";

export function MerchantOffers({ deals }: { deals: Deal[] }) {
  if (!deals.length) return null;
  return (
    <section id="offres" aria-labelledby="titre-offres" className="scroll-mt-24 py-5 sm:py-8">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal">Bureau · Liens affiliés</p>
      <h2 id="titre-offres" className="mt-2 text-2xl font-black sm:text-3xl">Acheter chez le marchand</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
        Vous commandez et payez sur le site du marchand. Vérifiez le prix livré, la disponibilité et les retours sur sa fiche.
        Maxi Trouvaille peut toucher une commission via Awin si vous achetez.
      </p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {deals.map(deal => {
          const Icon = deal.key === "revodok8" ? Cable : deal.key === "vertical20471" ? Laptop : Monitor;
          return (
            <li key={deal.key} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-paper shadow-sm">
              <div className="flex items-center justify-between gap-2 bg-[#eef8f6] px-5 py-4 text-teal">
                <span className="text-sm font-bold">{deal.seller}</span>
                <Icon size={28} aria-hidden="true" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl font-black leading-tight">{deal.title}</h3>
                <p className="mb-5 mt-2 text-sm leading-6 text-muted">{deal.note}</p>
                <p className="mt-auto flex flex-wrap items-baseline gap-2">
                  <strong className="text-2xl font-black">{formatPrice(deal.cents)}</strong>
                  <span className="text-xs text-muted">Prix indicatif hors port</span>
                </p>
                <a href={deal.href} rel="sponsored nofollow noopener noreferrer"
                  className="focus-ring mt-3 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-md bg-brand px-3 py-3 text-center text-sm font-bold text-foreground hover:bg-[#ffd166]">
                  Acheter chez {deal.seller}
                  <span className="sr-only"> · {deal.title}</span>
                  <ArrowUpRight size={17} className="shrink-0" aria-hidden="true" />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
