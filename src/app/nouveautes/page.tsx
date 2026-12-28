import type { Metadata } from "next";
import { PartnerCampaignLanding } from "@/components/PartnerCampaignLanding";
import { SeasonalRequests } from "@/components/SeasonalRequests";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nouveautés",
  description:
    "Explorez nos dernières trouvailles pour la maison, le bureau et la voiture.",
};

export default function NewProductsPage() {
  return (
    <>
      <PartnerCampaignLanding kind="new" />
      <SeasonalRequests />
    </>
  );
}
