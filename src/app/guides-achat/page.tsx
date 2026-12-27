import type { Metadata } from "next";
import { GuideIndex } from "@/components/GuideIndex";
import { PageHeader } from "@/components/PageHeader";
import { getPublicProducts } from "@/lib/catalog-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Guides d’achat pour la cuisine, le bureau et les sorties",
  description: "Vérifiez la place disponible dans un placard ou sur un bureau et estimez le poids de votre sac grâce à trois calculateurs pratiques.",
  alternates: { canonical: "/guides-achat" },
};

export default async function Guides() {
  return (
    <>
      <PageHeader eyebrow="Guides d’achat" title="Vos mesures, vos choix"
        description="Un placard étroit, un petit bureau ou un sac déjà bien rempli ? Dans chaque guide, remplacez les chiffres de notre exemple par les vôtres pour voir le résultat." />
      <GuideIndex products={await getPublicProducts()} />
    </>
  );
}
