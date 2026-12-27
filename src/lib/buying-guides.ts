export const buyingGuides = [
  {
    slug: "rangement",
    category: "Cuisine",
    title: "Quelles boîtes choisir pour un petit placard ?",
    lead: "Une boîte peut tenir sur l’étagère et rester coincée derrière la porte. Pour ranger vos provisions, commencez par mesurer le passage que chaque boîte devra emprunter.",
    steps: [
      {
        title: "Mesurez l’ouverture utile",
        body: "Ouvrez la porte comme vous le faites en cuisinant. Mesurez la largeur entre la charnière et le montant opposé, puis la hauteur libre sous l’étagère du dessus.",
      },
      {
        title: "Repérez les obstacles",
        body: "Mesurez la profondeur jusqu’au premier obstacle, en tenant compte du panier fixé sur la porte. Comparez ces mesures aux dimensions extérieures des boîtes, couvercles et poignées compris.",
      },
      {
        title: "Composez une rangée modulable",
        body: "Choisissez des boîtes de même profondeur et de largeurs différentes. Découpez leurs bases dans du carton et disposez-les côte à côte. Vérifiez que vous pouvez saisir celle du milieu sans déplacer ses voisines.",
      },
    ],
    example: "Si votre étagère mesure 46 cm de large et que la charnière en occupe 3, il reste 43 cm de passage. Deux boîtes de 15 cm et une de 10 cm occupent 40 cm. Vous gardez 3 cm de jeu à répartir.",
    checklist: ["Ouverture mesurée porte ouverte", "Profondeur vérifiée porte fermée", "Poignées accessibles"],
  },
  {
    slug: "bureau",
    category: "Bureau",
    title: "Comment installer un portable sur un bureau étroit ?",
    lead: "Avant de choisir un support et un hub USB-C, posez sur le bureau ce que vous utilisez ensemble. Un écran externe peut changer les branchements nécessaires et la place disponible.",
    steps: [
      {
        title: "Comptez les prises nécessaires",
        body: "Listez les appareils qui doivent rester branchés, du clavier au chargeur. Notez le type de prise de chacun et les ports encore libres sur le portable. Le hub doit couvrir la différence.",
      },
      {
        title: "Vérifiez le trajet de l’image",
        body: "Pour un hub USB-C avec sortie HDMI, vérifiez dans la notice du portable que le port choisi transmet la vidéo. Comparez ensuite la sortie du hub, le câble et l’entrée de l’écran, y compris la résolution souhaitée.",
      },
      {
        title: "Dessinez le support sur le bureau",
        body: "Délimitez son emprise avec du papier. Posez le clavier devant et vérifiez que les câbles ont assez de place pour tourner sans buter contre le mur.",
      },
    ],
    example: "Sur un bureau de 50 cm de profondeur, un support de 24 cm et un clavier de 16 cm occupent 40 cm. Si les câbles prennent 6 cm derrière le support, il reste 4 cm devant le clavier.",
    checklist: ["Prises comptées", "Sortie vidéo et écran compatibles", "Place réservée aux câbles"],
  },
  {
    slug: "sorties",
    category: "Sorties",
    title: "Quelle gourde emporter dans votre sac à dos ?",
    lead: "Pour une sortie à la journée, choisissez le sac et la gourde ensemble. Vous pourrez ainsi attraper votre boisson sans sortir le pique-nique ni poser votre veste par terre.",
    steps: [
      {
        title: "Préparez vos affaires",
        body: "Rassemblez le repas, la veste et les accessoires prévus. Mesurez votre boîte à déjeuner dans le sens où vous la transporterez. Vérifiez qu’elle passe par l’ouverture du sac et repose à plat au fond.",
      },
      {
        title: "Comparez les dimensions de la gourde",
        body: "Relevez son diamètre maximal et sa hauteur avec le bouchon. Pour une poche latérale, faites un essai avec une bouteille de même diamètre. Vérifiez que la poche la retient quand vous vous penchez.",
      },
      {
        title: "Pesez le sac chargé",
        body: "Remplissez la bouteille d’essai, ajustez les bretelles et marchez quelques minutes. Si le sac tire d’un côté, déplacez un objet lourd vers le centre et essayez à nouveau.",
      },
    ],
    example: "Si le sac et vos affaires pèsent 2 kg, une gourde vide de 250 g remplie de 750 ml d’eau ajoute environ 1 kg. Vous porterez donc environ 3 kg au départ.",
    checklist: ["Repas rangé à plat", "Gourde accessible et bien tenue", "Sac essayé une fois rempli"],
  },
] as const;
