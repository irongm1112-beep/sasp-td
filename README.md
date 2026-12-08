# SASP — Training Division

Site de la Training Division du SASP : formations, documents, questionnaires, et un espace instructeur (Police Academy, cadets, rapports, votes, cartes de service).

Le site est hébergé gratuitement sur **GitHub Pages**. Les données (cadets, votes, notes, comptes instructeurs) sont dans **Firebase**, gratuit lui aussi (plan Spark, sans carte bancaire).

Compte environ 15 minutes pour tout installer.

---

## 1. Créer la base Firebase

1. Va sur <https://console.firebase.google.com> → **Créer un projet** → nom (ex. `sasp-td`) → désactive Google Analytics → **Créer le projet**.
2. Menu de gauche : **Créer > Authentication** → **Commencer** → onglet **Mode de connexion** → **Ajouter un fournisseur** → **Anonyme** → active-le → **Enregistrer**.
3. Menu de gauche : **Créer > Firestore Database** → **Créer une base de données** → emplacement `europe-west1 (Belgique)` → **mode production** → **Créer**.
4. Onglet **Règles** : efface tout, colle le contenu de `firestore.rules` → **Publier**. (Rien à modifier dedans.)
5. **Créer le premier code d'accès instructeur** — onglet **Données** :
   - **+ Commencer une collection** → ID de collection : `secret` → **Suivant**
   - ID du document : `code`
   - Champ : `code` · Type : `string` · Valeur : ton code (6 caractères minimum, ex. `Academy2026`)
   - **Enregistrer**
6. Roue dentée ⚙️ → **Paramètres du projet** → **Vos applications** → icône **`</>`** → nom → **Enregistrer l'application** (sans Firebase Hosting). Garde le bloc `firebaseConfig` ouvert.

## 2. Remplir `config.js`

Remplace les 4 `COLLE_ICI` par les valeurs `apiKey`, `authDomain`, `projectId` et `appId` de ton `firebaseConfig`.

> La clé `apiKey` n'est pas un secret. La sécurité vient des règles de l'étape 1.4.

## 3. Mettre le site sur GitHub

1. Sur <https://github.com> → **New repository** → nom (ex. `sasp-td`) → **Public** → **Create repository**.
2. **uploading an existing file** → glisse tous les fichiers du dossier → **Commit changes**.
3. **Settings > Pages** → *Source* : **Deploy from a branch** → `main` / `(root)` → **Save**.
4. Après 1 à 2 minutes : `https://TON-PSEUDO.github.io/sasp-td/`.
5. Dans Firebase : **Authentication > Paramètres > Domaines autorisés** → **Ajouter un domaine** → `TON-PSEUDO.github.io`.

## 4. Se connecter en instructeur

**Espace instructeur** → **Nom**, **Matricule** et **code d'accès** → **Se connecter**.

- Tous les instructeurs utilisent **le même code** : donne-le-leur.
- La première fois, va dans **Formations** : un bouton **Importer le contenu d'exemple** remplit le site.
- Pour **changer le code** : bouton **Changer le code d'accès** en haut de l'Espace instructeur. Tous les instructeurs connectés sont alors déconnectés et doivent entrer le nouveau code.
- La connexion reste active sur l'appareil jusqu'à **Se déconnecter** ou un changement de code.
- Ton nom et ton matricule s'affichent sur les rapports, notes et votes que tu fais.

---

## Bon à savoir

- **Visiteurs et cadets** : pas de connexion, ils voient le site et passent les questionnaires.
- **Code oublié** : Firebase > Firestore Database > Données > `secret` > `code` → modifie la valeur du champ `code`.
- **Sécurité** : le code n'est jamais lisible depuis le site ; la base refuse toute modification sans le bon code. Choisis un code assez long (8 caractères ou plus).
- **Images** : réduites automatiquement. **PDF** de moins de 700 Ko, sinon mets un lien (Google Drive…).
- **Gratuit** : environ 50 000 lectures et 20 000 écritures par jour, largement assez pour un serveur RP.
- **Modifier le site** : modifie les fichiers sur GitHub (icône crayon) ; mise à jour en 1 à 2 minutes.
