export type Deal = {
  key: string;
  seller: string;
  title: string;
  note: string;
  cents: number;
  href: string;
  guide: "bureau";
};
export function readDeals(token: string, enabled: string): Promise<Deal[]>;
export function makeReader(): (token: string, enabled: string) => Promise<Deal[]>;
