import Link from "next/link";
import { MessageCircle } from "lucide-react";

export function ProductAvailabilityLink({
  slug,
  name,
  compact = false,
}: {
  slug: string;
  name: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={`/produit/${slug}#message-produit`}
      className={`focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal text-center font-bold text-white shadow-sm transition hover:bg-[#115e59] active:scale-[0.98] ${
        compact ? "mt-3 px-2 py-2 text-[13px] leading-4 sm:text-sm" : "mt-4 px-3 py-3.5 text-base"
      }`}
    >
      {!compact ? <MessageCircle size={18} aria-hidden="true" /> : null}
      <span className="text-balance">
        Vérifier la disponibilité
        <span className="sr-only"> de {name}</span>
      </span>
    </Link>
  );
}
