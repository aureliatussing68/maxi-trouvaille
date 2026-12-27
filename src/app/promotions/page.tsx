import type { Metadata } from "next";
import { PartnerCampaignLanding } from "@/components/PartnerCampaignLanding";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Promotions",
  description:
    "Retrouvez ici les offres de Maxi Trouvaille lorsqu’une promotion est en cours.",
};

export default function PromotionsPage() {
  return <PartnerCampaignLanding kind="promotion" />;
}
