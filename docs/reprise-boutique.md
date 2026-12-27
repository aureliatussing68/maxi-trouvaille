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
