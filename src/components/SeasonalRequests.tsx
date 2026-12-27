import Link from "next/link";
import { ArrowRight, BedDouble, CarFront, Trees } from "lucide-react";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";
import { seasonalQuotes } from "@/lib/seasonal-quotes";

const presentation = {
  "amio-03568": { icon: CarFront, tone: "bg-[#fff3d4] text-[#815100]" },
  "amboise-pd25833": { icon: BedDouble, tone: "bg-[#f0effc] text-[#51468c]" },
  "ribiland-prh090220x120": { icon: Trees, tone: "bg-[#e6f5ee] text-teal" },
};

const selection = seasonalQuotes.map(item => ({ ...item, ...presentation[item.slug] }));

export function SeasonalRequests() {
  return (
    <section
      id="selection-saison"
      aria-labelledby="titre-selection-saison"
      className="container-page scroll-mt-24 py-7 sm:py-10"
    >
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal">
        Sélection de saison
      </p>
      <h2 id="titre-selection-saison" className="mt-2 text-[26px] font-black leading-tight sm:text-3xl">
        Trois nouveautés sur demande
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
        Indiquez votre code postal dans le formulaire pour vérifier le prix livré, la disponibilité
        et le délai. Votre demande ne déclenche ni commande ni paiement.
      </p>
      <ul className="mt-5 grid gap-3 md:grid-cols-3">
        {selection.map(({ icon: Icon, ...item }) => (
          <li key={item.reference} className="flex min-w-0 flex-col rounded-lg border border-line bg-paper p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-md ${item.tone}`}>
                <Icon size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-muted">{item.reference}</p>
                <h3 className="mt-1 text-base font-bold leading-5">{item.name}</h3>
                <p className="mt-1 text-sm leading-5 text-muted">{item.detail}</p>
              </div>
            </div>
            <div className="mt-auto pt-3">
              <Link
                className="focus-ring flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal px-3 text-sm font-bold text-white transition hover:bg-[#115e59]"
                href={`/demande-prix/${item.slug}`}
                aria-label={`Demander le prix livré pour ${item.name} (${item.reference})`}
              >
                Demander le prix livré
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-6 text-muted">
        Vous préférez nous écrire ? Envoyez la référence et votre code postal à{" "}
        <a className="focus-ring select-all break-words font-bold text-teal underline" href={`mailto:${IDENTITE_LEGALE.email}`}>{IDENTITE_LEGALE.email}</a>.
      </p>
    </section>
  );
}
