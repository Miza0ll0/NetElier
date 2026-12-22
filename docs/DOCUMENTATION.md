# Documentation Netelier

Cette documentation décrit toutes les fonctionnalités du site, les fonctions du code, l'architecture et le fonctionnement interne. Elle est faite pour être relue par quelqu'un qui découvre le projet ou qui doit le modifier.

Sommaire :

1. [Vue d'ensemble et architecture](#1-vue-densemble-et-architecture)
2. [Fonctionnalités détaillées](#2-fonctionnalités-détaillées)
3. [Le simulateur réseau Cisco](#3-le-simulateur-réseau-cisco)
4. [La console Linux et cybersécurité](#4-la-console-linux-et-cybersécurité)
5. [Contenu pédagogique](#5-contenu-pédagogique)
6. [Comptes, authentification et base de données](#6-comptes-authentification-et-base-de-données)
7. [Progression et synchronisation](#7-progression-et-synchronisation)
8. [Référence des fonctions du code](#8-référence-des-fonctions-du-code)
9. [Routes, API et codes d'erreur](#9-routes-api-et-codes-derreur)
10. [Configuration, déploiement et dépannage](#10-configuration-déploiement-et-dépannage)
11. [Limites connues](#11-limites-connues)

---

## 1. Vue d'ensemble et architecture

Netelier est une application monopage (SPA) React. Tout le contenu pédagogique et les simulateurs tournent dans le navigateur. Seuls l'authentification, la progression et la page administrateur passent par le serveur.

```text
┌──────────────────────── Navigateur ────────────────────────┐
│  React + Vite (dist/)                                      │
│  ├── AuthProvider       : Firebase Auth + synchro compte   │
│  ├── ProgressProvider   : progression + cache localStorage │
│  └── Pages & composants : cours, labs, salles, terminal…   │
└───────────────┬────────────────────────────────────────────┘
                │ Firebase Authentication (inscription, connexion,
                │ vérification d'e-mail, mot de passe oublié)
                │ fetch /api/*  (Authorization: Bearer <jeton>)
┌───────────────▼──────────────── Vercel ────────────────────┐
│  Fonctions serverless : api/*.js  (routes /api/*)           │
│  ├── auth.js         : GET/PUT/DELETE /api/auth             │
│  ├── admin-users.js  : GET/DELETE /api/admin-users          │
│  ├── leaderboard.js  : GET       /api/leaderboard          │
│  └── progress.js     : GET/PUT   /api/progress              │
│        └── _lib/db.js      (Neon, schéma auto)              │
│        └── _lib/firebase.js (vérification du jeton Firebase)│
│        └── _lib/auth.js    (compte Neon lié au compte Firebase)│
│        └── _lib/http.js    (helpers req/res JSON)           │
└───────────────┬────────────────────────────────────────────┘
                │ @neondatabase/serverless (HTTPS)
┌───────────────▼──────────────── Neon Postgres ─────────────┐
│  users (firebase_uid) · user_progress                      │
└────────────────────────────────────────────────────────────┘
```

Points clés :

- **Frontend** : React 19, TypeScript, Vite 8, React Router 7. Le point d'entrée est `src/main.tsx` (fournit `AuthProvider` et `ProgressProvider` autour du routeur) puis `src/App.tsx` (porte d'entrée de connexion et routes).
- **Fonctions Vercel** : fichiers `.js` dans `api/` exportant `default async function handler(req, res)` (API Node : `req.method`, `req.headers`, `req.body` ; réponses via `res.statusCode` et `res.end`). Le code partagé est dans `api/_lib/` (dossier ignoré par le routage Vercel). Aucun framework serveur n'est utilisé.
- **Base** : Postgres hébergé chez Neon, appelé avec `@neondatabase/serverless` (requêtes SQL par balises template). Le schéma est créé automatiquement à chaque démarrage à froid d'une fonction (`CREATE TABLE IF NOT EXISTS`).
- **Aucune dépendance de style** : le CSS est écrit à la main dans `src/styles/` (`base.css`, `home.css`, `pages.css`, `workspace.css`, `terminal.css`, `training.css`, `extra.css`, `styles.css`).

---

## 2. Fonctionnalités détaillées

### 2.1 Connexion et création de compte (`AuthPage.tsx`, `VerifyEmailPage.tsx`)

- Affichée avant tout le contenu aux visiteurs non connectés (`App.tsx`). L'authentification est assurée par **Firebase Authentication** (SDK web `firebase/auth`), configuré par les variables `VITE_FIREBASE_*`.
- Deux onglets : **Se connecter** et **Créer un compte**.
- Champs : nom affiché (2 à 60 caractères), e-mail (format vérifié, 254 caractères max), mot de passe (8 caractères minimum, 200 max).
- **Inscription** : `createUserWithEmailAndPassword`, puis le nom est enregistré dans le profil Firebase (`updateProfile`), puis `sendEmailVerification` envoie un lien à usage unique qui revient sur le site (`url: window.location.origin`). Le compte Firebase est créé immédiatement, mais l'accès au site reste bloqué.
- **Écran de vérification** (`VerifyEmailPage.tsx`) : tant que `emailVerified` est faux, l'utilisateur voit « Vérifiez votre e-mail » avec le bouton « J'ai vérifié mon e-mail » (`user.reload()`), « Renvoyer l'e-mail de vérification » et « Se déconnecter ». L'état est aussi vérifié au retour sur l'onglet et toutes les 5 secondes. Dès que l'adresse est vérifiée, le profil est synchronisé avec Neon et l'utilisateur entre dans le site.
- **Lien de vérification** : à usage unique, géré par Firebase. Il expire au bout de **3 jours** (durée par défaut de Firebase, non réglable depuis la console ni par le SDK web).
- **Mot de passe oublié** : le lien « Mot de passe oublié ? » ouvre un formulaire à e-mail qui appelle `sendPasswordResetEmail` (avec retour sur le site). Firebase envoie un lien à usage unique valable **1 heure** ; le nouveau mot de passe se choisit sur la page sécurisée de Firebase, puis l'utilisateur revient sur le site. La réponse affichée est toujours « envoyé », même si l'e-mail est inconnu (pas de révélation des comptes).
- **Déconnexion** : `signOut(auth)` ; le bouton est dans la barre du haut (icône) et sur la carte de compte de la page Parcours.
- Messages d'erreur en français : e-mail ou mot de passe incorrect, compte déjà existant, mot de passe trop court, e-mail invalide, nom trop court, trop de tentatives, domaine non autorisé dans Firebase, méthode E-mail/Mot de passe non activée, base non configurée, serveur injoignable.
- Si Firebase, les fonctions ou la base ne répondent pas, un écran « Connexion indisponible » s'affiche avec **Réessayer** et **Se déconnecter**.

### 2.2 Accueil (`Home.tsx`)

- Hero avec aperçu animé de console Cisco, chiffres clés (leçons, labs, salles, 0 €).
- Présentation des trois piliers : CLI réel, topologie réactive, progression liée au compte.
- Accès rapide aux 3 premiers labs, aux ateliers d'entraînement et au parcours.

### 2.3 Cours & labs (`Courses.tsx`, `CourseLesson.tsx`)

- Quatre écoles : Réseau & CCNA, Linux & Administration, Cybersécurité, Dépannage entreprise.
- Chaque école affiche son niveau, son nombre de leçons, sa durée totale, sa barre de progression et la liste ordonnée des leçons.
- Une leçon contient : objectif, actions à faire maintenant (lab, salle, ticket, entraînement ou défi du constructeur, avec indication « déjà validé »), « À retenir », commandes de la leçon, astuce, bouton « Marquer la leçon comme terminée », lien vers la leçon suivante.
- La validation d'une leçon est enregistrée dans `progress.lessons`.

### 2.4 Laboratoires (`Labs.tsx`, `LabWorkspace.tsx`)

- 16 labs guidés, classés par difficulté (Débutant, Intermédiaire, Avancé), durée, thèmes.
- Chaque lab définit :
  - une topologie initiale (équipements, interfaces, liens, VLAN, routes, ACL…),
  - des objectifs vérifiés automatiquement par des fonctions `check(state)` sur l'état courant du réseau,
  - des indices progressifs,
  - une solution par équipement (liste de commandes),
  - un plan d'adressage.
- L'espace de travail (`Workbench`) affiche la topologie cliquable, la fiche mission (objectifs validés en direct, indices pliables, solution, plan d'adressage) et le terminal.
- Quand tous les objectifs sont validés, le lab est marqué comme terminé (`progress.labs`) et un bouton mène au lab suivant.
- Le bouton **Réinitialiser** remet la topologie et les sessions terminal à l'état initial.

### 2.5 Dépannage d'entreprise (`Repairs.tsx`, `RepairWorkspace.tsx`)

- 10 tickets d'incident : INC-1042, INC-1057, INC-1063, INC-1071, INC-1078, INC-1084, INC-1091 (imprimante dans le mauvais VLAN), INC-1095 (refus implicite d'ACL), INC-1102 (route par défaut manquante), INC-1108 (port en err-disabled après remplacement du poste).
- Chaque ticket possède : priorité (Critique, Haute, Moyenne), catégorie, entreprise, service demandeur, impact métier, difficulté, durée estimée, topologie initiale en panne, objectifs, indices, solution.
- Même espace de travail que les labs ; la résolution complète est enregistrée dans `progress.tickets`.
- Un bouton mène au ticket suivant.

### 2.6 Cybersécurité (`CyberHome.tsx`, `CyberRoom.tsx`)

- 8 salles : Reconnaissance, Clé exposée, Portail vulnérable, Analyse d'incident, Le livre d'or piégé (XSS stocké), Le compte oublié (compte UID 0 et sudoers), Le mail qui a tout déclenché (phishing), Alerte rançongiciel (réponse à incident).
- Chaque salle contient : un brief, un objectif, une difficulté, une durée, des points, une ou plusieurs machines simulées (système de fichiers virtuel, adresses réseau, ports en écoute, processus), des commandes rapides et une liste d'étapes.
- Les étapes (`CyberTask`) sont de trois types : réponse courte (`text`), flag (`flag`) ou QCM (`choice`). Chaque étape a un indice et une explication affichée une fois validée.
- La console (`CyberConsole`) exécute les commandes sur la machine courante ; les étapes validées sont stockées dans `progress.cyberTasks[roomId]`. Quand toutes les étapes sont validées, la salle est enregistrée dans `progress.cyberRooms` et les points sont comptés.
- Un bandeau rappelle que tout est simulé et qu'il faut une autorisation pour agir sur de vrais systèmes.

### 2.7 Linux (`LinuxHome.tsx`, `CyberRoom.tsx`)

- 4 salles Linux construites sur le même moteur que les salles cyber : Navigation, Recherche, Permissions, Services.
- Commandes travaillées : `pwd`, `ls`, `cd`, `cat`, `grep`, `find`, pipes, `head`/`tail`, `wc`, `ip a`, `ss -tulpn`, `ps aux`, permissions, fichiers restreints, etc.
- Les salles partagent le même stockage de progression (`cyberRooms`, `cyberTasks`) et le même chemin d'accès (`/linux/:roomId`).

### 2.8 Parcours (`Paths.tsx`, `AccountCard.tsx`)

- Feuille de route en 8 modules (00 à 07) : cours et salles Linux, fondamentaux (sous-réseaux, quiz), commutation et VLAN, dépannage commuté, routage IP, sécurité réseau, dépannage entreprise et cybersécurité, simulateur libre.
- Vue d'ensemble : labs terminés, sous-réseaux réussis, meilleur score au quiz CLI.
- Carte de compte (`AccountCard`) : identité, rôle, date d'inscription, état de synchronisation (« Enregistré dans la base de données », « Enregistrement… », message d'erreur), bouton **Synchroniser maintenant**, bouton **Se déconnecter**.

### 2.9 Simulateur libre (`Sandbox.tsx`)

- Réseau d'entreprise prêt à l'emploi : PC-A, PC-B, PC-C, SW1, R1, R2, avec plan d'adressage, idées d'expériences et aide-mémoire.
- Aucun objectif : on modifie, on teste, on casse, on répare.
- Utilise le même `Workbench`, avec sauvegarde locale de l'état de travail.

### 2.10 Entraînement (`Training.tsx`, `SubnetTrainer.tsx`, `CliQuiz.tsx`)

- **Sous-réseaux** : questions générées à l'infini (IP + préfixe), réponse sur le réseau, la diffusion, la plage utilisable ou le nombre d'hôtes, correction détaillée, série en cours. Statistiques enregistrées : `subnetCorrect`, `subnetAnswered`, `subnetBestStreak`.
- **Quiz CLI** : 8 questions tirées parmi 48, options mélangées, explication pour chaque bonne réponse. Les identifiants des questions déjà vues sont conservés dans `localStorage` (`netelier:quiz:seen:v1`, 24 dernières) et exclus du tirage suivant : un nouveau quiz ne rejoue pas le précédent. Statistiques : `quizBest`, `quizTotal`, `quizAttempts`.

### 2.11 Administration (`Admin.tsx`)

- Accessible par l'entrée **Utilisateurs** du menu (réservée aux administrateurs) et par la route `/admin`.
- Un non-administrateur qui ouvre `/admin` voit un message « Accès réservé à l'administrateur » ; l'API renvoie `403 forbidden`.
- L'administrateur voit :
  - le nombre total de comptes, d'administrateurs et de comptes déjà connectés,
  - une recherche par nom/e-mail, un tri par dernière connexion ou meilleur score au quiz, un export CSV,
  - un tableau : utilisateur (nom, e-mail), rôle, date d'inscription, dernière connexion, nombre de labs, leçons, tickets et salles terminés, score au quiz, et date de mise à jour de la progression,
  - un bouton de suppression par utilisateur (avec confirmation),
  - un bouton **Actualiser**.

### 2.12 Navigation (`Layout.tsx`)

- Barre latérale sur ordinateur, tiroir coulissant sur mobile.
- Entrées : Accueil, Cours & labs, Laboratoires, Linux, Cybersécurité, Dépannage, Parcours, Simulateur libre, Constructeur réseau, Entraînement, Rangs & défis, plus **Utilisateurs** pour un admin.
- Fil d'Ariane dans la barre du haut, nom de l'utilisateur, compteur de labs terminés, bouton de déconnexion.
- Barre de progression des labs en bas de la barre latérale.

### 2.13 Constructeur réseau (`Builder.tsx`, `src/data/builder.ts`)

- Page `/constructeur`, accessible à tous les comptes connectés. Simulateur libre façon Packet Tracer : ajouter des équipements, les câbler, les configurer et tester.
- **Deux onglets** : *Construction libre* (aucun objectif) et *Défis réseau* (3 scénarios à construire de zéro).
- **Ajout d'équipements** : boutons Poste, Serveur, Commutateur, Routeur. Les identifiants sont automatiques par type (`R1`, `R2`…, `SW1`…, `PC1`…, `SRV1`…). Un poste naît avec `Fa0`, un commutateur avec `Fa0/1` à `Fa0/8` + `Gi0/1`, `Gi0/2` (VLAN 1), un routeur avec `Gi0/0` et `Gi0/1` éteintes.
- **Câblage** : formulaire « Relier deux équipements » (équipement A + interface ↔ équipement B + interface) ; un port ne porte qu'un câble. La liste des liens permet de couper un câble ; supprimer un équipement retire ses liens.
- **Adressage des postes** : panneau latéral (nom affiché, adresse IP, masque, passerelle). Les routeurs et commutateurs se configurent dans le terminal Cisco habituel (`enable`, `configure terminal`, `ip address`, `no shutdown`, `vlan`, `switchport access vlan`, `ip route`…).
- **Défis** (`builderScenarios`) :
  - `ecole` — Réseau d'école : R1, SW1, PC1, PC2 ; VLAN 10 ADMIN (192.168.10.0/24) et VLAN 20 ELEVES (192.168.20.0/24) ; inter-VLAN via R1.
  - `pme` — PME, deux services isolés : SW1, PC1, PC2 en VLAN 10 BUREAU (192.168.10.0/24), SRV1 en VLAN 20 SERVEURS (192.168.20.0/24) ; PC1 joint PC2 mais pas SRV1.
  - `agence` — Agence multi-sites : R1, R2, PC1, PC2 ; WAN 10.0.0.0/30 ; routes statiques dans les deux sens ; ping de bout en bout.
- Chaque défi affiche son plan d'adressage, ses étapes, ses objectifs vérifiés en direct et une barre de progression. Quand tous les objectifs sont validés, le défi est enregistré dans `progress.builders`.
- **Sauvegarde locale** : état réseau, sessions terminal, équipement actif et défi courant dans `netelier:builder:v1`. Bouton **Tout effacer** pour repartir d'un réseau vide. Un lien `/constructeur?scenario=<id>` ouvre directement un défi.

### 2.14 Rangs et défis hebdomadaires (`Ranks.tsx`, `src/data/ranks.ts`)

- Page `/rangs` : rang actuel, XP totale, barre de progression vers le rang suivant, échelle des 8 rangs (Novice 0 XP, Stagiaire 80, Technicien réseau 250, Administrateur réseau 600, Ingénieur réseau 1100, Architecte réseau 1800, Analyste SOC 2600, Expert Netelier 3600), détail de l'XP par activité.
- **Calcul de l'XP** (`computeXp`) : leçon terminée 10 XP, lab 40 XP, ticket 40 XP, salle cyber = points de la salle (100 à 300), salle Linux 40 XP, défi du constructeur 60 XP, meilleur score du quiz × 10 XP, bonne réponse en sous-réseaux × 2 XP.
- **Défis de la semaine** (`getWeeklyChallenges`) : 6 défis déterminés par la semaine ISO (année + numéro de semaine) : un lab, un ticket, une salle cyber, une leçon tirés des catalogues, plus « 7/8 au quiz CLI » et « 10 calculs de sous-réseaux réussis ». La sélection change chaque lundi ; un défi est validé si l'activité correspondante est déjà dans la progression.

---

## 3. Le simulateur réseau Cisco

### 3.1 Modèle de données (`src/types.ts`)

- `Device` : un équipement (`pc`, `server`, `switch`, `router`) avec nom, hostname, position, interfaces, VLAN, routes, passerelle, mots de passe (`enableSecret`), bannière, utilisateurs locaux, ACL, configuration console/VTY, configuration de démarrage.
- `InterfaceConfig` : nom, description, IP, masque, état `shutdown`, mode (`access`, `trunk`, `dynamic`), VLAN d'accès, VLAN autorisés sur trunk, VLAN natif, lien physique vers un autre équipement, `errDisabled`, port security, portfast, duplex, vitesse, ACL entrante/sortante.
- `AccessList` / `AclEntry` / `AclEndpoint` : ACL standard ou étendue avec entrées ordonnées (permit/deny, protocole, source, destination, port).
- `NetworkState` : dictionnaire des équipements par identifiant.
- `CliSession` : mode courant (`user`, `priv`, `config`, `interface`, `if-range`, `vlan`, `acl`, `line`), contexte (nom d'interface, VLAN, ACL…), lignes affichées, historique des commandes.
- `PingResult` / `PingFailCode` : résultat détaillé d'un ping (chemin, équipement source/destination, raison de l'échec).

### 3.2 Moteur de commandes (`src/lib/cli.ts`)

- Les commandes sont décrites par des définitions (`CommandDef`) : `usage`, `desc`, `pattern` (mots fixes ou arguments typés `iface`, `vlan`, `int`, `word`, `text`), `run(ctx)`, `doAllowed`.
- Chaque définition vit dans le mode où elle est valide ; les définitions sont construites à la demande par `buildModeDefs(mode, device, session)`.
- L'analyseur accepte les **abréviations non ambiguës** comme sur IOS (`en` → `enable`, `conf t` → `configure terminal`, `sh run` → `show running-config`, `int fa0/1` → `interface fa0/1`). Une aide `?` est disponible.
- `executeCommand(state, deviceId, session, raw)` :
  1. clone l'état pour ne jamais modifier l'état reçu,
  2. exécute la commande et ses effets (changement de mode, modification d'équipement, affichage),
  3. renvoie un `CommandResult` avec le nouvel état, la nouvelle session et un éventuel effet `ping`.

Modes gérés : utilisateur (`>`), privilégié (`#`), configuration globale `(config)`, interface `(config-if)`, plage d'interfaces `(config-if-range)`, VLAN `(config-vlan)`, ACL `(config-std-nacl)` / `(config-ext-nacl)`, ligne `(config-line)`.

Familles de commandes disponibles (112 définitions dans le code) :

| Famille | Exemples |
|---|---|
| Navigation de modes | `enable`, `disable`, `configure terminal`, `exit`, `end`, `do <commande>` |
| Diagnostic | `ping`, `show vlan [brief]`, `show interfaces [status|trunk|<iface>]`, `show ip interface brief`, `show ip route`, `show running-config`, `show startup-config`, `show version`, `show mac address-table`, `show spanning-tree [brief]`, `show port-security [interface <iface>]`, `show access-lists [nom]`, `show ip access-lists`, `show cdp neighbors`, `show history`, `help`, `clear` |
| Commutateur | `vlan <id>`, `name <nom>`, `no vlan <id>`, `interface <iface>`, `interface range <plage>`, `description`, `shutdown` / `no shutdown`, `switchport mode access|trunk|dynamic`, `switchport access vlan <id>`, `switchport trunk allowed vlan <liste>`, `switchport trunk native vlan <id>`, `switchport port-security`, `maximum`, `violation`, `mac-address sticky`, `clear port-security sticky`, `spanning-tree portfast`, `duplex`, `speed` |
| Routeur | `ip address <ip> <masque>`, `no ip address`, `ip route <réseau> <masque> <passerelle>`, `no ip route`, `ip default-gateway`, `ip domain-name` |
| Sécurité et accès | `enable secret`, `enable password`, `service password-encryption`, `banner motd`, `username <nom> secret|password <mdp>`, `no username`, `line console 0`, `line vty 0 15`, `password`, `login`, `ip access-list standard|extended <nom>`, `access-list <num> permit|deny`, `permit` / `deny` / `no <num>` en mode ACL, `ip access-group <nom> in|out` |
| Sauvegarde | `write memory`, `copy running-config startup-config`, `erase startup-config`, `write erase` |

Le paramètre `no` est géré pour annuler la plupart des réglages.

### 3.3 Le réseau et les pings (`src/lib/network.ts`)

- `testPing(state, sourceDeviceId, dstIpInput)` simule un ping ICMP de bout en bout : résolution de la destination, choix de la passerelle ou du réseau direct, traversée des commutateurs (VLAN d'accès, trunk autorisant le VLAN, port actif, port security), routage saut par saut (route connectée, route statique, route par défaut, plus longue correspondance), filtrage ACL entrants/sortants, durée de vie (TTL) et détection de boucle, puis le trajet retour.
- Le résultat contient le chemin (liste d'équipements traversés), l'état de réussite, la raison précise de l'échec (`no-ip`, `no-route`, `l2`, `ttl`, `loop`, `acl`, `reply-no-route`, `reply-l2`, `reply-ttl`, `reply-loop`, `reply-acl`).
- `formatPingLines` produit la sortie texte type IOS (5 paquets, `!!!!!`, statistiques, explication pédagogique).
- `aclAllows` évalue les ACL standard et étendues (adresse, joker, port, protocole).
- `serializeRunningConfig` génère la configuration courante affichée par `show running-config`.
- Fonctions d'affichage : `showVlanBrief`, `showInterfacesStatus`, `showInterfacesTrunk`, `showIpInterfaceBrief`, `showIpRoute`, `showInterfacesDetailed`, `showMacAddressTable`, `showSpanningTree`, `showPortSecuritySummary`, `showPortSecurityInterface`, `showAccessLists`, `showCdpNeighbors`, `showVersion`, `showHistory`, `showStartupConfig`.
- `macFor(seed)` fabrique une adresse MAC stable et déterministe.

### 3.4 Topologie (`Topology.tsx`)

- Dessine les équipements (postes, serveurs, commutateurs, routeurs) et les liens à partir de l'état.
- Un clic sélectionne l'équipement actif du terminal.
- Le bouton Ping d'un équipement ouvre un mini-panneau pour choisir une destination ; le chemin s'anime (pulse) et un toast explique le résultat.
- Couleurs et états des liens reflètent l'état réel (actif, coupé, trunk…).

### 3.5 Actions prêtes et touche Tab (`Terminal.tsx`, `cli.ts`)

- `getTerminalActions(device, session, allDevices)` construit la liste des commandes utilisables dans le mode courant :
  - pour un poste ou un serveur : `ipconfig`, `ipconfig /all`, `help`, `clear`, et un `ping <ip>` pour chaque IP connue des équipements du lab ;
  - pour un équipement réseau : toutes les commandes du mode, avec les interfaces, VLAN et cibles de ping réels du lab. Les commandes trop longues ou ambiguës sont ignorées.
- Le bouton **Actions** ouvre un panneau listant ces commandes avec leur description. Un clic **remplit** le champ de saisie sans exécuter, pour laisser l'utilisateur modifier ou valider.
- `completeTerminalInput(device, session, allDevices, input)` filtre les actions qui commencent par la saisie :
  - un seul résultat → complète avec un espace ;
  - plusieurs résultats → complète le préfixe commun, puis chaque nouvel appui sur Tab fait défiler les possibilités.
- Flèches haut/bas : historique de la session ; Échap : vide la saisie et ferme le panneau.

### 3.6 Espace de travail (`Workbench.tsx`)

- Assemble la fiche mission (colonne gauche), la topologie et le terminal.
- Sélection de l'équipement actif, onglets par équipement dans le terminal, sessions CLI séparées par équipement.
- Sauvegarde l'état et les sessions dans `localStorage` sous la clé `netelier:workbench:v5:<storageKey>` (une clé par lab, ticket ou bac à sable). Le bouton Réinitialiser efface cette sauvegarde.
- À chaque commande, `executeCommand` est appelé ; un ping déclenche l'animation et le message de résultat.
- Raccourcis contextuels : `ipconfig`/`help` sur un poste ; `show vlan brief`, `show interfaces trunk`, `show interfaces status`, `show running-config` sur un commutateur ; `show ip route`, `show ip interface brief`, `show running-config` sur un routeur ; `do show running-config` et `end` en mode configuration.

---

## 4. La console Linux et cybersécurité

### 4.1 Données (`src/data/cyber.ts`, `src/data/linuxRooms.ts`)

Une salle (`CyberRoom`) contient : identifiant, numéro, titre, brief, objectif, difficulté, durée, points, machine d'entrée, machines, commandes rapides, étapes, salle suivante éventuelle.

Une machine (`CyberMachine`) contient : hostname, utilisateur, dossier personnel, système de fichiers virtuel (dictionnaire chemin → contenu), droits (`modes`), fichiers restreints, interfaces réseau (`net`), ports en écoute (`ports`), processus (`processes`), règles SSH et configuration SQLi éventuelles.

### 4.2 Moteur (`src/lib/cyber.ts`)

- `createCyberSession(room)` : session initiale (machine d'entrée, dossier personnel, lignes de bienvenue, historique).
- `executeCyberCommand(room, session, rawInput)` : exécute une commande sur la machine courante.
- `getCyberPrompt` / `shortenCwd` : construit l'invite shell (utilisateur, hôte, dossier abrégé).
- `executeCyberPipeline` : gère les pipes `|` avec `grep`, `wc`, `sort`, `uniq`, `cut`, `head`, `tail`.
- `checkCyberAnswer` / `normalizeCyberAnswer` : compare la réponse d'une étape (texte, flag ou QCM) sans tenir compte de la casse ni des espaces superflus.

Commandes prises en charge :

| Catégorie | Commandes |
|---|---|
| Navigation et fichiers | `pwd`, `ls`, `ls -la`, `cd`, `cat`, `head`, `tail`, `less`, `more`, `find` |
| Texte et filtres | `grep` (options `-i`, `-n`), `wc -l`, `sort`, `uniq`, `cut`, pipes `|` |
| Système | `whoami`, `hostname`, `id`, `uname`, `echo`, `history`, `clear`, `help`, `exit`, `logout` |
| Réseau et processus | `ip a` / `ip route`, `ss -tulpn`, `ps aux` |
| Sécurité (simulée) | `nmap <cible>`, `curl <url>`, `ssh utilisateur@hôte` |
| Refusées explicitement | `sudo` (message pédagogique) |

Les sorties imitent un shell Linux réel : erreurs « Aucun fichier ou dossier de ce type », « Permission denied » sur les fichiers restreints, en-têtes de `ss` et `ps`, etc. La liste exacte des commandes utiles dans une salle est définie dans `quickCommands` de la salle.

### 4.3 Console (`CyberConsole.tsx`)

- Affiche le prompt, l'historique, la sortie colorée (entrée, sortie, succès, erreur, avertissement).
- Bouton **Actions** : liste `quickCommands` de la salle puis les commandes de base (`ls`, `ls -la`, `pwd`, `cd`, `cat`, `grep`, `find`, `head`, `tail`, `wc -l`, `ssh`, `curl`, `nmap`, `ip a`, `ss -tulpn`, `ps aux`, `help`, `clear`). Un clic remplit la saisie.
- Touche Tab : complète ou fait défiler ces actions. Après la commande, Tab complète aussi un chemin de fichier ou de dossier de la machine courante (`cd sau` + Tab → `cd sauvegardes/`, `cat ~/sau` + Tab → `cat ~/sauvegardes/`). Un dossier reçoit un `/` final, un fichier reçoit une espace. Plusieurs correspondances : Tab étend le préfixe commun, puis fait défiler les choix. La logique est dans `completeCyberPath` (`src/lib/cyber.ts`).
- Flèches haut/bas : historique ; Échap : vide la saisie.

---

## 5. Contenu pédagogique

Tout le contenu est dans `src/data/` et est typé par `src/types.ts` et les interfaces des fichiers.

| Fichier | Contenu |
|---|---|
| `courses.ts` | 4 écoles (`courseTracks`), 38 leçons (`allLessons`), fonctions `getTrackById`, `getLessonById`, `totalLessons` |
| `labs.ts` | 5 labs VLAN/trunk/routage/dépannage, assemblage `labs`, `getLabById`, état initial du bac à sable (`sandboxInitial`, `SANDBOX_VIEWBOX`, `SANDBOX_ADDRESSES`) |
| `starterLabs.ts` | 3 labs de départ : bienvenue sur le CLI, adresser un routeur, port coupé |
| `moreLabs.ts` | 8 labs : mise en service, port security, ACL standard, ACL étendue, route par défaut, trunk, masque, capstone |
| `tickets.ts` | 10 tickets d'entreprise et `getTicketById` |
| `cyber.ts` | 8 salles cybersécurité, `getCyberRoomById`, `totalCyberPoints` |
| `linuxRooms.ts` | 4 salles Linux |
| `rooms.ts` | Regroupe cyber et Linux : `getAnyRoomById`, `roomBasePath` (renvoie `/linux` ou `/cybersecurite`) |
| `quiz.ts` | Banque de 48 questions du quiz CLI, `createQuizSession(count = 8, excludeIds = [])` (tirage aléatoire sans les questions exclues, options mélangées) |
| `builders.ts` | Aides de construction des topologies : `buildNetwork`, `host`, `makeSwitch`, `makeRouter`, `objective`, `getIface`, `isAccessInVlan`, `hasNamedVlan`, `isTrunk`, `trunkAllowsExactly`, `trunkCarriesVlan`, `address` |
| `builder.ts` | Constructeur réseau : `addBuilderDevice`, `removeBuilderDevice`, `connectBuilderDevices`, `disconnectBuilderIface`, `builderLinks`, `builderScenarios`, `getBuilderScenario`, `BUILDER_VIEWBOX`, `BUILDER_STORAGE_KEY` |
| `ranks.ts` | Rangs et défis : `ranks`, `computeXp`, `getWeekInfo`, `getWeeklyChallenges` |

Total : **38 leçons**, **16 labs**, **10 tickets**, **12 salles** (8 cyber + 4 Linux), **2 ateliers d'entraînement**, **1 simulateur libre**, **1 constructeur réseau** (3 défis), **8 rangs**, **6 défis hebdomadaires**.

---

## 6. Comptes, authentification et base de données

### 6.1 Table `users`

| Colonne | Type | Notes |
|---|---|---|
| `id` | `SERIAL PRIMARY KEY` | |
| `name` | `TEXT NOT NULL` | 2 à 60 caractères, espaces normalisés |
| `email` | `TEXT NOT NULL UNIQUE` | stocké en minuscules |
| `password_hash` | `TEXT` | ancienne colonne (mots de passe gérés par Firebase), vide pour les nouveaux comptes |
| `firebase_uid` | `TEXT` (index unique) | identifiant du compte Firebase (`uid`) |
| `is_admin` | `BOOLEAN NOT NULL DEFAULT FALSE` | |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | |
| `last_login_at` | `TIMESTAMPTZ` | mis à jour à chaque connexion |

### 6.2 Anciennes tables `sessions` et `password_resets`

Ces tables, ainsi que la colonne `password_hash`, servaient à l'ancienne authentification maison (scrypt + cookie + jetons de réinitialisation Resend). Elles ne sont plus lues ni écrites. Elles peuvent rester dans les bases existantes sans risque ; les nouvelles installations ne les créent plus.

### 6.3 Table `user_progress`

| Colonne | Type | Notes |
|---|---|---|
| `user_id` | `INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE` | une ligne par utilisateur |
| `data` | `JSONB NOT NULL DEFAULT '{}'::jsonb` | objet progression complet |
| `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | |

Une ancienne table `progress` (synchronisation par code à 8 caractères) existe encore dans les bases déjà déployées mais n'est plus utilisée.

### 6.4 Sécurité

- **Mots de passe** : gérés par Firebase Authentication (Google). Le site ne les voit jamais et n'en stocke aucun. La validation côté client exige 8 caractères minimum (limite Firebase).
- **Jeton d'identité** : après connexion, le navigateur obtient un jeton Firebase (`getIdToken()`) et l'envoie dans l'en-tête `Authorization: Bearer <jeton>` à chaque appel `/api/*`. Aucun cookie de session maison n'est utilisé.
- **Vérification côté serveur** (`api/_lib/firebase.js`) : signature RS256 contrôlée avec les clés publiques de Google (`securetoken@system.gserviceaccount.com`, mises en cache 1 heure), puis `aud` = identifiant du projet, `iss` = `https://securetoken.google.com/<projet>`, `exp` non dépassé, `iat` raisonnable, `sub` non vide. Aucun secret n'est nécessaire.
- **E-mail vérifié obligatoire** : le serveur refuse (`403 email_not_verified`) tout jeton dont `email_verified` est faux, en plus du blocage côté interface.
- **Validation** : nom 2–60 caractères, e-mail par expression régulière et 254 caractères max, corps JSON limité à 64 Ko pour l'authentification et 256 Ko pour la progression.
- **SQL** : requêtes paramétrées par balises template Neon (pas de concaténation de chaînes).
- **Admin** : `GET /api/admin-users` vérifie le jeton puis `isAdmin` ; sinon `401` ou `403`.
- **Règles d'administration** : le premier compte créé (table `users` vide) devient administrateur. Si `ADMIN_EMAIL` est défini dans Vercel, le compte ayant cet e-mail est promu administrateur à son inscription et à sa connexion.
- **Anciens comptes** : un compte Neon créé avant Firebase (même e-mail, `firebase_uid` vide) est rattaché automatiquement au premier jeton Firebase vérifié portant cet e-mail (`email_verified` obligatoire). Sa progression et son rôle admin sont conservés.

### 6.5 Fonctions serveur

- `api/_lib/http.js` :
  - `sendJson(res, body, status, headers)` écrit une réponse JSON sans cache ;
  - `getMethod(req)` et `getHeader(req, name)` lisent la méthode et un en-tête ;
  - `readBodyText(req, maxBytes)` lit le corps en texte (déjà analysé par Vercel ou via le flux) et refuse au-delà de la limite (`payload_too_large`).
- `api/_lib/db.js` :
  - `getDatabaseUrl()` lit `DATABASE_URL`, sinon `POSTGRES_URL`.
  - `getSql()` renvoie un client Neon ou `null` si aucune URL n'est configurée.
  - `ensureSchema(sql)` crée les trois tables (une seule fois par instance de fonction, via une promesse mémorisée ; réessayée en cas d'échec).
  - `isPlainObject(value)` vérifie qu'une valeur est un objet simple.
- `api/_lib/firebase.js` : `getFirebaseProjectId()` lit `FIREBASE_PROJECT_ID`, sinon `VITE_FIREBASE_PROJECT_ID` ; `verifyFirebaseIdToken(idToken)` renvoie `{ ok: true, token: { uid, email, emailVerified, name, provider } }` ou `{ ok: false, error: 'firebase_not_configured' | 'auth_unavailable' | 'invalid_token' }`.
- `api/_lib/auth.js` :
  - `bearerToken(request)` lit l'en-tête `Authorization: Bearer …` ;
  - `authenticate(sql, request)` vérifie le jeton, exige `email_verified`, puis crée le compte Neon ou le met à jour (`ensureFirebaseUser` : recherche par `firebase_uid`, rattachement d'un ancien compte par e-mail vérifié, sinon insertion ; premier compte ou `ADMIN_EMAIL` = admin) ; renvoie `{ user, token }` ou `{ error, status }` ;
  - `publicUser(row)` extrait les champs publics (`id`, `name`, `email`, `isAdmin`, `createdAt`) ;
  - `adminEmailFromEnv()` lit `ADMIN_EMAIL` en minuscules.
- `api/auth.js` : `GET` authentifie le jeton, synchronise le compte Neon et renvoie `{ user }` ; `401 unauthenticated`, `403 email_not_verified`, `503 firebase_not_configured` ou `auth_unavailable`.
- `api/admin-users.js` : `GET` renvoie pour chaque compte : `id`, `name`, `email`, `isAdmin`, `createdAt`, `lastLoginAt`, `labs`, `lessons`, `tickets`, `cyberRooms`, `quizBest`, `progressUpdatedAt` ; `DELETE` supprime un utilisateur (admin). Les comptes sont triés par date d'inscription.
- `api/leaderboard.js` : `GET` renvoie le top 10 des utilisateurs (`name`, `labs`, `tickets`, `quizBest`, `cyberRooms`) sans e-mail.
- `api/auth.js` : `GET` authentifie et synchronise ; `PUT` met à jour le nom ; `DELETE` supprime le compte.
- `api/progress.js` : `GET` renvoie `{ progress, updatedAt }` (ou `progress: null`) ; `PUT` valide l'objet et fait un `INSERT ... ON CONFLICT (user_id) DO UPDATE`.

---

## 7. Progression et synchronisation

### 7.1 Structure enregistrée

```json
{
  "labs": { "isolation-vlan": "2026-12-21T08:00:00.000Z" },
  "tickets": { "inc-1042-poste-muet": "…" },
  "lessons": { "reseau-decouvrir": "…" },
  "builders": { "ecole": "…" },
  "cyberRooms": { "reconnaissance": "…" },
  "cyberTasks": { "reconnaissance": ["recon-hosts", "recon-flag"] },
  "quizBest": 7,
  "quizTotal": 8,
  "quizAttempts": 3,
  "subnetCorrect": 12,
  "subnetAnswered": 15,
  "subnetBestStreak": 5
}
```

### 7.2 Fonctionnement (`src/lib/progress.tsx`)

- `ProgressProvider` dépend de l'utilisateur connecté (`useAuth`). Sans utilisateur, la progression est vide.
- **Au changement d'utilisateur** :
  1. chargement du cache local `netelier:progress:v2:<userId>` ;
  2. `GET /api/progress` ;
  3. fusion du cache local et de la progression distante (`mergeProgress`) :
     - labs, tickets, leçons, salles : union des clés (la version distante gagne en cas de doublon) ;
     - tâches cyber : union des identifiants par salle ;
     - scores et compteurs : maximum des deux valeurs ;
  4. état `saved`, ou `error` si le serveur ne répond pas (le cache local reste alors la référence).
- **À chaque modification** : écriture immédiate dans le cache local, puis envoi `PUT /api/progress` 1,2 s après la dernière modification. Le statut affiché passe par `loading`, `saving`, `saved`, `error`.
- **Synchroniser maintenant** (`syncNow`) : relit le serveur, refusionne, renvoie l'état fusionné et met à jour les statuts.
- Fonctions exposées par `useProgress()` : `isLabDone`, `markLabComplete`, `isTicketDone`, `markTicketComplete`, `isCyberTaskDone`, `completeCyberTask`, `isCyberRoomDone`, `markCyberRoomComplete`, `recordQuiz`, `recordSubnetAnswer`, `isLessonDone`, `markLessonDone`, `isBuilderDone`, `markBuilderDone`, `saveStatus`, `saveError`, `syncNow`.
- Les états de travail des labs (configurations en cours, sessions terminal) sont sauvegardés séparément, par navigateur, dans `netelier:workbench:v5:<clé>` ; ils ne sont pas liés au compte.

---

## 8. Référence des fonctions du code

### 8.1 Frontend — contexte

| Fichier | Fonctions / éléments exportés | Rôle |
|---|---|---|
| `src/lib/firebase.ts` | `isFirebaseConfigured`, `getFirebaseAuth`, `authFetch` | Initialise Firebase avec les variables `VITE_FIREBASE_*` ; `authFetch` ajoute le jeton Firebase à chaque appel `/api/*`. |
| `src/lib/auth.tsx` | `AuthProvider`, `useAuth` | Authentification Firebase côté client (e-mail/mot de passe et Google) : `user`, `status`, `error`, `pendingVerification`, `verificationError`, `login`, `loginWithGoogle`, `register`, `requestPasswordReset`, `resendVerification`, `checkVerification`, `logout`, `retry`. Après connexion d'un e-mail vérifié, `GET /api/auth` crée ou met à jour le compte Neon. |
| `src/lib/progress.tsx` | `ProgressProvider`, `useProgress` | Progression, fusion, cache local, enregistrement différé, statut de sauvegarde. |

### 8.2 Frontend — simulateurs

| Fichier | Fonctions exportées | Rôle |
|---|---|---|
| `src/lib/cli.ts` | `executeCommand`, `getTerminalActions`, `completeTerminalInput`, type `TerminalAction` | Moteur du CLI Cisco, liste des actions pré-remplies, complétion Tab. |
| `src/lib/network.ts` | `cloneState`, `macFor`, `getVlans`, `primaryIp`, `getLinkedPeer`, `physicalUp`, `hasStaticRoute`, `findAccessList`, `aclAllows`, `resolvePingTarget`, `testPing`, `pingWorks`, `getPrompt`, `createSessions`, `formatPingLines`, `showVlanBrief`, `showInterfacesStatus`, `showInterfacesTrunk`, `showIpInterfaceBrief`, `showIpRoute`, `formatAclEntry`, `serializeRunningConfig`, `showRunningConfig`, `showStartupConfig`, `showInterfacesDetailed`, `showMacAddressTable`, `showSpanningTree`, `showPortSecuritySummary`, `showPortSecurityInterface`, `showAccessLists`, `showCdpNeighbors`, `showVersion`, `showHistory` | État réseau, routage et commutation, ping, ACL, affichages `show`. |
| `src/lib/cyber.ts` | `createCyberSession`, `executeCyberCommand`, `getCyberPrompt`, `shortenCwd`, `normalizeCyberAnswer`, `checkCyberAnswer` (et type `CyberSession`) | Console Linux simulée, pipes, SSH/curl/nmap simulés, validation des réponses. |
| `src/lib/subnet.ts` | `ipToInt`, `intToIp`, `prefixFromMask`, `maskFromPrefix`, `sameSubnet`, `networkAddress`, `broadcastAddress`, `solveSubnet`, `generateSubnetQuestion` | Calculs de sous-réseaux et génération des questions. |

### 8.3 Frontend — composants et pages

| Fichier | Rôle |
|---|---|
| `src/App.tsx` | Porte d'authentification (`AuthPage`, `VerifyEmailPage`, chargement, erreur) puis routes protégées dans `Layout`. Page 404. |
| `src/main.tsx` | Monte `AuthProvider` → `ProgressProvider` → `BrowserRouter` → `App`. |
| `src/components/Layout.tsx` | Barre latérale, tiroir mobile, fil d'Ariane, barre du haut, navigation selon le rôle. |
| `src/components/Terminal.tsx` | Terminal de l'espace de travail réseau : onglets d'équipements, raccourcis, panneau Actions, complétion Tab, historique. |
| `src/components/CyberConsole.tsx` | Console des salles Linux/cyber : raccourcis, panneau Actions, complétion Tab, historique. |
| `src/components/Workbench.tsx` | Orchestre topologie, terminal, sessions, sauvegarde locale et réinitialisation pour un lab, un ticket ou le bac à sable. |
| `src/components/Topology.tsx` | Rendu SVG de la topologie, sélection des équipements, ping rapide, animations et toasts. |
| `src/components/MissionPanel.tsx` | Fiche mission d'un lab : objectifs validés en direct, indices, solution, adressage. |
| `src/components/TicketPanel.tsx` | Fiche d'un ticket d'incident (priorité, demandeur, impact, objectifs, indices, solution). |
| `src/components/SubnetTrainer.tsx` | Atelier sous-réseaux. |
| `src/components/CliQuiz.tsx` | Quiz CLI. |
| `src/components/AccountCard.tsx` | Carte de compte et état de synchronisation. |
| `src/components/LabCard.tsx` | Carte de lab et badge de difficulté. |
| `src/components/Logo.tsx` | Logo Netelier. |
| `src/pages/AuthPage.tsx` | Connexion / création de compte / mot de passe oublié (Firebase). |
| `src/pages/VerifyEmailPage.tsx` | Écran « Vérifiez votre e-mail » : renvoyer l'e-mail, vérifier, se déconnecter. |
| `src/pages/Home.tsx` | Accueil. |
| `src/pages/Courses.tsx`, `CourseLesson.tsx` | Écoles et leçons. |
| `src/pages/Labs.tsx`, `LabWorkspace.tsx` | Liste des labs et espace de travail. |
| `src/pages/Repairs.tsx`, `RepairWorkspace.tsx` | Tickets et espace de travail. |
| `src/pages/CyberHome.tsx`, `LinuxHome.tsx`, `CyberRoom.tsx` | Salles cyber, salles Linux et salle générique. |
| `src/pages/Paths.tsx` | Parcours conseillé et carte de compte. |
| `src/pages/Sandbox.tsx` | Simulateur libre. |
| `src/pages/Builder.tsx` | Constructeur réseau (libre + défis à construire de zéro). |
| `src/pages/Ranks.tsx` | Rangs, XP et défis de la semaine. |
| `src/pages/Training.tsx` | Page d'entraînement (sous-réseaux ou quiz CLI). |
| `src/pages/Admin.tsx` | Liste des utilisateurs et de leur progression (admin). |

---

## 9. Routes, API et codes d'erreur

### 9.1 Routes frontend

| Route | Page | Accès |
|---|---|---|
| `/` | Accueil | Connecté |
| `/cours` | Les 4 écoles | Connecté |
| `/cours/:lessonId` | Leçon | Connecté |
| `/laboratoires` | Liste des labs | Connecté |
| `/laboratoires/:labId` | Espace de travail d'un lab | Connecté |
| `/depannage` | Liste des tickets | Connecté |
| `/depannage/:ticketId` | Espace de travail d'un ticket | Connecté |
| `/cybersecurite` | Accueil cybersécurité | Connecté |
| `/cybersecurite/:roomId` | Salle cybersécurité | Connecté |
| `/linux` | Accueil Linux | Connecté |
| `/linux/:roomId` | Salle Linux | Connecté |
| `/parcours` | Parcours conseillé | Connecté |
| `/simulateur` | Simulateur libre | Connecté |
| `/constructeur` | Constructeur réseau (option `?scenario=ecole\|pme\|agence`) | Connecté |
| `/rangs` | Rangs et défis de la semaine | Connecté |
| `/entrainement/sous-reseaux` | Atelier sous-réseaux | Connecté |
| `/entrainement/quiz-cli` | Quiz CLI | Connecté |
| `/admin` | Utilisateurs | Admin uniquement |
| `/profil` | Mon profil | Connecté |
| `/classement` | Classement top 10 | Connecté |

### 9.2 API

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| `GET` | `/api/auth` | En-tête `Authorization: Bearer <jeton Firebase>` | `200 { user }` ou `401 unauthenticated` ; `403 email_not_verified` |
| `PUT` | `/api/auth` | En-tête `Authorization: Bearer <jeton Firebase>` | Met à jour le nom d'affichage |
| `DELETE` | `/api/auth` | En-tête `Authorization: Bearer <jeton Firebase>` | Supprime le compte |
| `GET` | `/api/admin-users` | En-tête `Authorization: Bearer <jeton Firebase>` | `200 { users: [...] }` (admin) |
| `DELETE` | `/api/admin-users?id=...` | En-tête `Authorization: Bearer <jeton Firebase>` | Supprime un utilisateur (admin) |
| `GET` | `/api/leaderboard` | En-tête `Authorization: Bearer <jeton Firebase>` | `200 { users: [...] }` |
| `GET` | `/api/progress` | En-tête `Authorization: Bearer <jeton Firebase>` | `200 { progress, updatedAt }` |
| `PUT` | `/api/progress` | `{ progress: {...} }` + en-tête `Authorization` | `200 { saved: true, updatedAt }` |

Inscription, connexion, déconnexion, vérification d'e-mail et mot de passe oublié ne passent pas par `/api/*` : le SDK Firebase les traite directement dans le navigateur. Les liens reçus par e-mail ouvrent la page sécurisée de Firebase (`<authDomain>/__/auth/action`), puis reviennent sur le site.

### 9.3 Codes d'erreur

| Code | HTTP | Signification |
|---|---|---|
| `database_not_configured` | 503 | Aucune variable de connexion à la base |
| `unauthenticated` | 401 | Jeton Firebase absent, invalide ou expiré |
| `email_not_verified` | 403 | Jeton valide mais adresse e-mail pas encore vérifiée |
| `firebase_not_configured` | 503 | `VITE_FIREBASE_PROJECT_ID` (ou `FIREBASE_PROJECT_ID`) absent côté serveur |
| `auth_unavailable` | 503 | Clés publiques de Google injoignables pour vérifier le jeton |
| `forbidden` | 403 | Compte non administrateur |
| `invalid_name` | 400 | Nom vide ou hors 2–60 caractères (contrôle côté client) |
| `invalid_email` | 400 | E-mail mal formé (Firebase `auth/invalid-email`) |
| `weak_password` | 400 | Moins de 8 caractères (Firebase `auth/weak-password`) |
| `email_taken` | 409 | E-mail déjà inscrit (Firebase `auth/email-already-in-use`) |
| `invalid_credentials` | 401 | E-mail ou mot de passe incorrect (Firebase `auth/invalid-credential`) |
| `too_many_requests` | côté client | Trop de tentatives (Firebase `auth/too-many-requests`) |
| `provider_not_enabled` | côté client | E-mail/Mot de passe désactivé dans la console Firebase |
| `unauthorized_domain` | côté client | Domaine du site absent des domaines autorisés Firebase |
| `invalid_json` | 400 | Corps JSON illisible |
| `payload_too_large` | 413 | Corps trop volumineux |
| `invalid_progress` | 400 | Objet progression manquant ou invalide |
| `method_not_allowed` | 405 | Méthode HTTP non supportée |
| `server_error` | 500 | Erreur interne (détails dans les logs Vercel) |
| `sync_unavailable` | côté client | Serveur ou fonction injoignable |

---

## 10. Configuration, déploiement et dépannage

### 10.1 Scripts npm

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur Vite sur `0.0.0.0:3000` |
| `npm run build` | `tsc --noEmit` puis `vite build` dans `dist/` |
| `npm run preview` | Sert le build sur `0.0.0.0:3000` |

### 10.2 Vercel

Le dossier `api/` contient les fonctions serverless : `api/auth.js`, `api/admin-users.js`, `api/progress.js`, et le code partagé dans `api/_lib/`. `vercel.json` :

```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ]
}
```

Les routes `/api/*` sont servies par les fonctions du dossier `api/` ; les autres routes renvoient vers `/index.html`. En local, `npx vercel dev` lance le site et les fonctions ensemble.

Variables : `DATABASE_URL` (obligatoire), `ADMIN_EMAIL` (facultative), `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` et `VITE_FIREBASE_APP_ID` (obligatoires pour l'authentification ; `FIREBASE_PROJECT_ID` facultative pour remplacer `VITE_FIREBASE_PROJECT_ID` côté serveur).

Étapes :

1. Pousser le dépôt sur GitHub (`main`).
2. Sur Vercel : **Add New → Project**, importer le dépôt GitHub.
3. Ajouter `DATABASE_URL` dans **Project Settings → Environment Variables** (la chaîne de connexion Neon, avec `?sslmode=require`).
4. Dans la console Firebase : créer le projet, activer **Authentication → Sign-in method → E-mail/Mot de passe**, ajouter le domaine Vercel dans **Authentication → Settings → Authorized domains**, puis enregistrer une application Web et copier `apiKey`, `authDomain`, `projectId`, `appId` dans les quatre variables `VITE_FIREBASE_*` de Vercel.
5. Déployer (ou relancer le déploiement : les variables `VITE_*` sont lues au moment du build).
6. Ouvrir le site, créer le premier compte, puis ouvrir le lien de vérification reçu par e-mail : le compte devient administrateur.
7. Vérifier `/api/auth` : `{"error":"unauthenticated"}` signifie que la fonction et la base communiquent.

### 10.3 Vérifier que la base et le site communiquent

1. `GET https://VOTRE-SITE.vercel.app/api/auth`
   - `{"error":"unauthenticated"}` : tout va bien (fonction exécutée, schéma vérifié).
   - `{"error":"database_not_configured"}` : `DATABASE_URL` absente ou déploiement non relancé.
   - Page HTML : fonctions non déployées ou redirection `/api/*` absente.
2. Connexion avec le compte admin puis page **Utilisateurs** : les comptes doivent apparaître.
3. Créer un autre compte, valider une leçon, puis vérifier dans Neon :
   ```sql
   SELECT id, name, email, is_admin, created_at, last_login_at FROM users;
   SELECT user_id, updated_at, data->'lessons' AS lecons FROM user_progress;
   ```
4. Le nouvel inscrit doit apparaître dans la page **Utilisateurs** avec un compteur de leçons à 1.

### 10.4 Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Connexion indisponible » + base non activée | `DATABASE_URL` absente | Ajouter la variable dans Vercel et redéployer |
| « Connexion indisponible » + Firebase non configuré | Variables `VITE_FIREBASE_*` absentes ou déploiement non relancé | Ajouter les quatre variables dans Vercel et redéployer |
| « Connexion indisponible » sur un aperçu freebuff | Pas de fonctions serveur sur cet hébergement | Utiliser le site Vercel |
| `provider_not_enabled` à l'inscription ou à la connexion | E-mail/Mot de passe désactivé dans Firebase | Authentication → Sign-in method → activer E-mail/Mot de passe |
| `unauthorized_domain` en envoyant un e-mail | Domaine du site absent des domaines autorisés Firebase | Authentication → Settings → Authorized domains → ajouter `VOTRE-SITE.vercel.app` |
| Réponse HTML sur `/api/auth` | Fonction absente ou erreur de déploiement | Vérifier les logs de la fonction dans Vercel (Deployments → Functions) |
| `unauthenticated` alors que Firebase est configuré | `VITE_FIREBASE_PROJECT_ID` ne correspond pas au projet du jeton, ou jeton expiré | Vérifier la variable, puis se déconnecter et se reconnecter |
| E-mails non reçus | Message en spam, ou adresse erronée | Regarder les spams ; vérifier l'adresse dans Firebase Authentication → Users ; utiliser « Renvoyer l'e-mail de vérification » |
| Compte bloqué sur « Vérifiez votre e-mail » | Le lien n'a pas encore été ouvert | Ouvrir le lien reçu (ou le renvoyer), puis « J'ai vérifié mon e-mail » ; le lien expire au bout de 3 jours |
| Compte non admin | Il ne s'agit pas du premier compte et son e-mail n'est pas `ADMIN_EMAIL` | `UPDATE users SET is_admin = TRUE WHERE email = '…';` |
| Progression non enregistrée | Jeton expiré, e-mail non vérifié ou base injoignable | Se reconnecter, vérifier `/api/auth`, bouton « Synchroniser maintenant » |
| Le terminal ne répond pas à une commande | Commande hors du mode courant ou faute de frappe | Taper `?`, ouvrir **Actions**, ou vérifier le mode dans l'invite |

---

## 11. Limites connues

- **Aperçu freebuff** (`freebuff-sites-build/`) : site statique sans fonctions serveur ; l'écran de connexion y affiche « Connexion indisponible ». Les comptes fonctionnent sur Vercel.
- **Ancienne table `progress`** : conservée dans les bases existantes, plus lue ni écrite.
- **Sauvegarde d'état des labs** : la configuration en cours et les sessions terminal sont stockées par navigateur (non synchronisées entre appareils) ; seuls les résultats (labs terminés, objectifs, scores…) sont liés au compte.
- **Simulation** : les réseaux, serveurs et services sont virtuels ; aucune commande n'est exécutée sur une vraie machine.
- **E-mails d'authentification** : envoyés par Firebase (expéditeur `noreply@VOTRE-PROJET.firebaseapp.com`), sans domaine personnalisé. Le quota du plan gratuit Firebase s'applique (réinitialisation : 150 e-mails par jour ; vérification : 1 000 par jour).
- **Durée des liens** : le lien de vérification Firebase est à usage unique et expire au bout de 3 jours (durée par défaut, non réglable). Le lien de réinitialisation est à usage unique et expire au bout de 1 heure. Le lien « Renvoyer l'e-mail de vérification » n'a pas de délai anti-spam côté site : Firebase applique ses propres limites.
- **Comptes créés hors Firebase** : un compte Neon sans `firebase_uid` ne peut plus se connecter par mot de passe ; il est rattaché automatiquement au compte Firebase de même e-mail une fois l'adresse vérifiée.
