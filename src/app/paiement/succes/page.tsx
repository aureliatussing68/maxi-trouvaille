import type { Metadata } from "next";
import { CustomerSupportQuickLinks } from "@/components/CustomerSupportQuickLinks";
import { OrderSuccess } from "@/components/OrderSuccess";

export const metadata: Metadata = {
  title: "Vérification du paiement",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type PaymentSuccessPageProps = {
  searchParams: Promise<{ session_id?: string | string[] }>;
};

export default async function PaymentSuccessPage({
  searchParams,
}: PaymentSuccessPageProps) {
  const { session_id } = await searchParams;
  const sessionId =
    typeof session_id === "string" &&
    /^cs_(live|test)_[a-zA-Z0-9_]{1,240}$/.test(session_id)
      ? session_id
      : undefined;

  return (
    <>
      <OrderSuccess key={sessionId ?? "missing"} sessionId={sessionId} />
      <section className="container-page pb-12">
        <CustomerSupportQuickLinks />
      </section>
    </>
  );
}
