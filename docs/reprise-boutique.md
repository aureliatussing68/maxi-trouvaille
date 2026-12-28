# Maxi Trouvaille · Exploitation du parcours d’achat

## Mise en ligne progressive

1. Vérifier la révision réellement déployée et comparer les modifications locales éventuelles. Sauvegarder la base à jour avec son historique de commandes, tester sa restauration sur une base distincte et conserver le déploiement précédent.
2. Relier la préversion à sa propre base PostgreSQL. Vérifier la création des tables et index par le rôle utilisé. Ne jamais copier de secrets ou de lignes clients dans le dépôt. Utiliser uniquement des clés Stripe de test et désactiver CJ et les e-mails sortants sur cette préversion.
3. Vérifier sur l’URL hébergée le parcours sans achat, puis un produit de test autorisé, le formulaire, le paiement Stripe de test, son retour, le rejeu du webhook et l’expiration d’une session impayée. Contrôler les tableaux d’administration avec les droits prévus.
4. Mettre la vitrine en ligne avec `MAXI_VERIFIED_STOCK={}` pour recueillir les demandes sans encaisser. Confirmer l’arrivée d’une demande dans `/admin/messages` et la délivrance de l’alerte sur une boîte accessible au commerçant.
5. Pour chaque référence à rouvrir, consigner hors dépôt la variante et les photos exactes, le devis daté, le coût livré, le délai, la zone desservie, les retours, le suivi, la disponibilité, les documents produit et le mode de financement. Contrôler la marge après port, taxes applicables, commissions, incidents et retours. Effectuer un premier essai contrôlé avec un plafond d’une unité. Le catalogue importé seul ne vaut pas confirmation du fournisseur.

## Réglages côté serveur

| Fonction | Réglages et contrôles |
| --- | --- |
| Commandes | `DROPSHIPPING_ORDERS_DATABASE_URL` puis `POSTGRES_URL` ou `DATABASE_URL`. PostgreSQL est obligatoire pour la réservation et le paiement. |
| Demandes | `PRODUCT_MESSAGES_DATABASE_URL` puis `PRODUCT_STATS_DATABASE_URL`, `POSTGRES_URL` ou `DATABASE_URL`. Vérifier que la base sélectionnée est celle attendue. |
| Administration | `ADMIN_MODE=true`, HTTPS, utilisateur `admin` et `ADMIN_PASSWORD` aléatoire privé d’au moins 16 caractères. Désactiver le mode si inutile. |
| Paiement | `NEXT_PUBLIC_SITE_URL`, `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` de l’environnement. Uniquement en production, clé réelle et `STRIPE_ENABLE_LIVE_PAYMENTS=true`. |
| Notifications | `RESEND_API_KEY`, `EMAIL_FROM` vérifié et `EMAIL_REPLY_TO`. Les commandes payées exigent toujours `MAXI_ORDER_NOTIFICATION_EMAIL`. `MAXI_EMAILS_ENABLED=false` suspend les envois et empêche de nouvelles sessions réelles. |
| Demandes par courriel | En production, après enregistrement, seule la boîte du service client définie par `IDENTITE_LEGALE.email` reçoit le produit, le message et l’adresse indiquée par le client. Vérifier cette adresse avant de répondre. Les anciennes demandes ne sont jamais reprises. Hors Vercel, renseigner l’URL officielle dans `NEXT_PUBLIC_SITE_URL`. Tester la réception réelle et la fonction Répondre. En cas de refus d’envoi, la demande reste enregistrée et le formulaire propose un courriel direct. |
| Catalogue | `MAXI_VERIFIED_STOCK` est un objet JSON privé. Exemple fictif `{"article-test":1}`. Chaque clé désigne le slug exact. La valeur est le plafond **cumulé** depuis la mise en place du nouveau registre, séparément par environnement. Trois unités déjà vendues et deux encore disponibles donnent un plafond de cinq. Les quantités du catalogue et du fournisseur restent des plafonds supplémentaires. |
| Fournisseur | Garder `CJ_ENABLED=false` et `CJ_AUTOPAY=false` jusqu’à validation de chaque correspondance, zone et coût, puis autorisation de dépenses. Aucune commande automatique AliExpress. Pour les ventes manuelles, renseigner la référence fournisseur, puis le suivi réel. |

Les sept fiches écartées dans `src/lib/sale-policy.ts` exigent une correction du contenu et une revue avant réintégration. Modifier un plafond ne les réactive pas. Les changements de variables Vercel nécessitent un nouveau déploiement. Un plafond doit être retiré dès que le prix, le stock ou le délai ne peut plus être garanti.

## Stripe et suivi

Configurer `/api/stripe/webhook` avec `checkout.session.completed`, `checkout.session.async_payment_succeeded` et **`checkout.session.expired`**. Sans ce dernier événement les réservations abandonnées ne sont pas libérées automatiquement. Les sessions durent environ 31 minutes. Le retour navigateur ne confirme rien à lui seul.

- `dropshipping_orders` conserve les commandes. Une commande payée sans réservation concordante est à rapprocher manuellement.
- `maxi_order_units` conserve les réservations, ventes et libérations. Le retour depuis Stripe, une annulation dans le navigateur ou un remboursement ne remettent jamais automatiquement un produit en vente.
- `maxi_order_effects` distingue les confirmations clients, les alertes vendeur et les éventuelles transmissions CJ. `pending` signifie en attente, `started` résultat encore inconnu, `manual` intervention requise et `done` opération acceptée. Une acceptation par le transporteur de courrier ne garantit pas la réception.
- Dans `/admin/dropshipping`, vérifier d’abord les paiements sans référence et les alertes non terminées. En cas d’interruption après le début du traitement, contrôler l’historique chez le prestataire avant toute nouvelle tentative. Aucun rachat automatique en cas d’incertitude. Les commandes historiques déjà payées ne déclenchent pas de nouvel envoi lors d’un rejeu Stripe.
- Rapprocher régulièrement les paiements Stripe des commandes reçues, notamment après une interruption PostgreSQL. Un événement signé sans commande reconnue ou avec montant différent reçoit une erreur temporaire et demande une vérification.

## Essais reproductibles

Avec Node 24, installer les dépendances du projet et `tsx` en environnement de développement. Fournir une base PostgreSQL locale vide et jetable dont le nom suit le format `maxi_test_` puis des chiffres. Utiliser une nouvelle base à chaque exécution.

```sh
npm ci
npm install --no-save --package-lock=false tsx
MAXI_TEST_DATABASE_URL=postgres://localhost_user@127.0.0.1:5432/maxi_test_1 node --require tsx/cjs --test --test-force-exit scripts/shop-flow.test.mjs
npm run typecheck
npm run build
```

Les appels sortants Stripe et Resend sont simulés. Le test traite de véritables transactions PostgreSQL et des notifications signées avec une clé fictive. Deux erreurs de rapprochement volontairement provoquées sont attendues dans les journaux.

## Suspension et retour arrière

Vider les plafonds et désactiver les nouveaux paiements réels. Identifier les sessions encore ouvertes chez Stripe et les paiements à traiter. Maintenir le webhook et surveiller les notifications. Conserver les nouvelles tables et les commandes récentes. Ne restaurer ni une ancienne base ni un ancien flux d’encaissement sans rapprochement préalable.

## Catalogue du 27 décembre 2026

Les 189 suspensions réversibles de `src/lib/paused-listings.ts` s'ajoutent aux sept fiches en quarantaine. Le motif correspond au premier filtre bloquant. Les 34 articles conservés restent sur demande. Les trois nouveautés distinctes ouvrent un formulaire de prix livré sans panier. Le contact par courriel reste disponible en secours. Pour réintégrer une référence, contrôler la variante, les visuels et les droits, le coût TTC rendu, le stock, le suivi, la sécurité, les délais et les retours. En vente directe, appliquer ensuite les contrôles d'encaissement ci-dessus.

## Achat chez le marchand depuis la vitrine

Priorité aux références que le visiteur peut acheter. Le paiement a lieu chez le marchand, qui gère l’expédition et le retour. Les liens signalés comme affiliés peuvent donner lieu à une commission après attribution et validation. Aucun achat fournisseur, transfert de carte ou envoi de coordonnées par la boutique. Les demandes historiques restent accessibles depuis les fiches et les nouveautés. Les anciens prix sur demande sont masqués.

### État et mise en service

Au dernier contrôle du tableau de bord, les trois demandes de partenariat (AliExpress FR, JAPANNEXT FR et UGREEN FR) attendaient une décision. La présence du code ne confirme ni l’adhésion ni une commission. Revoir les statuts à chaque reprise. Déploiement initial sans offre activée.

1. Confirmer le programme **actif** et les conditions du compte dans Awin. Contrôler la destination exacte, la variante, le prix final, le stock et la livraison en France. Valider le suivi dans les outils Awin sans effectuer d’achat ni générer de trafic artificiel.
2. Pour le flux automatisé, utiliser le [jeton personnel Awin](https://help.awin.com/apis/apidocs/api-authentication) côté serveur, dans la variable sensible de production Vercel `AWIN_PUBLISHER_TOKEN`. Il peut donner accès à plusieurs comptes. Ne jamais le copier dans le dépôt, une conversation, une URL, un rapport ou une variable publique. Utiliser un compte aux droits minimaux.
3. Définir `AWIN_APPROVED_OFFERS` en production avec uniquement les clés contrôlées, séparées par des virgules. Commencer par une seule référence. Redéployer. Sans ces deux variables ou en préversion Vercel, aucune interrogation Awin. Le fournisseur reçoit les clics sur le lien, aucune donnée du formulaire.
4. Vérifier la vitrine sur mobile et ordinateur, le libellé de commission et le bouton sur l’accueil, dans la boutique et sur le guide bureau. La destination doit être la bonne variante. Comparer les clics et les commandes attribués, validés et payés dans le rapport Awin. Ne compter ni les clics ni les ventes annulées comme un revenu.
5. Pour suspendre le flux, retirer la clé concernée ou vider `AWIN_APPROVED_OFFERS` puis redéployer. Un onglet déjà ouvert peut encore contenir une ancienne offre. Aucun basculement automatique vers Stripe ou vers un lien fournisseur.

| Programme | Clé | Référence | Plafond indicatif hors port |
| --- | --- | --- | --- |
| JAPANNEXT FR 83047 | ips238q | JN-IPS238Q | 145,00 € |
| JAPANNEXT FR 83047 | ips2152 | JN-IPS2152FHDR-T | 229,00 € |
| UGREEN FR 128037 | revodok8 | Revodok Pro 8 en 1 | 26,99 € |
| UGREEN FR 128037 | vertical20471 | Support 20471 | 20,99 € |

`src/lib/awin-feed.mjs` lit les [partenariats](https://help.awin.com/apidocs/list-partnerships-publishers) puis les [produits](https://help.awin.com/apidocs/search-products) à la demande. Cache de 15 minutes par instance, y compris si aucun résultat. Aucun contrôle en arrière-plan. Seuls les résultats exacts, neufs, disponibles, en euros et dotés d’un lien produit Awin reconnu pour cet éditeur et cet annonceur sont affichés. Un flux marchand absent, un autre format d’URL ou de prix, une réponse ambiguë ou une panne peuvent laisser la sélection vide malgré l’adhésion. Vérifier alors la réponse dans l’interface Awin sans enregistrer le jeton et sans inventer d’URL. Les outils de sélection manuelle des guides restent disponibles séparément.

Contrôle hors réseau avec `node scripts/awin-feed.test.mjs`. Les données sont simulées. Il reste à tester la vraie réponse du compte et l’attribution d’un clic autorisé après accord.

## Affiliation AliExpress France

Le parcours externe reste désactivé tant que le compte éditeur et le partenariat [Awin 26009](https://ui.awin.com/merchant-profile/26009) ne sont pas approuvés. Aucune commande automatique avec la carte du client. Ne jamais publier les identifiants de connexion, les clés API ou les coordonnées d'un acheteur.

1. Après acceptation, tester dans Awin un lien profond officiel vers l'URL exacte du produit. Vérifier la variante, la livraison en France, le vendeur, les conditions, les mentions du site, la rémunération et l'attribution dans le tableau de bord. N'utiliser que les visuels autorisés.
2. Dans `src/lib/affiliate-offers.ts`, renseigner l'identifiant **public** éditeur dans `settings.publisherId`. Chaque objet de `settings.offers` contient le slug, le lien public complet généré (`url`) et la date de fin de validité ou de prochain contrôle (`expiresAt`, UTC ISO avec millisecondes). Accepter seulement un lien HTTPS Awin complet avec awinmid, awinaffid et ued. Ne pas modifier un lien fourni pour faire passer le contrôle.
3. Vérifier en préproduction le marquage public, la destination et l'absence de bouton panier. Une offre inscrite bloque toujours Stripe, même après expiration. La carte pointe vers une route interne qui revalide l’offre au clic. Si elle a expiré, le visiteur revient à la boutique. La fiche reste consultable. Pour arrêter le partenariat, vider l'identifiant public et vérifier les plafonds avant de retirer des lignes.
4. Exécuter `node --require tsx/cjs --test scripts/affiliate-offers.test.mjs scripts/shipping-zone.test.mjs`, puis les tests de vente sur base locale. Aucun achat réel dans ces tests.


## Demandes de prix livré

- Le composant `SeasonalRequests` et les pages `/demande-prix/[slug]` partagent les trois références de `src/lib/seasonal-quotes.ts`. Un identifiant de demande commence par `devis-`. Aucune de ces références ne crée une fiche à vendre, un paiement ou une commande fournisseur.
- Le serveur contrôle la référence et le code postal métropolitain, conserve les zéros initiaux puis ajoute le code au texte du message. Il est obligatoire pour ces trois devis et facultatif sur une fiche du catalogue en attente. Aucun prix n’est attribué au devis. Le registre historique conserve une valeur technique de zéro et l’administration affiche « Prix à confirmer ».
- Les demandes suivent le circuit habituel de la boîte professionnelle. Les messages avec code postal ne passent pas par la préparation automatique de brouillon. Une panne de messagerie ne doit pas provoquer de deuxième envoi du même formulaire. L’adresse de secours reste disponible.
- Pour chaque modification, tester une demande valide et un doublon, une référence inconnue et une destination hors zone, puis contrôler la boîte destinataire, la référence et le champ de réponse en environnement isolé. Le scénario de `scripts/shop-flow.test.mjs` utilise une base PostgreSQL locale neuve et intercepte les envois.

## Rechercher un article et demander son prix

La boutique distingue les articles du catalogue, les références sur devis et les guides. Les recherches portent uniquement sur les informations publiques. Les trois devis restent hors du panier et du tri par prix. Pour ajouter une référence sur devis, renseigner son rayon dans `quoteCategories` et compléter les tests de recherche. Vérifier une recherche par référence, une recherche en plusieurs mots et une recherche sans résultat, sur mobile comme sur ordinateur.

Les guides proposent une demande pour le produit lié seulement s’il est public, sur demande, sans vente directe ni offre affiliée. Le visiteur choisit de joindre ou non ses mesures. Seules les saisies valides, visibles et différentes des exemples sont proposées pour relecture. Le résultat du calcul ne fait pas partie du message. Les mesures ne passent ni dans l’URL ni dans un service tiers de calcul. Après une modification, contrôler la case, la prévisualisation et la réinitialisation avant l’envoi.

Les liens d’aide au paiement ciblent `/faq#paiement`. Seul le parcours d’achat d’un panier valide doit conduire au règlement. Pour une offre affiliée, utiliser exclusivement le lien officiel validé et expliquer que le paiement a lieu chez le marchand.

## Plan de travail proposé à ATLAS

Répartir le travail sur une seule référence pilote. Les rôles ci-dessous décrivent des missions à attribuer par ATLAS. Ce document ne lance aucun agent. Conserver un relevé privé daté, une seule personne responsable de chaque prise de contact et un seul déploiement à la fois.

| Rôle | Travail attendu et critère de fin |
| --- | --- |
| ATLAS | Consulter les tâches et échanges déjà en cours. Choisir une fiche pilote et centraliser les preuves. Écarter les doublons avant de confier une action. |
| HUNTER | Identifier la variante exacte, les conditions, le stock daté et le coût livré en France. Vérifier les demandes déjà envoyées avant de rédiger une relance. |
| MIDAS | Calculer la contribution avec le devis réel, le coût des retours et la date de règlement. Signaler toute avance de fonds. Pour l’affiliation, établir l’assiette et la commission éligible. |
| PIXEL | Vérifier les dimensions, le visuel autorisé et la correspondance avec le guide. Distinguer les exemples des caractéristiques produit. |
| HERMES | En simulation, suivre la commande du paiement à la livraison et au retour. Vérifier le traitement d’un échec ou d’une réponse en double. Les anciennes commandes restent au dirigeant. |
| NOVA | Préparer une réponse à la demande de prix et une réponse en cas d’indisponibilité. Ne pas annoncer d’expédition sans justificatif. |
| TITAN | Contrôler le formulaire mobile, le suivi des clics autorisés en préversion et le blocage de l’encaissement hors stock validé. Vérifier la révision déployée. |
| VIRAL | Préparer une publication pour le guide retenu. Attendre une offre livrable ou un lien approuvé avant diffusion. |

Aucune remise en vente, dépense ou prise de contact ne découle de ce tableau. Une vente directe exige une preuve de livraison possible et de financement. Une offre affiliée exige l’accord du programme et un lien officiel dont le suivi a été contrôlé.
