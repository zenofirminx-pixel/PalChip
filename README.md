# Pal Messenger Web

Version web de Pal Messenger, reconstruite à partir de l'application Android fournie dans `Pal-Messenger-Android.zip`.

## Technologies

- React 18
- Vite 6
- JavaScript / JSX
- Lucide React
- CSS responsive

## Backend existant

Par défaut, les appels `/api/*` sont relayés vers le backend existant `https://backend-two-teal-20.vercel.app` par le proxy Vite en local et par une règle Vercel en production. Le navigateur appelle ainsi le même domaine que l'interface, ce qui évite de dépendre de cookies tiers entre deux domaines Vercel.

Pour utiliser une autre API directement, copier `.env.example` vers `.env` et définir `VITE_API_BASE_URL`.

L'application réutilise les routes présentes dans les repositories Android :

- Authentification : `/api/auth/*`
- Profil : `/api/profile`, `/api/profile/avatar`
- Réseau social : `/api/social/*`
- Pal AI : `/api/assistant/*`
- Traduction : `/api/translation/translate` (route disponible dans le backend Android, pas encore exposée comme écran web)

Les requêtes utilisent `credentials: 'include'`, le cookie de session et le jeton CSRF récupéré via `/api/auth/csrf`. Le proxy conserve les appels API sur le domaine de la version web. Le backend doit néanmoins accepter l'origine publique du site dans sa politique de sécurité et fournir les cookies de session avec des attributs compatibles avec le domaine public.

## Démarrer en local

```bash
npm install
npm run dev
```

## Vérifier et construire

```bash
npm run build
npm run preview
```

Le projet est configuré pour Vercel avec un fallback SPA afin que les liens de profils fonctionnent lors d'un accès direct.

## Liens de profil

Un profil peut être partagé avec cette forme :

`https://votre-domaine/Pal.@nomutilisateur`

Le chemin est résolu par l'application web et le profil est recherché à partir du nom d'utilisateur via la route de recherche existante. L'accès au profil nécessite actuellement une session valide, comme dans l'application Android dont les routes sociales sont authentifiées.

## Fonctionnalités présentes

- Connexion, inscription, vérification de compte et étape 2FA à la connexion.
- Fil d'actualité, publication texte/photo, likes, commentaires, favoris.
- Stories photo et lecture des stories (expiration gérée par le backend).
- Recherche de personnes, profils publics, demandes d'amitié et ouverture de conversations.
- Messagerie texte et photo avec actualisation périodique.
- Notifications.
- Pal AI avec historique.
- Paramètres de profil, photo, langue, favoris et authentification à deux facteurs.
- Interface responsive avec navigation mobile.

## Limites à connaître avant le déploiement

- Le dépôt Android ne contient pas le code du backend. Les routes et payloads ont été repris des repositories Android fournis ; les réponses serveur doivent être testées en environnement réel.
- Le backend doit autoriser le domaine web dans sa configuration CORS et permettre les cookies cross-origin (`credentials`). Si le navigateur bloque le cookie, la connexion web ne pourra pas persister même si la connexion Android continue de fonctionner.
- Le proxy Vercel réduit les problèmes de cookies cross-site. Il faut tout de même valider que les en-têtes `Set-Cookie` émis par le backend sont acceptés après réécriture et que la politique d'origine/CSRF du backend accepte le domaine web.
- Les profils partagés sont résolus après authentification, car la route de recherche utilisée dans l'application Android est protégée.
- Les appels à l'API sont centralisés dans `src/api.js` pour faciliter les ajustements sans disperser les routes.
