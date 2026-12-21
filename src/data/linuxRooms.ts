import type { CyberRoom } from './cyber';

/* -------------------------------------------------------------------------- */
/*  Salles Linux — même moteur que les salles cyber, terminal Linux simulé    */
/* -------------------------------------------------------------------------- */

const OS_RELEASE = `PRETTY_NAME="Netelier Linux 24.04 LTS"
NAME="Netelier Linux"
VERSION_ID="24.04"
ID=netelier
`;

const PASSWD_BASE = `root:x:0:0:root:/root:/bin/bash
analyste:x:1000:1000:Analyste administration:/home/analyste:/bin/bash
`;

function baseFiles(hostname: string): Record<string, string> {
  return {
    '/etc/hostname': `${hostname}\n`,
    '/etc/os-release': OS_RELEASE,
    '/etc/passwd': PASSWD_BASE,
  };
}

/* -------------------------------------------------------------------------- */
/*  Linux 1 — Se repérer dans un terminal                                     */
/* -------------------------------------------------------------------------- */

const linuxNavigation: CyberRoom = {
  id: 'linux-navigation',
  number: 1,
  title: 'Se repérer dans un terminal Linux',
  tagline: 'pwd, ls, cd, cat : les quatre commandes de base.',
  description:
    "Explorez une arborescence de fichiers simulée, déplacez-vous de dossier en dossier et lisez un rapport de sauvegarde.",
  difficulty: 'Facile',
  points: 100,
  duration: '15 min',
  topics: ['Linux', 'Terminal', 'Navigation', 'Fichiers'],
  brief:
    "Vous découvrez un serveur d'atelier. Votre objectif : savoir où vous êtes, lister ce que contient votre dossier personnel, entrer dans les sous-dossiers, lire des fichiers et retrouver un rapport de sauvegarde. Tout se passe dans un terminal Linux simulé : tapez les mêmes commandes que sur une vraie machine.",
  objective:
    "Salle d'entraînement : la machine srv-atelier est simulée dans votre navigateur. Aucune connexion réelle n'est établie.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'srv-atelier',
      user: 'analyste',
      cwd: '/home/analyste',
      net: [{ name: 'eth0', ip: '10.10.0.21', cidr: 24 }],
      files: {
        ...baseFiles('srv-atelier'),
        '/home/analyste/README.txt':
          "Bienvenue dans l'atelier Linux !\n\nCommandes à connaître :\n  pwd              afficher le dossier courant\n  ls               lister le contenu d'un dossier\n  cd <dossier>     entrer dans un dossier (cd .. pour remonter)\n  cat <fichier>    afficher un fichier\n  find .           lister tous les fichiers sous le dossier courant\n\nObjectif : lire ce fichier, explorer projets/ et sauvegardes/, puis trouver le fichier flag.txt.",
        '/home/analyste/notes.txt':
          "Penser à ranger le dossier sauvegardes/ avant la fin de la semaine.\nLe rapport de la dernière sauvegarde est daté du jour de la sauvegarde.\n",
        '/home/analyste/projets/site-web/README.md':
          '# Site vitrine de l\'agence\n\nDossier de préproduction.\nPour lancer le site : python3 -m http.server 8000\n',
        '/home/analyste/projets/site-web/index.html':
          '<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8"><title>Agence</title></head>\n<body><h1>Site en construction</h1></body>\n</html>\n',
        '/home/analyste/projets/api/app.py':
          'from http.server import HTTPServer, BaseHTTPRequestHandler\n\n# API interne de test\n\nif __name__ == "__main__":\n    HTTPServer(("0.0.0.0", 5000), BaseHTTPRequestHandler).serve_forever()\n',
        '/home/analyste/sauvegardes/2026-03-11/rapport.txt':
          "Sauvegarde du 11/03/2026 — serveur srv-atelier\nStatut : OK\nFichiers copiés : 128\nDuree : 4 min 12 s\n",
        '/home/analyste/sauvegardes/2026-03-11/flag.txt': 'NETELIER{linux_navigation}\n',
        '/var/log/auth.log':
          'Mar 11 09:01:12 srv-atelier sshd[712]: Accepted publickey for analyste from 10.10.0.5 port 51822\nMar 11 09:04:40 srv-atelier sudo: analyste : TTY=pts/0 ; PWD=/home/analyste ; USER=root ; COMMAND=/usr/bin/systemctl status ssh\n',
      },
    },
  },
  quickCommands: ['pwd', 'ls', 'ls -la', 'cat README.txt', 'ls projets', 'find .', 'cat sauvegardes/2026-03-11/rapport.txt', 'help'],
  tasks: [
    {
      id: 'nav-pwd',
      title: 'Dossier courant',
      prompt: "Affichez votre dossier courant avec pwd. Quel chemin complet s'affiche ?",
      kind: 'text',
      answers: ['/home/analyste'],
      placeholder: 'Ex. /home/...',
      hint: 'Tapez : pwd',
      explanation:
        "pwd (« print working directory ») affiche /home/analyste. Le symbole ~ dans le prompt est un raccourci pour ce dossier personnel.",
    },
    {
      id: 'nav-backup',
      title: 'Dossier de sauvegarde',
      prompt: "Dans ~/sauvegardes, quel est le nom du dossier daté ?",
      kind: 'text',
      answers: ['2026-03-11'],
      placeholder: 'Ex. 2026-01-01',
      hint: 'Tapez : ls sauvegardes',
      explanation:
        "ls sauvegardes affiche le dossier 2026-03-11. Pour entrer dedans : cd sauvegardes/2026-03-11, puis ls pour voir rapport.txt et flag.txt.",
    },
    {
      id: 'nav-api',
      title: 'Dossier du fichier app.py',
      prompt: "Dans quel dossier se trouve app.py ? (chemin depuis /home/analyste)",
      kind: 'text',
      answers: ['projets/api', './projets/api', '/home/analyste/projets/api'],
      placeholder: 'Ex. dossier/sous-dossier',
      hint: 'Tapez : find . ou ls projets puis ls projets/api',
      explanation:
        "find . liste tous les fichiers sous le dossier courant. app.py est dans projets/api : on y va avec cd projets/api.",
    },
    {
      id: 'nav-flag',
      title: 'Flag caché',
      prompt: 'Trouvez le fichier flag.txt dans le dossier de sauvegarde et lisez-le. Soumettez le flag.',
      kind: 'flag',
      answers: ['NETELIER{linux_navigation}'],
      placeholder: 'NETELIER{...}',
      hint: 'Tapez : cat sauvegardes/2026-03-11/flag.txt',
      explanation:
        "cat sauvegardes/2026-03-11/flag.txt affiche le flag. cat (« concatenate ») affiche le contenu d'un fichier sans l'ouvrir dans un éditeur : c'est le réflexe pour lire un fichier de configuration ou un journal.",
    },
  ],
  nextRoomId: 'linux-recherche',
};

/* -------------------------------------------------------------------------- */
/*  Linux 2 — greper et filtrer avec les pipes                                */
/* -------------------------------------------------------------------------- */

const ACCESS_LOG = `10.10.0.14 - - [12/Mar/2026:02:41:10 +0100] "GET /accueil HTTP/1.1" 200 512
10.10.0.22 - - [12/Mar/2026:03:02:44 +0100] "GET /connexion HTTP/1.1" 200 742
10.20.30.44 - - [12/Mar/2026:03:08:12 +0100] "GET /accueil HTTP/1.1" 404 118
10.10.0.31 - - [12/Mar/2026:03:12:44 +0100] "GET /admin HTTP/1.1" 403 89
10.20.30.44 - - [12/Mar/2026:03:13:02 +0100] "GET /connexion HTTP/1.1" 404 118
10.10.0.22 - - [12/Mar/2026:03:15:21 +0100] "GET /accueil HTTP/1.1" 200 512
10.20.30.44 - - [12/Mar/2026:03:16:48 +0100] "GET /images/logo.png HTTP/1.1" 404 118
10.10.0.14 - - [12/Mar/2026:03:20:05 +0100] "GET /connexion HTTP/1.1" 200 742
10.20.30.44 - - [12/Mar/2026:03:22:30 +0100] "GET /admin/export HTTP/1.1" 404 118
10.10.0.31 - - [12/Mar/2026:04:01:11 +0100] "GET /accueil HTTP/1.1" 200 512
10.10.0.22 - - [12/Mar/2026:04:12:39 +0100] "GET /contact HTTP/1.1" 404 118
10.10.0.14 - - [12/Mar/2026:05:30:00 +0100] "GET /debug?token=NETELIER{linux_pipes} HTTP/1.1" 200 64
`;

const linuxSearch: CyberRoom = {
  id: 'linux-recherche',
  number: 2,
  title: 'Chercher et filtrer : grep et les pipes',
  tagline: 'Un journal de 12 lignes ? Un vrai contient 2 millions de lignes.',
  description:
    "Apprenez à chercher un motif avec grep, compter avec wc, trier avec sort et enchaîner les commandes avec le pipe |.",
  difficulty: 'Facile',
  points: 150,
  duration: '20 min',
  topics: ['Linux', 'grep', 'Pipes', 'Journaux'],
  brief:
    "Le collègue vous tend le journal d'accès du site : logs/acces.log. Il faut savoir combien de requêtes ont échoué en 404, quelle adresse IP revient sans cesse et ce qu'elle essayait de faire. Les commandes utiles sont dans README.txt. Enchaînez les filtres avec le pipe « | » : la sortie de la première commande devient l'entrée de la suivante.",
  objective:
    "Salle d'entraînement : le journal est fictif et fourni localement. Toutes les commandes sont simulées dans votre navigateur.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'poste-log',
      user: 'analyste',
      cwd: '/home/analyste',
      net: [{ name: 'eth0', ip: '10.10.0.15', cidr: 24 }],
      files: {
        ...baseFiles('poste-log'),
        '/home/analyste/README.txt':
          "Atelier grep et pipes\n\n  grep motif fichier          afficher les lignes qui contiennent le motif\n  grep -c motif fichier       compter les lignes (ou grep ... | wc -l)\n  grep -i motif fichier       ignorer la casse\n  grep -v motif fichier       inverser : lignes SANS le motif\n  wc -l fichier               compter les lignes\n  sort fichier                trier les lignes\n  uniq -c                     compter les doublons consécutifs\n  cut -d ' ' -f 1 fichier     garder la 1re colonne (séparateur espace)\n\nExemple : grep 404 logs/acces.log | wc -l\nObjectif : compter les 404, trouver l'IP suspecte et retrouver le flag laissé dans une requête de debug.",
        '/home/analyste/logs/acces.log': ACCESS_LOG,
        '/home/analyste/logs/erreurs.log':
          "12/Mar/2026:03:08:12 GET /accueil 404 (fichier introuvable)\n12/Mar/2026:03:12:44 GET /admin 403 (acces refuse)\n12/Mar/2026:03:13:02 GET /connexion 404 (fichier introuvable)\n",
      },
    },
  },
  quickCommands: [
    'cat README.txt',
    'wc -l logs/acces.log',
    'grep 404 logs/acces.log',
    'grep 404 logs/acces.log | wc -l',
    "cut -d ' ' -f 1 logs/acces.log | sort | uniq -c",
    'grep flag logs/acces.log',
    'help',
  ],
  tasks: [
    {
      id: 'grep-lines',
      title: 'Compter les lignes',
      prompt: 'Combien de lignes contient logs/acces.log ? (chiffre)',
      kind: 'text',
      answers: ['12', 'douze'],
      placeholder: 'Ex. 10',
      hint: 'Tapez : wc -l logs/acces.log',
      explanation:
        "wc -l logs/acces.log affiche 12. Le même résultat s'obtient avec cat logs/acces.log | wc -l : cat envoie le contenu dans wc -l par le pipe.",
    },
    {
      id: 'grep-404',
      title: 'Requêtes en erreur 404',
      prompt: 'Combien de requêtes ont renvoyé le code 404 ? (chiffre)',
      kind: 'text',
      answers: ['4', 'quatre'],
      placeholder: 'Ex. 2',
      hint: 'Tapez : grep 404 logs/acces.log | wc -l',
      explanation:
        "grep 404 logs/acces.log garde les 4 lignes qui contiennent 404, puis wc -l les compte. Attention : /connexion apparaît aussi en 200 et en 404, d'où l'intérêt de filtrer sur le code.",
    },
    {
      id: 'grep-ip',
      title: 'Adresse IP suspecte',
      prompt: "Quelle adresse IP revient uniquement dans les requêtes 404 ?",
      kind: 'text',
      answers: ['10.20.30.44'],
      placeholder: 'Ex. 10.0.0.1',
      hint: "Tapez : grep 404 logs/acces.log, puis lisez la première colonne.",
      explanation:
        "10.20.30.44 apparaît 4 fois, toujours sur des 404, et tente même /admin/export. Les autres adresses (10.10.0.x) sont les postes internes. Pour compter les IP : cut -d ' ' -f 1 logs/acces.log | sort | uniq -c.",
    },
    {
      id: 'grep-flag',
      title: 'Flag dans une requête',
      prompt: 'Une requête de debug contient le flag. Retrouvez-le avec grep et soumettez-le.',
      kind: 'flag',
      answers: ['NETELIER{linux_pipes}'],
      placeholder: 'NETELIER{...}',
      hint: 'Tapez : grep NETELIER logs/acces.log (ou grep flag logs/acces.log)',
      explanation:
        "grep NETELIER logs/acces.log trouve la ligne GET /debug?token=NETELIER{linux_pipes}. grep est l'outil n°1 pour fouiller un fichier : motif, -i pour ignorer la casse, -v pour exclure, -n pour afficher les numéros de ligne.",
    },
  ],
  nextRoomId: 'linux-permissions',
};

/* -------------------------------------------------------------------------- */
/*  Linux 3 — Utilisateurs et permissions                                     */
/* -------------------------------------------------------------------------- */

const linuxPermissions: CyberRoom = {
  id: 'linux-permissions',
  number: 3,
  title: 'Comptes, droits et fichiers sensibles',
  tagline: 'Lire /etc/passwd, comprendre -rwxr-xr-x, repérer un compte caché.',
  description:
    "Auditez les comptes d'un serveur : trouvez un compte UID 0 non prévu, un script modifiable par tous et une copie de /etc/shadow oubliée.",
  difficulty: 'Moyen',
  points: 200,
  duration: '25 min',
  topics: ['Linux', 'Permissions', 'Utilisateurs', 'Durcissement'],
  brief:
    "Un audit rapide d'un serveur applicatif srv-app a été demandé. Trois anomalies sont signalées dans la note d'audit : un compte suspect dans /etc/passwd, un script système modifiable par n'importe qui, et une sauvegarde de /etc/shadow laissée dans /var/backups. Vous êtes connecté avec le compte analyste : vous pouvez lire /etc/passwd et lister les droits des fichiers, mais pas lire /etc/shadow.",
  objective:
    "Salle d'entraînement : la machine srv-app est simulée. Les fichiers sensibles sont protégés comme sur un vrai serveur (Permission denied).",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'srv-app',
      user: 'analyste',
      cwd: '/home/analyste',
      net: [{ name: 'eth0', ip: '10.10.0.30', cidr: 24 }],
      files: {
        ...baseFiles('srv-app'),
        '/etc/passwd': `root:x:0:0:root:/root:/bin/bash
analyste:x:1000:1000:Analyste administration:/home/analyste:/bin/bash
sauvegarde:x:1001:1001:Compte de sauvegarde:/home/sauvegarde:/bin/bash
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
mysql:x:120:125:MySQL Server:/var/lib/mysql:/bin/false
support:x:0:0:Support technique:/home/support:/bin/bash
`,
        '/etc/group': `root:x:0:
sudo:x:27:analyste
www-data:x:33:
analyste:x:1000:
sauvegarde:x:1001:
`,
        '/etc/shadow': 'root:$6$s3cr3t$...:19700:0:99999:7:::\nanalyste:$6$hash1$...:19700:0:99999:7:::\n',
        '/etc/sudoers': 'Defaults env_reset\n%sudo ALL=(ALL:ALL) ALL\nanalyste ALL=(root) NOPASSWD: /usr/bin/systemctl\n',
        '/home/analyste/README.txt':
          "Audit du serveur srv-app\n\n1) Lisez /etc/passwd : un compte autre que root a l'UID 0 (3e champ).\n2) Listez /usr/local/bin avec ls -l : un script est modifiable par tous les utilisateurs (w dans les droits du groupe others).\n3) /etc/shadow est illisible pour analyste : c'est normal. Mais une copie a été oubliée dans /var/backups.\n\nCommandes utiles : cat, ls -l, find, grep.",
        '/home/analyste/audit.txt':
          "Note d'audit :\n- Compte suspect dans /etc/passwd (UID 0)\n- Droit d'ecriture world sur un script de /usr/local/bin\n- Sauvegarde de /etc/shadow dans /var/backups\n",
        '/usr/local/bin/sauvegarde':
          '#!/bin/bash\n# Sauvegarde nocturne — proprietaire root\nrsync -a /home /var/backups/home\n',
        '/usr/local/bin/nettoi':
          '#!/bin/bash\n# Script de nettoyage des fichiers temporaires\nfind /tmp -type f -mtime +7 -delete\n',
        '/var/backups/etc_shadow.bak':
          'Copie de sauvegarde de /etc/shadow (droits oubliés : lisible par tous)\nroot:$6$s3cr3t$...:19700:0:99999:7:::\nsupport:$6$backdoor$...:19700:0:99999:7:::\n# flag: NETELIER{linux_permissions}\n',
      },
      modes: {
        '/usr/local/bin/sauvegarde': '-rwxr-xr-x',
        '/usr/local/bin/nettoi': '-rw-rw-rw-',
        '/etc/shadow': '-rw-r-----',
        '/etc/sudoers': '-r--r-----',
        '/var/backups/etc_shadow.bak': '-rw-r--r--',
      },
      restricted: ['/etc/shadow', '/etc/sudoers'],
    },
  },
  quickCommands: [
    'cat README.txt',
    'cat /etc/passwd',
    'ls -l /usr/local/bin',
    'cat /etc/shadow',
    'find /var/backups',
    'cat /var/backups/etc_shadow.bak',
    'help',
  ],
  tasks: [
    {
      id: 'perm-uid0',
      title: 'Compte avec UID 0',
      prompt: "Quel compte, autre que root, possède l'UID 0 dans /etc/passwd ?",
      kind: 'text',
      answers: ['support'],
      placeholder: 'Nom du compte',
      hint: "Lisez /etc/passwd : le 3e champ est l'UID. Cherchez la ligne qui finit par 0:0.",
      explanation:
        "La ligne support:x:0:0:... donne l'UID 0 à support : c'est un second root, probablement une porte dérobée. Un compte de support ne doit jamais avoir l'UID 0. Bon réflexe : grep ':0:0:' /etc/passwd.",
    },
    {
      id: 'perm-world-writable',
      title: 'Script modifiable par tous',
      prompt: 'Quel script de /usr/local/bin est modifiable par tous les utilisateurs ? (nom seul)',
      kind: 'text',
      answers: ['nettoi', '/usr/local/bin/nettoi'],
      placeholder: 'Nom du fichier',
      hint: 'Tapez : ls -l /usr/local/bin et regardez les droits : -rw-rw-rw- signifie que tout le monde peut écrire.',
      explanation:
        "nettoi porte -rw-rw-rw- : le « w » dans les droits others autorise n'importe qui à modifier le script. Comme il est lancé par root (cron), c'est une élévation de privilèges facile. sauvegarde (-rwxr-xr-x) n'est modifiable que par root.",
    },
    {
      id: 'perm-read-shadow',
      title: 'Lire /etc/shadow',
      prompt: "Essayez cat /etc/shadow. Que se passe-t-il ?",
      kind: 'choice',
      options: [
        'Permission denied : le fichier est lisible uniquement par root',
        'Le fichier s’affiche en clair',
        'La commande supprime le fichier',
        'cat affiche le contenu mais floute les mots de passe',
      ],
      answer: 0,
      explanation:
        "/etc/shadow contient les empreintes des mots de passe : seuls root et le groupe shadow peuvent le lire. Avec le compte analyste, cat renvoie Permission denied. C'est pour cela qu'une copie lisible par tous dans /var/backups est une faille grave.",
    },
    {
      id: 'perm-flag',
      title: 'Sauvegarde exposée',
      prompt: "Une copie de /etc/shadow est lisible dans /var/backups. Lisez-la et soumettez le flag.",
      kind: 'flag',
      answers: ['NETELIER{linux_permissions}'],
      placeholder: 'NETELIER{...}',
      hint: 'Tapez : find /var/backups puis cat /var/backups/etc_shadow.bak',
      explanation:
        "find /var/backups liste etc_shadow.bak, lisible par tous (-rw-r--r--). Un hash de mot de passe lisible peut être cassé hors ligne : il faut supprimer la copie, restreindre /var/backups à root (chmod 700) et changer les mots de passe concernés.",
    },
  ],
  nextRoomId: 'linux-services',
};

/* -------------------------------------------------------------------------- */
/*  Linux 4 — Services, ports et réseau                                       */
/* -------------------------------------------------------------------------- */

const linuxServices: CyberRoom = {
  id: 'linux-services',
  number: 4,
  title: 'Services, ports et réseau sous Linux',
  tagline: 'ip a, ss -tulpn, ps aux : voir ce qui tourne et ce qui écoute.',
  description:
    "Identifiez les interfaces réseau, les ports en écoute, le processus derrière un port et un service redémarré dans les journaux.",
  difficulty: 'Moyen',
  points: 200,
  duration: '25 min',
  topics: ['Linux', 'Réseau', 'Services', 'Journaux'],
  brief:
    "Le serveur web srv-web-01 héberge le site de l'agence. Avant de le mettre à jour, vous devez savoir ce qui tourne dessus : quelles interfaces réseau, quels ports écoutent, quel processus sert le port 80, et pourquoi un service a redémarré cette nuit. Le fichier README.txt donne les commandes. Les journaux sont dans /var/log/syslog.",
  objective:
    "Salle d'entraînement : la machine srv-web-01 est simulée. ip, ss et ps affichent des informations fictives cohérentes avec la salle.",
  entryMachine: 'local',
  machines: {
    local: {
      hostname: 'srv-web-01',
      user: 'analyste',
      cwd: '/home/analyste',
      net: [
        { name: 'eth0', ip: '10.10.5.20', cidr: 24 },
        { name: 'eth1', ip: '192.168.50.10', cidr: 24 },
      ],
      ports: [
        { proto: 'tcp', local: '0.0.0.0:22', process: 'sshd' },
        { proto: 'tcp', local: '0.0.0.0:80', process: 'nginx' },
        { proto: 'tcp', local: '127.0.0.1:3306', process: 'mysqld' },
        { proto: 'udp', local: '127.0.0.53:53', process: 'systemd-resolve', state: 'UNCONN' },
        { proto: 'tcp', local: '0.0.0.0:3306', process: 'mysqld' },
      ],
      processes: [
        'root         1  0.0  0.1 168512 11240 ?        Ss   Mar10   0:09 /sbin/init',
        'root       612  0.0  0.2  28412  9652 ?        Ss   Mar10   0:02 /usr/sbin/sshd -D',
        'www-data   701  0.0  0.4  55608 18320 ?        S    Mar10   0:14 nginx: worker process',
        'mysql      842  0.2  2.1 1284512 84200 ?       Ssl  Mar10   1:22 /usr/sbin/mysqld',
        'root       920  0.0  0.2  14820  6904 ?        S    Mar10   0:00 /usr/sbin/cron -f',
        'analyste  1044  0.0  0.1   8420  4276 pts/0    Ss   08:12   0:00 -bash',
      ],
      files: {
        ...baseFiles('srv-web-01'),
        '/home/analyste/README.txt':
          "Diagnostic du serveur web srv-web-01\n\n  ip a              afficher les interfaces et leurs adresses\n  ss -tulpn         lister les ports en écoute et le processus associe\n  ps aux            lister les processus\n  cat /var/log/syslog   lire le journal systeme\n  grep mot /var/log/syslog    chercher dans le journal\n\nObjectif : trouver les adresses IP, les ports en écoute, le processus du port 80 et le service qui a redémarre cette nuit.",
        '/var/log/syslog': `Mar 11 02:00:01 srv-web-01 CRON[890]: (root) CMD (/usr/local/bin/sauvegarde)
Mar 11 03:14:02 srv-web-01 systemd[1]: Stopped target multi-user.target
Mar 11 03:14:02 srv-web-01 systemd[1]: Restarted mysql.service - MySQL Community Server.
Mar 11 03:14:09 srv-web-01 systemd[1]: Started nginx.service - A high performance web server.
Mar 11 03:20:11 srv-web-01 sshd[1020]: Failed password for backup from 10.10.9.77 port 40222 ssh2
Mar 11 03:20:13 srv-web-01 sshd[1020]: Failed password for backup from 10.10.9.77 port 40224 ssh2
Mar 11 03:20:15 srv-web-01 sshd[1020]: Accepted password for backup from 10.10.9.77 port 40228 ssh2
Mar 11 08:12:40 srv-web-01 sshd[1041]: Accepted publickey for analyste from 10.10.0.5 port 51822
`,
        '/opt/sauvegarde/flag.txt': 'NETELIER{linux_services}\n',
        '/etc/nginx/conf.d/default.conf': 'server {\n    listen 80 default_server;\n    server_name _;\n    root /var/www/html;\n}\n',
      },
    },
  },
  quickCommands: ['cat README.txt', 'ip a', 'ss -tulpn', 'ps aux', 'cat /var/log/syslog', 'grep mysql /var/log/syslog', 'cat /opt/sauvegarde/flag.txt', 'help'],
  tasks: [
    {
      id: 'svc-ip',
      title: 'Adresse de eth0',
      prompt: "Quelle adresse IP porte l'interface eth0 ?",
      kind: 'text',
      answers: ['10.10.5.20', '10.10.5.20/24'],
      placeholder: 'Ex. 192.168.1.10',
      hint: 'Tapez : ip a',
      explanation:
        "ip a (ou ip addr) affiche chaque interface et sa ligne inet. eth0 porte 10.10.5.20/24. Sur une vraie machine, la commande complète est souvent écrite « ip a » pour « ip address show ».",
    },
    {
      id: 'svc-port',
      title: 'Port dangereusement exposé',
      prompt: "D'après ss -tulpn, quel port de base de données écoute sur toutes les interfaces (0.0.0.0) au lieu de 127.0.0.1 ? (numéro)",
      kind: 'text',
      answers: ['3306'],
      placeholder: 'Ex. 443',
      hint: 'Tapez : ss -tulpn et repérez mysqld sur 0.0.0.0.',
      explanation:
        "Le port 3306 apparaît deux fois : 127.0.0.1:3306 (accessible uniquement en local, correct) et 0.0.0.0:3306 (accessible depuis tout le réseau, dangereux). Un service de base de données doit écouter sur 127.0.0.1 ou être filtré par un pare-feu.",
    },
    {
      id: 'svc-proc',
      title: 'Processus du port 80',
      prompt: 'Quel processus écoute sur le port 80 ?',
      kind: 'text',
      answers: ['nginx', 'www-data', 'nginx: worker process'],
      placeholder: 'Nom du processus',
      hint: 'Tapez : ss -tulpn, puis ps aux pour confirmer.',
      explanation:
        "ss -tulpn associe le port 80 à nginx. ps aux montre les processus nginx lancés par l'utilisateur www-data : le serveur web ne tourne pas en root, c'est une bonne pratique de sécurité.",
    },
    {
      id: 'svc-restart',
      title: 'Service redémarré',
      prompt: "Quel service a redémarré à 03:14 dans /var/log/syslog ? (nom sans l'extension .service)",
      kind: 'text',
      answers: ['mysql', 'mysql.service'],
      placeholder: 'Nom du service',
      hint: 'Tapez : grep 03:14 /var/log/syslog',
      explanation:
        "Le journal indique « Restarted mysql.service » à 03:14:02. Un redémarrage de service à 3 h du matin sans maintenance planifiée mérite une enquête : c'est souvent le signe d'une action non autorisée, ou d'un plantage.",
    },
    {
      id: 'svc-flag',
      title: 'Fichier témoin',
      prompt: 'Le cron de sauvegarde a déposé un fichier témoin dans /opt/sauvegarde. Lisez-le et soumettez le flag.',
      kind: 'flag',
      answers: ['NETELIER{linux_services}'],
      placeholder: 'NETELIER{...}',
      hint: 'Tapez : cat /opt/sauvegarde/flag.txt',
      explanation:
        "cat /opt/sauvegarde/flag.txt affiche le flag. Avec ip a, ss -tulpn et ps aux, vous avez les trois réflexes d'un administrateur qui arrive sur un serveur : où est le réseau, qui écoute, qui tourne.",
    },
  ],
};

export const linuxRooms: CyberRoom[] = [linuxNavigation, linuxSearch, linuxPermissions, linuxServices];
