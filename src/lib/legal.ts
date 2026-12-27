/**
 * Textes juridiques de la boutique.
 *
 * IMPORTANT : ce fichier ne contient AUCUNE information d'entreprise en dur.
 * Tout vient de `legal-identity.ts`, qui est le seul fichier a remplir.
 * Un champ non rempli s'affiche en clair comme « [A COMPLETER : ...] ».
 *
 * Ces textes couvrent les obligations d'une boutique en ligne francaise
 * vendant a des consommateurs : mentions legales (article 6 III de la LCEN),
 * informations precontractuelles (article L221-5 du code de la consommation),
 * droit de retractation (articles L221-18 et suivants), garanties legales
 * (articles L217-3 et suivants du code de la consommation, article 1641 du
 * code civil) et mediation (article L616-1).
 *
 * Ils ne remplacent pas l'avis d'un juriste. Ils comblent le vide qui existait
 * — les anciens textes ne nommaient ni l'entreprise, ni l'hebergeur, ni le
 * mediateur, ce qui rendait la boutique non conforme.
 */

import {
  DELAI_RETRACTATION_JOURS,
  HEBERGEUR,
  IDENTIFIANTS_REP,
  adressePostale,
  champ,
  champFacultatif,
  mentionTva,
  vendeurComplet,
  vendeurLegal,
} from "@/lib/legal-identity";

type LegalSection = {
  title: string;
  paragraphs: string[];
  /**
   * Section rendue dans un encadre visuellement distinct. L'article L217-15
   * du code de la consommation impose que le texte des garanties legales
   * figure « dans un encadre » — un rendu identique aux autres clauses ne
   * satisfait pas la loi, meme si le texte est le bon.
   */
  boxed?: boolean;
};

type LegalDocument = {
  title: string;
  updatedAt: string;
  sections: LegalSection[];
};

export type LegalDocumentKey = "mentions" | "cgv" | "privacy" | "retractation";

const MISE_A_JOUR = "11 août 2026";

/** Ligne « Capital social : ... » uniquement si le champ est rempli. */
function ligneCapital() {
  const capital = champFacultatif("capitalSocial");
  return capital ? `Capital social : ${capital}.` : "";
}

/**
 * Ligne d'immatriculation. L'article R123-237 du code de commerce impose le
 * numéro unique d'identification (SIREN), la mention RCS et la ville du greffe.
 */
function ligneImmatriculation() {
  const rcs = champFacultatif("immatriculation");
  const gestion = champFacultatif("numeroGestion");

  return [
    rcs ? `Immatriculation : ${rcs}.` : "",
    gestion ? `Numéro de gestion : ${gestion}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Le SIRET n'est affiché que s'il est connu — jamais reconstitué. */
function ligneSiret() {
  const valeur = champFacultatif("siret");
  return valeur ? `SIRET : ${valeur}.` : "";
}

/**
 * Identifiants uniques REP, à afficher dans les CGV.
 *
 * L'article L541-9-5 du code de l'environnement impose au producteur de faire
 * figurer son identifiant dans ses conditions générales de vente. Importer un
 * produit sur le marché français fait de nous ce producteur.
 *
 * Tant qu'aucune adhésion n'est prise, cette ligne reste VIDE : les CGV ne
 * disent alors rien du tout à ce sujet. C'est délibéré — mieux vaut un silence
 * qu'une affirmation de conformité qui serait fausse, et un numéro inventé se
 * vérifierait en dix secondes sur filieres-rep.ademe.fr.
 */
function ligneIdentifiantsRep() {
  if (IDENTIFIANTS_REP.length === 0) {
    return "";
  }

  const liste = IDENTIFIANTS_REP.map(
    (entree) =>
      `${entree.filiere} : ${entree.identifiant} (${entree.ecoOrganisme})`,
  ).join(" — ");

  return `Identifiants uniques attribués par l'ADEME au titre de la responsabilité élargie du producteur (article L541-10 du code de l'environnement) : ${liste}.`;
}

/**
 * Le renvoi vers la plateforme europeenne de reglement en ligne des litiges
 * (ec.europa.eu/consumers/odr) a ete retire le 05/08/2026 : cette plateforme a
 * FERME le 20 juillet 2025. Plus aucun texte n'impose ce lien, et envoyer un
 * client mecontent vers une page morte ne peut que l'exasperer davantage.
 */
function blocMediateur() {
  const nom = champ("mediateurNom");
  const adresse = champFacultatif("mediateurAdresse");
  const site = champFacultatif("mediateurSite");

  return [
    `Conformément à l'article L616-1 du code de la consommation, le client consommateur peut recourir gratuitement à un médiateur de la consommation en vue de la résolution amiable d'un litige, après avoir adressé une réclamation écrite au service client et à défaut de réponse satisfaisante sous deux mois.`,
    [`Médiateur compétent : ${nom}.`, adresse, site].filter(Boolean).join(" "),
  ];
}

export const legalDocuments: Record<LegalDocumentKey, LegalDocument> = {
  mentions: {
    title: "Mentions légales",
    updatedAt: MISE_A_JOUR,
    sections: [
      {
        title: "Éditeur du site",
        paragraphs: [
          `Le site maxitrouvaille.fr est édité par ${vendeurComplet()}, ${champ("formeJuridique")}.`,
          `Adresse de l'établissement : ${adressePostale()}.`,
          `SIREN : ${champ("siren")}.`,
          [ligneSiret(), ligneImmatriculation(), ligneCapital()]
            .filter(Boolean)
            .join(" "),
          `Greffe compétent : ${champ("greffe")}. Date d'immatriculation : ${champ("dateImmatriculation")}.`,
          mentionTva(),
        ].filter(Boolean),
      },
      {
        title: "Contact",
        paragraphs: [
          `Email : ${champ("email")}.`,
          `Téléphone : ${champ("telephone")}.`,
          `Toute demande relative à une commande, une livraison, un retour ou un remboursement peut également être adressée depuis la page Contact du site.`,
        ],
      },
      {
        title: "Directeur de la publication",
        paragraphs: [`${champ("directeurPublication")}.`],
      },
      {
        title: "Hébergement",
        paragraphs: [
          `Le site est hébergé par ${HEBERGEUR.nom}, ${HEBERGEUR.adresse}.`,
          `Téléphone de l'hébergeur : ${HEBERGEUR.telephone || "[A COMPLETER : telephone de l'hebergeur]"}.`,
          `Site de l'hébergeur : ${HEBERGEUR.site}`,
        ],
      },
      {
        title: "Médiation de la consommation",
        paragraphs: blocMediateur(),
      },
      {
        title: "Propriété intellectuelle",
        paragraphs: [
          `Le nom Maxi Trouvaille, la structure du site, ses textes et ses éléments graphiques sont protégés. Toute reproduction ou réutilisation non autorisée est interdite.`,
          `Les visuels et descriptions de produits fournis par les partenaires logistiques restent la propriété de leurs auteurs respectifs.`,
        ],
      },
    ],
  },

  cgv: {
    title: "Conditions générales de vente",
    updatedAt: MISE_A_JOUR,
    sections: [
      {
        title: "1. Identité du vendeur",
        paragraphs: [
          `Les produits vendus sur maxitrouvaille.fr le sont par ${vendeurComplet()}, ${champ("formeJuridique")}, SIREN ${champ("siren")}, ${champ("immatriculation")}, dont l'établissement est situé ${adressePostale()}.`,
          `Contact : ${champ("email")} — ${champ("telephone")}.`,
          ligneIdentifiantsRep(),
        ].filter(Boolean),
      },
      {
        title: "2. Objet et acceptation",
        paragraphs: [
          `Les présentes conditions régissent les ventes conclues sur le site maxitrouvaille.fr entre le vendeur et tout client agissant en qualité de consommateur.`,
          `La validation de la commande vaut acceptation sans réserve des présentes conditions, dont le client reconnaît avoir pris connaissance avant de payer.`,
        ],
      },
      {
        title: "3. Produits",
        paragraphs: [
          `Les caractéristiques essentielles de chaque produit sont présentées sur sa fiche. Les photographies sont contractuelles quant aux caractéristiques essentielles du produit ; de légères variations de teinte ou de finition, propres à l'affichage des écrans, ne constituent pas un défaut de conformité.`,
          `Les produits vendus sur le site sont expédiés directement par un partenaire logistique situé hors de l'Union européenne. Cette information est donnée ici, avant tout achat, et n'a aucune conséquence sur les droits du client : le vendeur reste son seul interlocuteur pour le suivi, la livraison, le retour, le remboursement et la garantie.`,
          `Les offres sont valables tant qu'elles sont visibles sur le site et dans la limite des stocks disponibles.`,
        ],
      },
      {
        title: "4. Prix",
        paragraphs: [
          `Les prix sont indiqués en euros, hors frais de livraison. Le prix affiché sur la fiche produit est le prix final dû pour ce produit : aucune taxe ni aucun supplément ne s'y ajoute au moment du paiement, en dehors des frais de livraison annoncés séparément.`,
          mentionTva(),
          `Les frais de livraison sont affichés avant la validation définitive de la commande. Le montant total dû est rappelé au moment du paiement.`,
          `Le vendeur se réserve le droit de modifier ses prix à tout moment ; le produit est facturé au prix affiché lors de l'enregistrement de la commande.`,
          `Les produits étant expédiés depuis un pays situé hors de l'Union européenne, des droits de douane et une TVA à l'importation peuvent être réclamés au client par les autorités douanières à la livraison, pour les envois dont la valeur dépasse les seuils en vigueur. Ces sommes ne sont pas perçues par le vendeur et restent à la charge du client.`,
          `Pièces détachées indispensables à l'utilisation des produits : non disponibles. Cette information est donnée au titre de l'article L111-4 du code de la consommation.`,
        ],
      },
      {
        title: "5. Commande",
        paragraphs: [
          `La commande est enregistrée lorsque le client a validé son panier, renseigné son adresse de livraison, accepté les présentes conditions et confirmé son paiement.`,
          `Un email de confirmation récapitulant la commande est envoyé à l'adresse indiquée par le client. Cet email vaut preuve de la commande.`,
          `Le vendeur se réserve le droit de refuser ou d'annuler une commande présentant une anomalie manifeste, notamment en cas d'adresse incomplète, de suspicion de fraude ou d'indisponibilité du produit. Le client est alors intégralement remboursé.`,
        ],
      },
      {
        title: "6. Paiement",
        paragraphs: [
          `Le paiement s'effectue en ligne par carte bancaire via le prestataire de paiement Stripe. Les données bancaires sont transmises directement à Stripe et ne transitent jamais par les serveurs du vendeur, qui n'y a pas accès.`,
          `La commande n'est traitée qu'après encaissement effectif du paiement.`,
        ],
      },
      {
        title: "7. Livraison",
        paragraphs: [
          `**La livraison est assurée en France métropolitaine uniquement.** Aucune commande ne peut être expédiée vers un autre pays, ni vers les départements et territoires d'outre-mer. Cette restriction est rappelée dans le panier et sur la page de paiement, avant toute validation de commande.`,
          `Les produits sont livrés à l'adresse indiquée par le client lors de la commande. Le client est responsable de l'exactitude des informations qu'il fournit.`,
          `Les modes, délais et frais de livraison sont affichés avant la validation de la commande. Le délai indicatif est de 7 à 14 jours ouvrés selon le produit et le transporteur.`,
          `Conformément à l'article L216-1 du code de la consommation, en l'absence d'indication contraire, le vendeur livre au plus tard trente jours après la conclusion du contrat. En cas de dépassement, le client peut résoudre le contrat dans les conditions de l'article L216-6 et être remboursé.`,
          `Les risques sont transférés au client à la remise physique du produit.`,
        ],
      },
      {
        title: "8. Droit de rétractation",
        paragraphs: [
          `Le client consommateur dispose d'un délai de ${DELAI_RETRACTATION_JOURS} jours à compter de la réception du produit pour exercer son droit de rétractation, sans avoir à justifier de motif ni à payer de pénalité.`,
          `En cas de rétractation, les frais de renvoi du produit sont à la charge du client, sauf produit défectueux ou non conforme. Le renvoi s'effectue vers l'établissement du vendeur en France, à l'adresse indiquée à l'article 1. À titre indicatif, l'envoi d'un colis standard de moins de 2 kg en France coûte de l'ordre de 5 à 12 € au tarif public de La Poste en vigueur ; le coût réel dépend du poids, du format et du transporteur choisi par le client.`,
          `Les modalités complètes, les exceptions légales et le formulaire type figurent sur la page « Droit de rétractation » du site.`,
        ],
      },
      {
        title: "9. Garanties légales",
        paragraphs: [
          `Indépendamment de toute garantie commerciale, le vendeur reste tenu de la garantie légale de conformité (articles L217-3 et suivants du code de la consommation) et de la garantie des vices cachés (articles 1641 et suivants du code civil).`,
          `Le contenu de ces garanties est détaillé dans l'encadré ci-dessous, dont le texte est celui prescrit par l'annexe à l'article D. 211-2 du code de la consommation.`,
          `Ces garanties s'exercent auprès du vendeur, à l'adresse et aux coordonnées indiquées à l'article 1, sans aucun contact nécessaire avec le partenaire logistique.`,
        ],
      },
      {
        // Texte REGLEMENTAIRE, recopie mot pour mot depuis l'annexe a
        // l'article D. 211-2 du code de la consommation (version en vigueur
        // depuis le 01/10/2022, creee par le decret n° 2022-946 du 29 juin
        // 2022), relevee sur Legifrance le 11/08/2026. L'article L217-15
        // impose ce texte tel quel, dans un encadre : NE PAS le reformuler,
        // NE PAS le resumer, NE PAS le fusionner avec une autre clause.
        title: "Garanties légales — encadré d'information réglementaire",
        boxed: true,
        paragraphs: [
          `Le consommateur dispose d'un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de la garantie légale de conformité en cas d'apparition d'un défaut de conformité. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité et non la date d'apparition de celui-ci.`,
          `Lorsque le contrat de vente du bien prévoit la fourniture d'un contenu numérique ou d'un service numérique de manière continue pendant une durée supérieure à deux ans, la garantie légale est applicable à ce contenu numérique ou ce service numérique tout au long de la période de fourniture prévue. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité affectant le contenu numérique ou le service numérique et non la date d'apparition de celui-ci.`,
          `La garantie légale de conformité emporte obligation pour le professionnel, le cas échéant, de fournir toutes les mises à jour nécessaires au maintien de la conformité du bien.`,
          `La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui.`,
          `Si le bien est réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d'une extension de six mois de la garantie initiale.`,
          `Si le consommateur demande la réparation du bien, mais que le vendeur impose le remplacement, la garantie légale de conformité est renouvelée pour une période de deux ans à compter de la date de remplacement du bien.`,
          `Le consommateur peut obtenir une réduction du prix d'achat en conservant le bien ou mettre fin au contrat en se faisant rembourser intégralement contre restitution du bien, si :`,
          `1° Le professionnel refuse de réparer ou de remplacer le bien ;`,
          `2° La réparation ou le remplacement du bien intervient après un délai de trente jours ;`,
          `3° La réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur, notamment lorsque le consommateur supporte définitivement les frais de reprise ou d'enlèvement du bien non conforme, ou s'il supporte les frais d'installation du bien réparé ou de remplacement ;`,
          `4° La non-conformité du bien persiste en dépit de la tentative de mise en conformité du vendeur restée infructueuse.`,
          `Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le défaut de conformité est si grave qu'il justifie que la réduction du prix ou la résolution du contrat soit immédiate. Le consommateur n'est alors pas tenu de demander la réparation ou le remplacement du bien au préalable.`,
          `Le consommateur n'a pas droit à la résolution de la vente si le défaut de conformité est mineur.`,
          `Toute période d'immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie qui restait à courir jusqu'à la délivrance du bien remis en état.`,
          `Les droits mentionnés ci-dessus résultent de l'application des articles L. 217-1 à L. 217-32 du code de la consommation.`,
          `Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d'un montant maximal de 300 000 euros, qui peut être porté jusqu'à 10 % du chiffre d'affaires moyen annuel (article L. 241-5 du code de la consommation).`,
          `Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641 à 1649 du code civil, pendant une durée de deux ans à compter de la découverte du défaut. Cette garantie donne droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre restitution du bien.`,
        ],
      },
      {
        title: "10. Service client et réclamations",
        paragraphs: [
          `Toute réclamation doit être adressée à ${champ("email")} ou par téléphone au ${champ("telephone")}. Le vendeur s'engage à accuser réception de toute réclamation écrite.`,
          `Le vendeur reste l'interlocuteur unique du client pour le suivi de commande, la livraison, le retour, le remboursement et la garantie.`,
        ],
      },
      {
        title: "11. Données personnelles",
        paragraphs: [
          `Les données collectées sont nécessaires au traitement de la commande. Leur traitement est détaillé dans la politique de confidentialité du site.`,
        ],
      },
      {
        title: "12. Médiation et droit applicable",
        paragraphs: [
          ...blocMediateur(),
          `Les présentes conditions sont soumises au droit français. En cas de litige, les tribunaux français sont compétents dans les conditions prévues par le code de procédure civile.`,
        ],
      },
      {
        // Article L541-10-8 du code de l'environnement. Cette obligation pese
        // sur le DISTRIBUTEUR et existe independamment de toute adhesion a un
        // eco-organisme : elle s'applique deja aujourd'hui. Le silence des CGV
        // sur ce point etait donc lui-meme une infraction, et pas seulement une
        // omission commerciale.
        //
        // Rediger « renvoyez-nous l'ancien appareil a telle adresse » creerait
        // un flux de dechets non maitrise vers un domicile. Le texte annonce
        // donc le droit — qui est du, et que le client peut exercer — en
        // passant par une prise de contact, ce qui laisse au vendeur le choix
        // de la modalite concrete au cas par cas. C'est exact, exigible, et ca
        // n'engage pas une logistique qui n'existe pas encore.
        title: "13. Reprise des appareils et des piles usagés",
        paragraphs: [
          `Conformément à l'article L541-10-8 du code de l'environnement, lors de l'achat d'un équipement électrique ou électronique, le client peut nous remettre gratuitement un équipement usagé de même type, dans la limite d'un appareil rendu pour un appareil acheté. Cette reprise est sans frais et sans condition d'achat supplémentaire.`,
          `Pour en bénéficier, il suffit d'en faire la demande au moment de la commande ou dans les jours qui suivent la livraison, à l'adresse ${champ("email")}. Les modalités pratiques de la reprise sont alors convenues ensemble.`,
          `Les piles et batteries usagées ne se jettent jamais avec les ordures ménagères. Elles peuvent être déposées gratuitement dans les bornes de collecte présentes dans la plupart des commerces et des déchèteries.`,
        ],
      },
    ],
  },

  retractation: {
    title: "Droit de rétractation",
    updatedAt: MISE_A_JOUR,
    sections: [
      {
        title: "Votre délai",
        paragraphs: [
          `Vous disposez de ${DELAI_RETRACTATION_JOURS} jours pour changer d'avis, sans avoir à vous justifier et sans pénalité.`,
          `Ce délai court à compter du jour où vous, ou un tiers désigné par vous, prenez physiquement possession du produit. Si votre commande contient plusieurs produits livrés séparément, le délai court à compter de la réception du dernier produit.`,
          `Si le délai expire un samedi, un dimanche ou un jour férié, il est prolongé jusqu'au premier jour ouvrable suivant.`,
        ],
      },
      {
        title: "Comment nous prévenir",
        paragraphs: [
          `Envoyez-nous votre décision avant l'expiration du délai, par email à ${champ("email")} ou par courrier à ${adressePostale()}.`,
          `Toute déclaration dénuée d'ambiguïté suffit : vous pouvez écrire avec vos propres mots. Vous pouvez aussi utiliser le formulaire type reproduit plus bas.`,
          `Conservez une preuve de votre envoi : c'est la date d'envoi qui compte, pas la date de réception.`,
        ],
      },
      {
        title: "Renvoyer le produit",
        paragraphs: [
          `Renvoyez le produit au plus tard ${DELAI_RETRACTATION_JOURS} jours après nous avoir informés de votre décision.`,
          `Les frais de retour sont à votre charge, sauf si le produit livré était défectueux ou non conforme à votre commande : dans ce cas, nous les prenons intégralement en charge.`,
          `Le renvoi s'effectue vers notre établissement en France, à l'adresse communiquée avec les instructions de retour. À titre indicatif, l'envoi d'un colis standard de moins de 2 kg en France coûte de l'ordre de 5 à 12 € au tarif public de La Poste en vigueur ; le coût réel dépend du poids et du format de votre colis.`,
          `Votre responsabilité n'est engagée qu'à l'égard de la dépréciation du produit résultant de manipulations autres que celles nécessaires pour établir sa nature, ses caractéristiques et son bon fonctionnement.`,
        ],
      },
      {
        title: "Votre remboursement",
        paragraphs: [
          `Nous vous remboursons l'intégralité des sommes versées, frais de livraison standard compris, au plus tard ${DELAI_RETRACTATION_JOURS} jours à compter du jour où nous sommes informés de votre décision de vous rétracter.`,
          `Nous pouvons différer le remboursement jusqu'à la récupération du produit ou jusqu'à ce que vous ayez fourni une preuve de son expédition, la date retenue étant celle du premier de ces faits. Ce report ne décale pas le point de départ du délai ci-dessus.`,
          `Si vous aviez choisi un mode de livraison plus coûteux que le mode standard, seul le coût du mode standard vous est remboursé.`,
          `Le remboursement est effectué par le même moyen de paiement que celui utilisé lors de la commande, sans frais pour vous.`,
        ],
      },
      {
        title: "Les cas où la rétractation ne s'applique pas",
        paragraphs: [
          `Conformément à l'article L221-28 du code de la consommation, le droit de rétractation ne peut être exercé notamment pour : les biens confectionnés selon vos spécifications ou nettement personnalisés ; les biens susceptibles de se détériorer ou de se périmer rapidement ; les biens descellés par vous et ne pouvant être renvoyés pour des raisons d'hygiène ou de protection de la santé ; les enregistrements audio, vidéo ou logiciels descellés ; les biens qui, après livraison, sont mélangés de manière indissociable avec d'autres articles.`,
          `Aucun produit actuellement vendu sur le site ne relève de ces exceptions : le droit de rétractation s'applique à l'intégralité du catalogue.`,
        ],
      },
      {
        title: "Formulaire type de rétractation",
        paragraphs: [
          `Ce formulaire n'est pas obligatoire : il vous est proposé pour vous simplifier la tâche. Complétez-le et renvoyez-le uniquement si vous souhaitez vous rétracter.`,
          `À l'attention de ${vendeurLegal()} — ${champFacultatif("nomCommercial") || "Maxi Trouvaille"}, ${adressePostale()}, ${champ("email")} :`,
          `Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous :`,
          `— Commandé le : …………  /  Reçu le : …………`,
          `— Numéro de commande : …………`,
          `— Produit(s) concerné(s) : …………`,
          `— Nom du consommateur : …………`,
          `— Adresse du consommateur : …………`,
          `— Date : …………`,
          `— Signature (uniquement en cas de notification sur papier) : …………`,
        ],
      },
    ],
  },

  privacy: {
    title: "Politique de confidentialité",
    updatedAt: "27 décembre 2026",
    sections: [
      {
        title: "Responsable du traitement",
        paragraphs: [
          `Le responsable du traitement des données est ${vendeurComplet()}, ${adressePostale()}.`,
          `Pour toute question relative à vos données : ${champ("email")}.`,
        ],
      },
      {
        title: "Données collectées et finalités",
        paragraphs: [
          `Pour répondre à une demande de prix ou de disponibilité, le service client enregistre votre nom, votre adresse e-mail, le produit, votre message et, si vous le renseignez, le code postal nécessaire pour estimer la livraison. Le formulaire ne crée aucune commande.`,
          `Lors d'une commande, sont collectés : nom, prénom, adresse de livraison, code postal, ville, pays, adresse email et numéro de téléphone. Ces données sont nécessaires à l'exécution du contrat de vente : préparation, expédition, suivi du colis, service après-vente.`,
          `Aucune donnée bancaire n'est collectée ni conservée par le vendeur. Le paiement est traité par Stripe, qui agit en qualité de responsable de traitement pour cette opération.`,
        ],
      },
      {
        title: "Base légale",
        paragraphs: [
          `Le traitement des données de commande repose sur l'exécution du contrat (article 6.1.b du RGPD). La conservation des factures repose sur une obligation légale (article 6.1.c).`,
        ],
      },
      {
        title: "Destinataires",
        paragraphs: [
          `Les données de livraison sont transmises au partenaire logistique et au transporteur chargés d'acheminer la commande, strictement dans la mesure nécessaire à la livraison.`,
          `Lorsque le partenaire logistique est situé hors de l'Union européenne, la transmission de l'adresse de livraison est nécessaire à l'exécution du contrat conclu avec vous, au sens de l'article 49.1.b du RGPD. Le pays de destination ne fait pas l'objet d'une décision d'adéquation de la Commission européenne.`,
          `Le site utilise Vercel Inc. pour l’hébergement du site et de sa base de données, Stripe pour le paiement et Resend pour les e-mails de commande et de service client. Vercel Inc. et Resend sont établis aux États-Unis.`,
          `Pour les nouvelles demandes, Resend achemine le produit concerné, votre message, le code postal éventuellement fourni et votre adresse de réponse vers la boîte e-mail du service client hébergée par OVHcloud. Ces demandes ne sont pas adressées aux fournisseurs.`,
          `Aucune donnée n'est vendue ni cédée à des fins publicitaires.`,
        ],
      },
      {
        title: "Avis clients",
        paragraphs: [
          `Après une commande, le client peut laisser un avis sur les produits achetés via un lien personnel. Ce lien repose sur un jeton associé à la commande et à l'adresse email du client, valable 45 jours ; il sert uniquement à vérifier que l'avis provient d'un acheteur réel.`,
          `Si l'avis est publié après modération, seuls le prénom du client, la note et le texte de l'avis apparaissent sur la fiche produit. Déposer un avis est entièrement facultatif : ce traitement repose sur le consentement (article 6.1.a du RGPD).`,
          `Le client peut demander à tout moment la modification ou la suppression de son avis en écrivant à ${champ("email")}.`,
        ],
      },
      {
        title: "Favoris et statistiques",
        paragraphs: [
          `Les favoris sont enregistrés uniquement dans le navigateur du visiteur : rien n'est transmis au serveur et aucun profil de navigation n'est constitué.`,
          `Le site n'utilise aucun identifiant visiteur : l'identifiant déposé par une ancienne version du site a été supprimé et le code efface celui des visiteurs qui en portaient encore un.`,
        ],
      },
      {
        title: "Durée de conservation",
        paragraphs: [
          `Les données de commande sont conservées le temps nécessaire au traitement puis archivées conformément aux obligations comptables et fiscales, soit dix ans pour les pièces justificatives.`,
          `Les demandes du service client sont conservées trois ans à compter du dernier échange.`,
        ],
      },
      {
        title: "Cookies et stockage local",
        paragraphs: [
          `Le site n'utilise aucun cookie. Il écrit trois informations dans le stockage local du navigateur : les articles du panier, le mode de livraison choisi et la liste des produits mis en favoris. Ces trois stockages restent sur l'appareil du visiteur, ne sont pas transmis au serveur en dehors de la validation de la commande, et sont strictement nécessaires aux services demandés par le visiteur : ils sont exemptés de consentement (article 82 de la loi Informatique et Libertés).`,
          `Le mode de livraison mémorisé est effacé automatiquement après la confirmation de la commande.`,
          `Aucun outil de mesure d'audience ni de publicité ciblée n'est installé sur le site à ce jour. Si un tel outil devait l'être, un bandeau de consentement serait mis en place au préalable.`,
        ],
      },
      {
        title: "Vos droits",
        paragraphs: [
          `Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité de vos données. Pour les exercer, écrivez à ${champ("email")}.`,
          `Vous pouvez introduire une réclamation auprès de la Commission nationale de l'informatique et des libertés (CNIL), 3 place de Fontenoy, 75007 Paris — www.cnil.fr`,
        ],
      },
    ],
  },
};
