import type { Metadata } from "next";
import Link from "next/link";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { PageHeader } from "@/components/PageHeader";

const questions = [
  {
    question: "Que signifie « sur demande » ?",
    answer:
      "Pour connaître la disponibilité, le prix livré et le délai estimé, choisissez « Vérifier la disponibilité » ou « Demander le prix livré ». Indiquez votre code postal pour le calcul des frais de port. Nous vous répondons par e-mail. Cette demande ne réserve aucun article et ne déclenche ni commande ni paiement.",
    link: { href: "/boutique", label: "Trouver un article" },
  },
  {
    id: "paiement",
    question: "Où et quand dois-je payer ?",
    answer: (
      <ul className="grid gap-3">
        <li>
          <strong>Article sur demande.</strong> Le formulaire est gratuit. Vous n’avez
          aucun paiement à effectuer et la demande n’apparaît pas dans votre panier.
        </li>
        <li>
          <strong>Achat sur Maxi Trouvaille.</strong> Quand le bouton « Ajouter au panier »
          est proposé, vous pouvez vérifier le total avec les frais de livraison
          avant de payer par carte via Stripe.
        </li>
        <li>
          <strong>Lien affilié.</strong> Si vous suivez un lien signalé comme affilié,
          vous passez commande et payez sur le site du marchand. Vérifiez le prix livré,
          le délai et les modalités de retour sur ce site. Maxi Trouvaille peut recevoir
          une commission sur votre achat.
        </li>
      </ul>
    ),
  },
  {
    question: "Quels sont les délais de livraison ?",
    answer:
      "Le délai estimé dépend de l’article. Consultez sa fiche ou demandez-nous une estimation si sa disponibilité reste à confirmer.",
  },
  {
    question: "Comment suivre ma commande ?",
    answer:
      "Pour un achat sur Maxi Trouvaille, utilisez le numéro de suivi reçu après l’expédition. Si vous avez payé chez un autre marchand, ouvrez le suivi indiqué dans son e-mail d’expédition.",
    link: { href: "/suivi-colis", label: "Suivre mon colis" },
  },
  {
    question: "Puis-je retourner un article ?",
    answer:
      "Pour un achat sur Maxi Trouvaille, consultez la procédure de retour et écrivez-nous avec votre numéro de commande avant l’envoi. Pour un achat effectué chez un autre marchand, suivez la procédure indiquée par ce vendeur.",
    link: { href: "/retours-remboursements", label: "Consulter les conditions de retour" },
  },
  {
    question: "Qui gère la livraison et le service après-vente ?",
    answer:
      "Pour une commande Maxi Trouvaille, nous restons votre interlocuteur même si un partenaire expédie le colis. Après un achat sur un site externe, contactez le vendeur figurant sur votre confirmation de commande.",
  },
  {
    question: "Les produits sont-ils neufs ?",
    answer:
      "Vérifiez l’état indiqué sur la fiche de l’article et la variante choisie sur le site où vous commandez.",
  },
  {
    question: "Comment contacter le service client ?",
    answer:
      "Pour une question sur un article, utilisez le formulaire de sa fiche. Pour une commande Maxi Trouvaille, indiquez votre numéro de commande dans votre e-mail.",
    link: { href: "/contact", label: "Contacter Maxi Trouvaille" },
  },
  {
    question: "Un produit est en rupture, reviendra-t-il ?",
    answer:
      "Le réapprovisionnement dépend de chaque produit. Vous pouvez nous interroger depuis sa fiche.",
  },
];

export const metadata: Metadata = {
  title: "FAQ - Questions fréquentes",
  description:
    "Découvrez comment demander un prix, identifier le vendeur, payer, suivre un colis ou demander un retour.",
};

export default function FaqPage() {
  return (
    <>
      <PageHeader
        eyebrow="FAQ"
        title="Questions fréquentes"
        description="Retrouvez les réponses sur les demandes de prix, le paiement et le suivi de vos achats."
        compact
      />
      <div className="container-page grid gap-8 py-10">
        <section className="grid gap-4">
          {questions.map((item) => (
            <article
              key={item.question}
              id={item.id}
              tabIndex={item.id ? -1 : undefined}
              className="scroll-mt-20 rounded-lg border border-line bg-paper p-5 shadow-sm target:border-teal"
            >
              <h2 className="text-lg font-black">{item.question}</h2>
              <div className="mt-3 max-w-3xl text-sm leading-6 text-muted">{item.answer}</div>
              {item.link && (
                <Link
                  href={item.link.href}
                  className="focus-ring mt-2 inline-flex min-h-11 items-center text-sm font-bold text-teal underline"
                >
                  {item.link.label}
                </Link>
              )}
            </article>
          ))}
        </section>
        <CustomerSupportQuickLinks />
      </div>
    </>
  );
}
