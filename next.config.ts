import type { NextConfig } from "next";

const publicRouteAliases = [
  { source: "/aide", destination: "/faq", permanent: true },
  { source: "/catalogue", destination: "/boutique", permanent: true },
  {
    source: "/cgv",
    destination: "/conditions-generales-vente",
    permanent: true,
  },
  {
    source: "/conditions-dropshipping",
    destination: "/conditions-produits-partenaires",
    permanent: true,
  },
  {
    source: "/confidentialite",
    destination: "/politique-confidentialite",
    permanent: true,
  },
  {
    source: "/deposer-annonce",
    destination: "/produits-partenaires",
    permanent: true,
  },
  {
    source: "/dropshipping",
    destination: "/produits-partenaires",
    permanent: true,
  },
  { source: "/livraison-colis", destination: "/livraison", permanent: true },
  { source: "/mentions", destination: "/mentions-legales", permanent: true },
  {
    source: "/partenaires",
    destination: "/produits-partenaires",
    permanent: true,
  },
  { source: "/produits", destination: "/boutique", permanent: true },
  {
    source: "/retours",
    destination: "/retours-remboursements",
    permanent: true,
  },
  { source: "/shop", destination: "/boutique", permanent: true },
  { source: "/suivi", destination: "/suivi-colis", permanent: true },
  { source: "/vendre", destination: "/produits-partenaires", permanent: true },
];

const nextConfig: NextConfig = {
  // Archives, sauvegardes et créations publicitaires ne sont pas utilisées
  // par le serveur. Conserver les données de pilotage utilisées par l’admin.
  outputFileTracingExcludes: {
    "/*": [
      "backups/**/*",
      "TIKTOK/**/*",
      "business-maxi-trouvailles/backups/**/*",
      "business-maxi-trouvailles/sauvegardes/**/*",
      "business-maxi-trouvailles/exports-publicites/**/*",
      "business-maxi-trouvailles/rapatriement-*/**/*",
    ],
  },
  async redirects() {
    return [
      ...publicRouteAliases,
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "www.maxitrouvaille.fr",
          },
        ],
        destination: "https://maxitrouvaille.fr/:path*",
        permanent: true,
      },
    ];
  },
  images: {
    // Les photos locales (.webp) sont deja legeres : on n'utilise plus
    // l'optimiseur d'images de Vercel (quota depasse -> erreur 402 = photos cassees).
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "ae01.alicdn.com",
      },
      {
        protocol: "https",
        hostname: "ae-pic-a1.aliexpress-media.com",
      },
    ],
  },
};

export default nextConfig;
