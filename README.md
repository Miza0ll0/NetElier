<p align="center">
  <img src="docs/assets/logo.svg" alt="Netelier — l'atelier réseau" width="480" />
</p>

<h1 align="center">Netelier — l'atelier réseau gratuit, dans le navigateur</h1>

Netelier est une école en ligne **gratuite** pour apprendre le réseau, Linux, la cybersécurité et le dépannage d'entreprise. Tout se passe dans un onglet : un vrai terminal Cisco simulé, une topologie qui réagit aux pings, des cours courts suivis d'un lab, des salles Linux et cybersécurité, des tickets d'incident, un constructeur réseau façon Packet Tracer, des rangs, des défis hebdomadaires et des entraînements illimités.

Chaque personne crée un compte pour conserver sa progression (labs, leçons, tickets, salles, scores) dans une base de données. Un administrateur voit la liste des comptes inscrits et leur avancement.

> **Documentation complète** : [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) — toutes les fonctionnalités, les fonctions du code, l'architecture et le fonctionnement interne.

---

## Aperçu

| | |
|---|---|
| **Type** | Application web (React + Vite + TypeScript) |
| **Comptes** | E-mail + mot de passe ou Google (Firebase Authentication), e-mail vérifié à l'inscription |
| **Base de données** | Postgres (Neon) via les fonctions Vercel |
| **Hébergement** | Vercel (site + fonctions serverless) |
| **Prix** | 100 % gratuit |
| **Langue** | Français |

Démo statique (sans comptes, car sans fonctions serveur) : https://reseaux-lab-1z934g.freebuff.site  
Pour utiliser les comptes et la progression, ouvrez le site déployé sur Vercel.

---

## Ce que contient le site

### Quatre écoles, 38 leçons, un lab après chaque leçon

| École | Leçons | Thèmes |
|---|---|---|
| Réseau & CCNA | 12 | Découverte, câbles, IP, sous-réseaux, VLAN, trunk, routage, port security, ACL, dépannage, plan d'adressage, construire un réseau de zéro |
| Linux & Administration | 6 | Terminal, recherche, permissions, services, journaux, administration |
| Cybersécurité | 11 | Cadre légal, reconnaissance, web, secrets, SOC, XSS, privilèges Linux, phishing, rançongiciel, défense, parcours |
| Dépannage entreprise | 9 | Méthode, couche 2, sécurité, routage, VLAN après déménagement, refus implicite d'ACL, route par défaut, port en err-disabled, entreprise |

Chaque leçon tient en 5 minutes : objectif, actions à faire (lab, salle, ticket ou entraînement), points clés, commandes utiles, astuce, puis bouton « Marquer la leçon comme terminée ».

### Pratique

- **16 laboratoires réseau guidés** : CLI Cisco simulé, topologie cliquable, objectifs à valider, indices, commandes de solution. VLAN, trunks 802.1Q, routage statique, route de retour, port security, ACL standard et étendue, route par défaut, mise en service, capstone.
- **10 tickets de dépannage d'entreprise** : un incident réaliste avec priorité, entreprise, service, impact ; on diagnostique et on répare dans le terminal. Derniers ajouts : imprimante dans le mauvais VLAN, ACL qui oublie son `permit ip any any`, route par défaut manquante, port en err-disabled après un changement de poste.
- **8 salles Cybersécurité** : reconnaissance, clé exposée, portail vulnérable, analyse d'incident, livre d'or piégé (XSS), compte UID 0 oublié, mail de phishing, alerte rançongiciel. Console Linux simulée, étapes à valider (réponse courte, flag ou QCM), indices, points.
- **4 salles Linux** : navigation, recherche (grep, pipes), permissions, services (ip, ss, ps).
- **2 ateliers d'entraînement illimité** : sous-réseaux (réseau, diffusion, plage utilisable) et quiz CLI à choix multiples. Le quiz tire 8 questions parmi 48 et évite de reprendre celles des derniers quiz.
- **Constructeur réseau façon Packet Tracer** (`/constructeur`) : ajoutez postes, serveurs, commutateurs et routeurs, câblez-les, adressez les postes, configurez routeurs et VLAN dans le terminal, testez au ping. Trois défis à construire de zéro : réseau d'école (deux VLAN + routeur), PME (deux services isolés), agence multi-sites (deux routeurs, WAN /30, routes statiques).
- **Rangs & défis hebdomadaires** (`/rangs`) : 8 rangs (Novice à Expert Netelier) calculés à partir de l'XP gagnée dans toutes les activités, et 6 défis qui changent chaque semaine (un lab, un ticket, une salle cyber, une leçon, le quiz, les sous-réseaux).
- **Simulateur libre** : un réseau d'entreprise complet déjà fonctionnel (3 postes, 1 commutateur, 2 routeurs) à modifier sans consigne.
- **Parcours conseillé** : feuille de route en 8 étapes avec compteurs de progression.

### Terminal et confort

- **CLI Cisco simulé** : modes `>` (utilisateur), `#` (privilégié), `(config)`, `(config-if)`, `(config-vlan)`, `(config-line)`, `(config-std-nacl)` / `(config-ext-nacl)`. Abréviations IOS (`en`, `conf t`, `sh run`…), aide `?`, historique avec flèches haut/bas.
- **Topologie vivante** : chaque lien s'illumine quand un ping passe ; les échecs sont expliqués (pas d'IP, pas de route, VLAN, trunk, ACL, TTL, boucle, retour manquant…).
- **Bouton « Actions »** : dans le terminal réseau et la console Linux/cyber, il ouvre la liste des commandes prêtes pour le mode et l'équipement en cours. Un clic remplit la commande sans l'exécuter.
- **Touche Tab** : complète ou fait défiler les commandes possibles (réseau et Linux). Dans la console Linux, Tab complète aussi les chemins de fichiers et de dossiers (`cd sau` + Tab donne `cd sauvegardes/`).
- **Raccourcis** : boutons de commandes fréquentes au-dessus du terminal.

### Comptes et progression

- **Écran de connexion obligatoire** avant d'entrer dans le site : se connecter ou créer un compte (nom, e-mail, mot de passe de 8 caractères minimum). Les comptes sont gérés par **Firebase Authentication** : aucun mot de passe n'est stocké dans la base du site.
- **Vérification de l'e-mail** : à la création du compte, un lien de vérification à usage unique est envoyé par e-mail. Le site reste sur l'écran « Vérifiez votre e-mail » tant que l'adresse n'est pas vérifiée, avec un bouton pour renvoyer l'e-mail et un bouton « J'ai vérifié mon e-mail ». Le lien Firebase expire au bout de 3 jours (durée par défaut, non réglable).
- **Mot de passe oublié** : depuis l'écran de connexion, un lien à usage unique, valable 1 heure, est envoyé par e-mail. Le nouveau mot de passe se choisit sur la page sécurisée de Firebase, puis on revient sur le site.
- **Connexion avec Google** : bouton « Continuer avec Google » sur l'écran de connexion et d'inscription (popup, sélection de compte). Le compte Neon est créé ou mis à jour comme pour l'e-mail/mot de passe.
- **Page « Mon profil » (`/profil`)** : affiche le nom, l'e-mail et la date de création ; permet de modifier le nom d'affichage ; boutons « Réinitialiser ma progression » (double confirmation) et « Supprimer mon compte ».
- **Badges, XP et série** : badges calculés à partir de la progression (premier lab, 10 tickets, score parfait au quiz, explorateur cyber…), XP totale et nombre de jours consécutifs d'activité (streak) affichés sur le profil.
- **Notes personnelles** : bloc-notes dans chaque leçon et chaque lab, enregistré dans la progression.
- **Mode révision des erreurs** : le quiz enregistre les questions ratées ; un bouton permet de refaire uniquement ces questions.
- **Classement (`/classement`)** : top 10 des utilisateurs selon les labs, tickets et scores au quiz, sans exposer les e-mails.
- **Certificat PDF** : quand tous les labs sont terminés, bouton « Télécharger mon certificat » (généré côté client).
- **PWA** : Netelier est installable sur téléphone et PC grâce à `public/manifest.json`.
- **Progression liée au compte** : chaque utilisateur retrouve ses labs, leçons, tickets, salles, scores et série sur tout appareil. Enregistrement automatique 1,2 s après chaque modification, avec cache local et bouton « Synchroniser maintenant ».
- **Page « Utilisateurs » (admin)** : visible seulement pour les administrateurs. Liste des comptes avec nom, e-mail, rôle, date d'inscription, dernière connexion, nombre de labs, leçons, tickets et salles terminés, score au quiz et date de dernière mise à jour de la progression. Recherche par nom/e-mail, tri par dernière connexion ou meilleur score au quiz, export CSV, suppression d'un utilisateur (avec confirmation).

---

## Stack technique

| Côté | Outils |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, React Router 7, lucide-react, polices Inter / Space Grotesk / JetBrains Mono |
| Backend | Fonctions serverless Vercel (`api/`, API Node `req`/`res`) |
| Base de données | Postgres Neon via `@neondatabase/serverless` |
| Authentification | Firebase Authentication (mots de passe gérés par Google, vérification d'e-mail, mot de passe oublié) ; le serveur vérifie le jeton Firebase (RS256, clés publiques Google) |
| Hébergement | Vercel (build `npm run build`, dossier `dist`) |

## Démarrage local

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev       # http://localhost:3000 (interface seulement, sans les fonctions /api)
npm run build     # vérification TypeScript + build de production dans dist/
npm run preview   # prévisualiser le build
```

Le serveur Vite ne fournit pas les routes `/api/*` : en local, l'écran affiche « Connexion indisponible ». Pour tester les comptes et les routes `/api/*` en local, utilisez `npx vercel dev` (avec une base Neon et les variables `VITE_FIREBASE_*`).

## Variables d'environnement (Vercel)

À ajouter dans **Project Settings → Environment Variables**, puis redéployer.

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | Oui | Chaîne de connexion Postgres Neon (ou `POSTGRES_URL` en secours) |
| `ADMIN_EMAIL` | Non | E-mail promu automatiquement administrateur |
| `VITE_FIREBASE_API_KEY` | Oui | Clé API web Firebase (visible dans le navigateur, ce n'est pas un secret) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Oui | Domaine d'authentification Firebase, ex. `mon-projet.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Oui | Identifiant du projet Firebase ; sert aussi au serveur pour vérifier les jetons |
| `VITE_FIREBASE_APP_ID` | Oui | Identifiant de l'application web Firebase |
| `FIREBASE_PROJECT_ID` | Non | Remplace `VITE_FIREBASE_PROJECT_ID` côté serveur si vous préférez une variable distincte |

Les variables `VITE_*` sont intégrées au site au moment du build : après les avoir ajoutées ou modifiées dans Vercel, **relancez un déploiement**. Les quatre valeurs se trouvent dans la console Firebase (Paramètres du projet → Vos apps → application Web).

Sans `DATABASE_URL`, les fonctions répondent `503 database_not_configured` et le site affiche un message clair. Les tables `users` (avec la colonne `firebase_uid`) et `user_progress` sont créées ou migrées automatiquement au premier appel. Les anciennes tables `sessions` et `password_resets` ne sont plus utilisées.

Le **premier compte créé** sur le site devient administrateur. Si `ADMIN_EMAIL` est défini, ce compte devient aussi administrateur à la connexion.

> Ne mettez jamais la chaîne de connexion dans le dépôt : uniquement dans les variables Vercel.

### Configurer Firebase (une seule fois)

1. Ouvrir [console.firebase.google.com](https://console.firebase.google.com) → **Ajouter un projet** (Google Analytics n'est pas nécessaire).
2. **Build → Authentication → Commencer**, puis onglet **Sign-in method** → activer **E-mail/Mot de passe** → Enregistrer.
3. Onglet **Settings → Authorized domains** → **Add domain** : ajouter le domaine Vercel du site (`VOTRE-SITE.vercel.app`). Garder `localhost` pour le développement local.
4. **Paramètres du projet** (roue dentée) → **Général** → **Vos apps** → icône Web `</>` → enregistrer l'application « Netelier » → copier `apiKey`, `authDomain`, `projectId` et `appId` dans les variables Vercel ci-dessus.
5. Facultatif : **Authentication → Templates** pour changer l'objet ou le texte des e-mails. L'expéditeur par défaut est `noreply@VOTRE-PROJET.firebaseapp.com` ; aucun domaine n'est à acheter ni à vérifier.
6. Relancer le déploiement Vercel.

Aucune clé privée ni fichier de compte de service n'est nécessaire : le serveur vérifie les jetons Firebase avec les clés publiques de Google et l'identifiant du projet. Les liens des e-mails (vérification, mot de passe oublié) passent par la page hébergée de Firebase puis renvoient sur le site.

## Déploiement Vercel

Le dépôt contient déjà `vercel.json` :

- framework : Vite (`npm run build`, dossier `dist`)
- fonctions serverless : dossier `api/` (`api/auth.js`, `api/admin-users.js`, `api/progress.js`)
- routes `/api/*` servies par les fonctions ; toute autre route renvoie vers `/index.html` (application monopage)
- code partagé dans `api/_lib/` (non exposé comme route)

Importez le dépôt GitHub dans Vercel, ajoutez `DATABASE_URL` et les quatre variables `VITE_FIREBASE_*`, déployez, puis créez le premier compte.

### Vérifier que la base répond

1. Ouvrir `https://VOTRE-SITE.vercel.app/api/auth` dans le navigateur.
   - `{"error":"unauthenticated"}` : la fonction Vercel joint la base Neon et les tables sont prêtes.
   - `{"error":"database_not_configured"}` : `DATABASE_URL` manque ou le site n'a pas été redéployé.
   - Page HTML du site : les fonctions ne sont pas déployées.
2. Se connecter avec le compte admin : la page **Utilisateurs** doit lister les comptes.
3. Créer un autre compte et valider une leçon : la ligne correspondante apparaît dans `users` et `user_progress` dans Neon.

## Structure du projet

```text
.
├── index.html
├── vercel.json
├── public/
│   └── manifest.json      # PWA
├── api/
│   ├── auth.js            # GET/PUT/DELETE /api/auth
│   ├── admin-users.js     # GET/DELETE /api/admin-users
│   ├── leaderboard.js     # GET /api/leaderboard
│   ├── progress.js        # GET/PUT /api/progress
│   └── _lib/              # db.js (Neon + schéma), auth.js (comptes liés à Firebase), firebase.js (vérification des jetons), http.js (helpers req/res)
├── src/
│   ├── App.tsx             # Routes et portail de connexion
│   ├── main.tsx            # AuthProvider + ProgressProvider + Router
│   ├── types.ts            # Types réseau, labos, tickets, CLI
│   ├── lib/                # cli.ts, network.ts, cyber.ts, subnet.ts, auth.tsx, firebase.ts, progress.tsx
│   ├── components/         # Layout, Terminal, Topology, Workbench, CyberConsole, etc.
│   ├── pages/              # Accueil, Cours, Labs, Dépannage, Cyber, Linux, Parcours, Admin…
│   ├── data/               # Contenu pédagogique (cours, labs, salles, tickets, quiz)
│   └── styles/             # Feuilles de style CSS
└── docs/
    └── DOCUMENTATION.md    # Documentation complète
```

## Routes principales

| Route | Page |
|---|---|
| `/` | Accueil (ou connexion si visiteur) |
| `/cours` et `/cours/:lessonId` | Les 4 écoles et une leçon |
| `/laboratoires` et `/laboratoires/:labId` | Liste des labs et espace de travail |
| `/depannage` et `/depannage/:ticketId` | Tickets et espace de travail |
| `/cybersecurite` et `/cybersecurite/:roomId` | Salles cybersécurité |
| `/linux` et `/linux/:roomId` | Salles Linux |
| `/parcours` | Parcours conseillé |
| `/simulateur` | Simulateur libre |
| `/constructeur` | Constructeur réseau (libre + 3 défis) |
| `/rangs` | Rangs, XP et défis de la semaine |
| `/entrainement/sous-reseaux` | Atelier sous-réseaux |
| `/entrainement/quiz-cli` | Quiz CLI |
| `/admin` | Utilisateurs (administrateur seulement) |
| `/profil` | Mon profil (connecté) |
| `/classement` | Classement top 10 (connecté) |

## API

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/auth` | Profil de l'utilisateur connecté (crée ou met à jour le compte Neon au besoin) |
| `PUT` | `/api/auth` | Met à jour le nom d'affichage |
| `DELETE` | `/api/auth` | Supprime le compte et sa progression |
| `GET` | `/api/admin-users` | Liste des comptes et statistiques (admin) |
| `DELETE` | `/api/admin-users` | Supprime un utilisateur (admin) |
| `GET` | `/api/leaderboard` | Top 10 des utilisateurs (connecté) |
| `GET` | `/api/progress` | Progression de l'utilisateur connecté |
| `PUT` | `/api/progress` | Enregistre la progression de l'utilisateur connecté |

Toutes les routes `/api/*` attendent l'en-tête `Authorization: Bearer <jeton Firebase>` (ajouté automatiquement par `authFetch` dans `src/lib/firebase.ts`). L'inscription, la connexion, la déconnexion, la vérification d'e-mail et le mot de passe oublié se font directement avec le SDK Firebase côté navigateur.

## Licence et esprit

Projet pédagogique. Les exercices sont simulés dans le navigateur ; n'utilisez les techniques de cybersécurité que sur des systèmes pour lesquels vous avez une autorisation.
