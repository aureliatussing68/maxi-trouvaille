import type { Metadata } from "next";
import Link from "next/link";
import {
  CircleHelp,
  CreditCard,
  Headphones,
  Mail,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { IDENTITE_LEGALE } from "@/lib/legal-identity";

export const metadata: Metadata = {
  title: "Contact - Service client",
  description:
    "Contactez Maxi Trouvaille pour vérifier la disponibilité d’un article ou poser une question sur votre commande.",
};

type SupportCard = {
  icon: LucideIcon;
  title: string;
  text: string;
  href: string;
  action: string;
};

const supportCards: SupportCard[] = [
  {
    icon: Truck,
    title: "Suivi colis",
    text: "Votre commande est expédiée ? Suivez-la avec votre numéro de suivi.",
    href: "/suivi-colis",
    action: "Ouvrir le suivi",
  },
  {
    icon: CreditCard,
    title: "Paiement",
    text: "Où payer et à qui s’adresser après l’achat ?",
    href: "/faq#paiement",
    action: "Comprendre le paiement",
  },
  {
    icon: RotateCcw,
    title: "Retours",
    text: "La marche à suivre pour un achat effectué sur Maxi Trouvaille.",
    href: "/retours-remboursements",
    action: "Voir les retours",
  },
  {
    icon: CircleHelp,
    title: "FAQ",
    text: "Les réponses aux questions les plus fréquentes, avant et après commande.",
    href: "/faq",
    action: "Lire la FAQ",
  },
];

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Service client"
        title="Une question ? Nous sommes là."
        description="Écrivez-nous au sujet d’un article, d’une commande, d’une livraison ou d’un retour."
        compact
      />
      <section className="container-page grid gap-6 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid h-fit min-w-0 gap-4">
          <div className="rounded-lg border border-line bg-paper p-4 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <Headphones
                className="mt-1 shrink-0 text-teal"
                size={26}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold uppercase text-teal">
                  Nous contacter
                </p>
                <h2 className="mt-1 text-2xl font-black">
                  Deux façons simples de nous écrire.
                </h2>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 rounded-md border border-line bg-white p-4">
                <Mail className="text-teal" size={22} aria-hidden="true" />
                <h3 className="mt-3 font-black">Par e-mail</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Écrivez-nous à{" "}
                  <a
                    href={`mailto:${IDENTITE_LEGALE.email}`}
                    className="focus-ring select-all font-black text-teal underline [overflow-wrap:anywhere]"
                  >
                    {IDENTITE_LEGALE.email}
                  </a>{" "}
                  avec la référence du produit ou votre numéro de commande. Ne communiquez aucune donnée bancaire.
                </p>
              </div>
              <div className="rounded-md border border-line bg-white p-4">
                <MessageSquare className="text-teal" size={22} aria-hidden="true" />
                <h3 className="mt-3 font-black">Depuis une fiche produit</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Choisissez « Vérifier la disponibilité » ou « Demander le prix livré ».
                  Le formulaire inclut la référence de l’article.
                </p>
                <Link
                  href="/boutique"
                  className="focus-ring mt-2 inline-flex min-h-11 items-center text-sm font-bold text-teal underline"
                >
                  Rechercher un article
                </Link>
              </div>
            </div>
            <p className="mt-4 text-xs font-bold leading-5 text-muted">
              Une demande de disponibilité ne réserve aucun article et ne
              déclenche aucun paiement.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {supportCards.map((card) => {
              const Icon = card.icon;

              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className="focus-ring rounded-lg border border-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#d5c8b7] hover:shadow-md"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#eef8f6] text-teal">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-black">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{card.text}</p>
                  <p className="mt-3 text-sm font-bold text-teal">
                    {card.action}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <aside className="grid h-fit gap-4">
          <div className="rounded-lg border border-line bg-paper p-5 shadow-sm">
            <ShieldCheck className="mb-3 text-teal" size={24} aria-hidden="true" />
            <h2 className="font-black">Achat chez un autre marchand</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Si vous avez payé sur un autre site après avoir suivi un lien affilié,
              utilisez les coordonnées du vendeur indiquées dans votre confirmation
              pour le suivi, un retour ou un remboursement.
            </p>
          </div>
          <div className="rounded-lg border border-line bg-paper p-5 shadow-sm">
            <Truck className="mb-3 text-teal" size={24} aria-hidden="true" />
            <h2 className="font-black">Commande Maxi Trouvaille</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Après l’expédition, utilisez votre numéro de suivi. Si vous ne l’avez
              pas reçu, écrivez-nous en indiquant votre numéro de commande.
            </p>
          </div>
        </aside>
      </section>
    </>
  );
}
