# Activer l’administration des photos sur Vercel

La page `admin.html` est protégée par un cookie de session signé. Les secrets restent dans les variables d’environnement Vercel. Les photos et leur classement sont enregistrés dans `content/photos.json` et `assets/photos/uploads/` sur le dépôt GitHub ; chaque publication déclenche ensuite le déploiement Vercel habituel.

Dans **Vercel → projet RMJ → Settings → Environment Variables**, ajouter les variables suivantes pour Production et Preview :

| Variable | Valeur |
| --- | --- |
| `ADMIN_EMAIL` | L’adresse e-mail de l’administrateur |
| `ADMIN_PASSWORD` | Un mot de passe unique d’au moins 16 caractères |
| `SESSION_SECRET` | Une valeur aléatoire longue (générer avec `openssl rand -base64 48`) |
| `GITHUB_TOKEN` | Un jeton GitHub à accès limité à ce dépôt, avec **Contents: Read and write** |
| `GITHUB_OWNER` | Le nom du compte ou de l’organisation propriétaire du dépôt |
| `GITHUB_REPO` | Le nom du dépôt du site |
| `GITHUB_BRANCH` | `main` |

Après l’ajout ou la modification des variables, redéployer le projet. Ouvrir ensuite `/admin.html` sur le site et se connecter avec l’adresse et le mot de passe choisis. Le lien « Administration des photos » est dans le footer.

L’administrateur peut publier une image à la fois, choisir son événement ou en créer un, renseigner une date, et décider si elle apparaît aussi dans la sélection de la page d’accueil. Les images sont réduites avant publication.
