import type { Metadata } from "next";
import { PartnerCampaignLanding } from "@/components/PartnerCampaignLanding";
import { SeasonalRequests } from "@/components/SeasonalRequests";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nouveautés",
  description:
    "Découvrez les nouveautés Maxi Trouvaille et demandez le prix livré, la disponibilité et le délai d’un article sans engagement.",
};

export default function NewProductsPage() {
  return (
    <>
      <SeasonalRequests />
      <PartnerCampaignLanding kind="new" />
    </>
  );
}
