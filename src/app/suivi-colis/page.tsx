import type { Metadata } from "next";
import Link from "next/link";
import { Headphones, Mail, PackageCheck } from "lucide-react";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { PageHeader } from "@/components/PageHeader";
import { TrackingLookupForm } from "@/components/TrackingLookupForm";

export const metadata: Metadata = {
  title: "Suivi colis",
  description: "Retrouvez le suivi de votre colis à partir du numéro transmis dans l’e-mail d’expédition.",
};

export default function TrackingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Livraison"
        title="Suivre mon colis"
        description="Munissez-vous de l’e-mail d’expédition. Il contient le numéro de suivi à utiliser chez votre transporteur."
        compact
      />
      <section className="container-page grid items-start gap-6 py-8 lg:grid-cols-[1.1fr_1fr]">
        <TrackingLookupForm />
        <div className="grid gap-4">
          <article className="rounded-lg border border-line bg-paper p-5 shadow-sm">
            <Mail className="text-teal" size={23} aria-hidden="true" />
            <h2 className="mt-3 text-lg font-black">Vous avez reçu la confirmation de commande ?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Le numéro de commande identifie votre achat chez Maxi Trouvaille.
              Le numéro de suivi est envoyé séparément à l’expédition. Pensez à vérifier vos courriers indésirables.
            </p>
          </article>
          <article className="rounded-lg border border-line bg-paper p-5 shadow-sm">
            <PackageCheck className="text-teal" size={23} aria-hidden="true" />
            <h2 className="mt-3 text-lg font-black">Le suivi ne s’affiche pas ?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Vérifiez le nom du transporteur et le numéro saisi. Si le suivi reste indisponible ou si le délai annoncé est dépassé, contactez-nous avec votre référence de commande.
              Nous pouvons vous aider même si l’article ne figure plus dans la boutique.
            </p>
            <Link href="/contact" className="focus-ring mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-bold text-white">
              <Headphones size={17} aria-hidden="true" /> Contacter le service client
            </Link>
          </article>
        </div>
      </section>
      <div className="container-page pb-10">
        <CustomerSupportQuickLinks />
      </div>
    </>
  );
}
