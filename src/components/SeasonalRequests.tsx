import { BedDouble, CarFront, Mail, Trees } from "lucide-react";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";

const selection = [
  {
    reference: "AMiO 03568",
    name: "Organisateur de coffre",
    detail: "Avec compartiment isotherme",
    icon: CarFront,
    tone: "bg-[#fff3d4] text-[#815100]",
  },
  {
    reference: "Amboise PD25833",
    name: "Paire de taies d’oreiller",
    detail: "Satin de coton · 50 × 70 cm",
    icon: BedDouble,
    tone: "bg-[#f0effc] text-[#51468c]",
  },
  {
    reference: "Ribiland PRH090220X120",
    name: "Housse de table rectangulaire",
    detail: "220 × 120 × 70 cm",
    icon: Trees,
    tone: "bg-[#e6f5ee] text-teal",
  },
] as const;

function requestLink(item: Pick<(typeof selection)[number], "name" | "detail" | "reference">) {
  const subject = `Demande de prix livré – ${item.reference}`;
  const body = [
    "Bonjour,",
    "",
    "Je m’intéresse à cet article de votre sélection sur demande.",
    `${item.name} – ${item.detail} (${item.reference})`,
    "",
    "Mon code postal de livraison est [à compléter].",
    "Pouvez-vous me confirmer sa disponibilité, son prix livraison comprise et le délai estimé ?",
    "",
    "Merci et bonne journée.",
  ].join("\r\n");
  return `mailto:${IDENTITE_LEGALE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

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
        Indiquez votre code postal par e-mail pour vérifier le prix livré, la disponibilité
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
              <a
                className="focus-ring flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal px-3 text-sm font-bold text-white transition hover:bg-[#115e59]"
                href={requestLink(item)}
                aria-label={`Demander le prix livré par e-mail pour ${item.name} (${item.reference})`}
              >
                <Mail size={16} aria-hidden="true" />
                Demander le prix livré
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-6 text-muted">
        Si votre messagerie ne s’ouvre pas, envoyez la référence et votre code postal à{" "}
        <span className="select-all break-words font-bold text-teal">{IDENTITE_LEGALE.email}</span>.
      </p>
    </section>
  );
}
