export type CourseTrackId = 'reseau' | 'linux' | 'cyber' | 'depannage';

export type CourseActionKind = 'lab' | 'room' | 'ticket' | 'training' | 'builder';

export interface CourseAction {
  kind: CourseActionKind;
  to: string;
  label: string;
}

export interface CourseCommand {
  cmd: string;
  desc: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  goal: string;
  keyPoints: string[];
  commands?: CourseCommand[];
  actions: CourseAction[];
  tip?: string;
}

export interface CourseTrack {
  id: CourseTrackId;
  title: string;
  platform: string;
  tagline: string;
  description: string;
  level: string;
  tone: 'lime' | 'cyan' | 'violet' | 'amber';
  lessons: CourseLesson[];
}

/* -------------------------------------------------------------------------- */
/*  École 1 — Réseau & CCNA (Cisco)                                           */
/* -------------------------------------------------------------------------- */

const trackReseau: CourseTrack = {
  id: 'reseau',
  title: 'Réseau & CCNA',
  platform: 'Cisco IOS · niveau CCNA',
  tagline: "Du premier câble jusqu'au routage, aux VLAN et aux ACL.",
  description:
    "Le parcours d'un technicien réseau : comprendre le CLI Cisco, adresser un réseau, découper des sous-réseaux, commuter, router, filtrer et dépanner. Chaque leçon se termine par un lab à faire.",
  level: 'De zéro à CCNA',
  tone: 'lime',
  lessons: [
    {
      id: 'reseau-decouvrir',
      title: 'Découvrir le réseau et le CLI Cisco',
      duration: '6 min',
      goal: "Comprendre à quoi sert un équipement réseau et taper vos premières commandes IOS.",
      keyPoints: [
        "Un commutateur relie les machines d'un même réseau ; un routeur relie des réseaux différents.",
        "Le CLI Cisco a trois modes : utilisateur (>), privilégié (#), configuration (config)#.",
        "Les abréviations marchent comme sur un vrai matériel : en, conf t, sh run, no sh, wr.",
      ],
      commands: [
        { cmd: 'enable', desc: 'passer en mode privilégié (prompt #)' },
        { cmd: 'configure terminal', desc: 'entrer en configuration globale' },
        { cmd: 'show running-config', desc: 'afficher la configuration active' },
        { cmd: 'write memory', desc: 'enregistrer la configuration' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/bienvenue-cli', label: 'Lab : Bienvenue sur le CLI' },
        { kind: 'training', to: '/entrainement/quiz-cli', label: 'Quiz : reconnaître la bonne commande' },
      ],
      tip: "Tapez ? à tout moment pour voir les commandes disponibles à cet endroit du CLI.",
    },
    {
      id: 'reseau-cables',
      title: "Ce qui se passe quand on branche un câble",
      duration: '5 min',
      goal: "Comprendre le lien physique et diagnostiquer un port éteint.",
      keyPoints: [
        "Un câble branché et deux ports allumés = lien physique. Avec shutdown, l'interface reste « administratively down ».",
        "Le ping teste la connectivité de bout en bout : il échoue dès qu'une couche casse.",
        "show ip interface brief et show interfaces status sont les deux premières commandes d'un diagnostic.",
      ],
      commands: [
        { cmd: 'show ip interface brief', desc: 'état et adresse de chaque interface' },
        { cmd: 'show interfaces status', desc: 'état et mode des ports d’un commutateur' },
        { cmd: 'no shutdown', desc: 'rallumer une interface en mode configuration' },
        { cmd: 'ping 192.168.10.10', desc: 'tester une cible' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/premier-diagnostic', label: 'Lab : le port est coupé' },
      ],
    },
    {
      id: 'reseau-ip',
      title: 'Adresser un réseau IP',
      duration: '7 min',
      goal: "Lire une adresse IP, un masque et une passerelle, puis configurer une interface de routeur.",
      keyPoints: [
        "Une adresse IP = une partie réseau + une partie hôte, découpées par le masque.",
        "La passerelle est l'adresse du routeur sur votre réseau : sans elle, aucune sortie.",
        "Chaque interface d'un routeur donne sur un réseau différent : une adresse différente par interface.",
      ],
      commands: [
        { cmd: 'ip address 192.168.10.1 255.255.255.0', desc: 'adresser l’interface courante' },
        { cmd: 'no shutdown', desc: 'activer l’interface' },
        { cmd: 'show ip interface brief', desc: 'vérifier adresse et état' },
        { cmd: 'ip route 192.168.20.0 255.255.255.0 10.0.0.2', desc: 'ajouter une route statique' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/adresser-routeur', label: 'Lab : adresser un routeur et router entre deux LAN' },
        { kind: 'training', to: '/entrainement/sous-reseaux', label: 'Atelier : sous-réseaux' },
      ],
    },
    {
      id: 'reseau-subnet',
      title: 'Découper en sous-réseaux (subnetting)',
      duration: '8 min',
      goal: "Calculer réseau, diffusion et plage utilisable d'un /26 sans calculatrice.",
      keyPoints: [
        "Un /24 contient 256 adresses ; chaque bit emprunté au masque coupe le bloc en deux.",
        "Réseau = bits hôtes à 0, diffusion = bits hôtes à 1, hôtes utilisables = tout le reste.",
        "Formule : 2^(32 − préfixe) adresses, moins 2 (réseau et diffusion).",
      ],
      commands: [
        { cmd: '255.255.255.192 = /26', desc: 'blocs de 64 adresses' },
        { cmd: '255.255.255.252 = /30', desc: 'blocs de 4 adresses (2 hôtes) : idéal pour un lien WAN' },
      ],
      actions: [
        { kind: 'training', to: '/entrainement/sous-reseaux', label: 'Atelier illimité : sous-réseaux' },
        { kind: 'lab', to: '/laboratoires/adresser-routeur', label: 'Lab : utiliser un /30 sur le WAN' },
      ],
      tip: "Refaites l'atelier jusqu'à 10 bonnes réponses de suite : c'est le meilleur test de maîtrise.",
    },
    {
      id: 'reseau-vlan',
      title: 'VLAN : séparer les services',
      duration: '8 min',
      goal: "Créer deux VLAN et placer les ports access pour isoler deux services.",
      keyPoints: [
        "Un VLAN est un réseau local logique : deux ports dans deux VLAN ne peuvent pas se parler sans routeur.",
        "Port access = port d'extrémité dans un seul VLAN. Trunk = lien entre deux commutateurs.",
        "show vlan brief vérifie les VLAN et les ports affectés.",
      ],
      commands: [
        { cmd: 'vlan 10', desc: 'créer et entrer dans le VLAN 10' },
        { cmd: 'name VENTES', desc: 'nommer le VLAN' },
        { cmd: 'switchport mode access', desc: 'mettre le port en mode access' },
        { cmd: 'switchport access vlan 10', desc: 'placer le port dans le VLAN 10' },
        { cmd: 'show vlan brief', desc: 'vérifier les VLAN et les ports' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/isolation-vlan', label: 'Lab : isolation par VLAN' },
        { kind: 'lab', to: '/laboratoires/mise-en-service', label: 'Lab : mise en service d’un commutateur' },
      ],
    },
    {
      id: 'reseau-trunk',
      title: 'Le trunk 802.1Q entre commutateurs',
      duration: '8 min',
      goal: "Faire traverser plusieurs VLAN sur un lien et n'autoriser que les VLAN utiles.",
      keyPoints: [
        "Un trunk transporte plusieurs VLAN en ajoutant une étiquette 802.1Q à chaque trame.",
        "switchport trunk allowed vlan 10,20 limite le trafic ; add 20 ajoute sans écraser la liste.",
        "show interfaces trunk affiche les VLAN autorisés de chaque côté : comparez toujours les deux extrémités.",
      ],
      commands: [
        { cmd: 'switchport mode trunk', desc: 'passer le port en trunk' },
        { cmd: 'switchport trunk allowed vlan 10,20', desc: 'définir les VLAN autorisés' },
        { cmd: 'switchport trunk allowed vlan add 20', desc: 'ajouter un VLAN à la liste existante' },
        { cmd: 'show interfaces trunk', desc: 'vérifier les VLAN transportés' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/trunk-8021q', label: 'Lab : trunk 802.1Q entre commutateurs' },
        { kind: 'lab', to: '/laboratoires/capstone-switch', label: 'Capstone : raccorder un nouveau site' },
      ],
    },
    {
      id: 'reseau-routage',
      title: 'Routage statique et route par défaut',
      duration: '8 min',
      goal: "Relier deux LAN avec des routes statiques, puis sortir vers Internet avec 0.0.0.0/0.",
      keyPoints: [
        "Le routeur ne connaît que ses réseaux connectés : il faut lui dire où trouver les autres.",
        "Route statique : ip route <réseau> <masque> <passerelle>. Sans route de retour, le ping échoue.",
        "La route par défaut 0.0.0.0/0.0.0.0 envoie tout réseau inconnu vers le fournisseur.",
      ],
      commands: [
        { cmd: 'ip route 192.168.20.0 255.255.255.0 10.0.0.2', desc: 'route vers un réseau distant' },
        { cmd: 'ip route 0.0.0.0 0.0.0.0 10.10.10.2', desc: 'route par défaut (Internet)' },
        { cmd: 'show ip route', desc: 'afficher la table de routage' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/routage-statique', label: 'Lab : routage statique entre deux sites' },
        { kind: 'lab', to: '/laboratoires/route-defaut', label: 'Lab : route par défaut vers le fournisseur' },
        { kind: 'lab', to: '/laboratoires/route-retour', label: 'Lab : la route de retour' },
      ],
    },
    {
      id: 'reseau-securite-ports',
      title: 'Sécuriser les ports (port security)',
      duration: '7 min',
      goal: "Limiter un port à une adresse MAC connue et bloquer les postes inconnus.",
      keyPoints: [
        "switchport port-security active la protection ; maximum 1 limite le nombre d'adresses MAC.",
        "sticky apprend la MAC du poste connecté ; violation restrict bloque le poste intrus sans couper le port.",
        "show port-security interface fa0/2 permet de vérifier les MAC apprises et les violations.",
      ],
      commands: [
        { cmd: 'switchport port-security', desc: 'activer le port-security sur le port' },
        { cmd: 'switchport port-security maximum 1', desc: 'une seule adresse MAC autorisée' },
        { cmd: 'switchport port-security mac-address sticky', desc: 'apprendre la MAC automatiquement' },
        { cmd: 'switchport port-security violation restrict', desc: 'bloquer l’intrus sans couper le port' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/port-security', label: 'Lab : un poste par port' },
      ],
    },
    {
      id: 'reseau-acl',
      title: 'ACL : filtrer le trafic',
      duration: '9 min',
      goal: "Écrire une ACL standard et une ACL étendue, puis les appliquer au bon endroit.",
      keyPoints: [
        "L'ACL est lue de haut en bas et finit par un deny implicite : terminez par permit any ou permit ip any any.",
        "Standard = filtre par source seulement. Étendue = source, destination, protocole et port.",
        "On applique l'ACL en entrée (in), le plus près possible de la source à filtrer.",
      ],
      commands: [
        { cmd: 'ip access-list standard ACL-ERP', desc: 'créer une ACL standard nommée' },
        { cmd: 'deny host 192.168.10.10', desc: 'refuser un poste précis' },
        { cmd: 'permit any', desc: 'autoriser tout le reste' },
        { cmd: 'ip access-group ACL-ERP in', desc: 'appliquer l’ACL sur l’interface' },
        { cmd: 'show access-lists', desc: 'vérifier les règles' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/acl-standard', label: 'Lab : filtrer un poste avec une ACL standard' },
        { kind: 'lab', to: '/laboratoires/acl-etendue', label: 'Lab : protéger une administration (ACL étendue)' },
      ],
    },
    {
      id: 'reseau-depannage',
      title: 'La méthode de dépannage Cisco',
      duration: '7 min',
      goal: "Suivre une démarche du câble jusqu'à la route pour trouver la panne.",
      keyPoints: [
        "Couche 1 : lien et port up ? Couche 2 : VLAN et trunk ? Couche 3 : adresse, passerelle, route ?",
        "Comparez toujours ce qui marche à ce qui ne marche pas : même VLAN, autre PC, autre site.",
        "Une seule modification à la fois, puis testez et vérifiez avec show.",
      ],
      commands: [
        { cmd: 'show ip interface brief', desc: 'couche 1 et 3' },
        { cmd: 'show vlan brief', desc: 'couche 2 : affectation des ports' },
        { cmd: 'show interfaces trunk', desc: 'couche 2 : VLAN transportés' },
        { cmd: 'show ip route', desc: 'couche 3 : routage' },
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/depannage-vlan', label: 'Lab : le port égaré' },
        { kind: 'lab', to: '/laboratoires/trunk-repair', label: 'Lab : le VLAN oublié sur le trunk' },
        { kind: 'lab', to: '/laboratoires/depannage-masque', label: 'Lab : le masque qui coupe le LAN' },
      ],
    },
    {
      id: 'reseau-plan-adressage',
      title: "Préparer le plan d'adressage d'un réseau",
      duration: '8 min',
      goal: "Découper une plage d'adresses entre les services et les liens d'un réseau d'entreprise.",
      keyPoints: [
        "Commencez par la liste des besoins : nombre de postes par service, serveurs, liens entre sites, Wi-Fi.",
        "Réservez les tailles utiles : /24 pour un service de 100 postes, /26 pour 50, /30 pour un lien entre deux routeurs.",
        "Choisissez une convention claire : .1 = passerelle du routeur, .10 à .250 = postes, les serveurs dans une plage dédiée.",
        "Une adresse de réseau (.0) et une de diffusion (.255) ne se donnent jamais à un équipement.",
      ],
      commands: [
        { cmd: '192.168.10.0/24 → 254 hôtes', desc: 'un service important (administration, élèves)' },
        { cmd: '192.168.20.0/26 → 62 hôtes', desc: 'un service plus petit (comptabilité, invités)' },
        { cmd: '10.0.0.0/30 → 2 hôtes', desc: 'un lien entre deux routeurs' },
      ],
      actions: [
        { kind: 'builder', to: '/constructeur?scenario=ecole', label: "Défi : construire le réseau d'une école" },
        { kind: 'builder', to: '/constructeur?scenario=agence', label: "Défi : relier une agence à deux sites" },
        { kind: 'training', to: '/entrainement/sous-reseaux', label: 'Atelier : sous-réseaux' },
      ],
      tip: "Écrivez le plan dans un tableau avant de configurer : service, réseau, masque, passerelle, plage des postes. C'est le premier document d'un projet réseau.",
    },
    {
      id: 'reseau-construire',
      title: "Construire un réseau d'entreprise de zéro",
      duration: '8 min',
      goal: "Ajouter les équipements, les câbler, les adresser et tester le premier ping.",
      keyPoints: [
        "Un réseau se construit dans l'ordre : équipements, câblage, adressage des interfaces, adressage des postes, tests.",
        "Sur un routeur, chaque interface regarde un réseau différent ; on commence par no shutdown puis ip address.",
        "Sur un commutateur, on crée les VLAN, puis on place chaque port en mode access dans son VLAN.",
        "Un ping qui échoue se diagnostique couche par couche : port, VLAN, adresse, passerelle, route.",
      ],
      commands: [
        { cmd: 'switchport access vlan 10', desc: 'placer un port dans le VLAN 10' },
        { cmd: 'switchport mode trunk', desc: 'transporter plusieurs VLAN entre deux équipements' },
        { cmd: 'ip address 192.168.10.1 255.255.255.0', desc: 'adresser une interface de routeur' },
        { cmd: 'ip route 192.168.20.0 255.255.255.0 10.0.0.2', desc: 'donner une route vers un autre réseau' },
      ],
      actions: [
        { kind: 'builder', to: '/constructeur', label: 'Ouvrir le constructeur réseau (libre)' },
        { kind: 'builder', to: '/constructeur?scenario=pme', label: 'Défi : isoler deux services dans une PME' },
      ],
      tip: "Le constructeur réseau est un simulateur libre : ajoutez des postes, des commutateurs et des routeurs, câblez-les, configurez-les et testez au fur et à mesure.",
    },
  ],
};

/* -------------------------------------------------------------------------- */
/*  École 2 — Linux & Administration système                                  */
/* -------------------------------------------------------------------------- */

const trackLinux: CourseTrack = {
  id: 'linux',
  title: 'Linux & Administration',
  platform: 'Terminal Linux simulé',
  tagline: "Les commandes d'un administrateur système : fichiers, droits, services, journaux.",
  description:
    "Prenez les réflexes d'un administrateur système : se déplacer, chercher, lire les droits, inspecter les services, comprendre les journaux et durcir un serveur. Terminal Linux réaliste avec pipes.",
  level: 'Débutant → Admin',
  tone: 'cyan',
  lessons: [
    {
      id: 'linux-terminal',
      title: "Le terminal et l'arborescence",
      duration: '6 min',
      goal: "Se déplacer dans les dossiers et lire un fichier sans quitter la ligne de commande.",
      keyPoints: [
        "Tout part de / : /home pour les comptes, /etc pour la configuration, /var/log pour les journaux.",
        "pwd dit où vous êtes, ls liste, cd entre dans un dossier, cat affiche un fichier.",
        "~ représente votre dossier personnel ; cd .. remonte d'un niveau.",
      ],
      commands: [
        { cmd: 'pwd', desc: 'afficher le dossier courant' },
        { cmd: 'ls -la', desc: 'lister avec détails et fichiers cachés' },
        { cmd: 'cd projets/api', desc: 'changer de dossier' },
        { cmd: 'cat README.txt', desc: 'afficher un fichier' },
        { cmd: 'find .', desc: 'lister tous les fichiers sous le dossier courant' },
      ],
      actions: [
        { kind: 'room', to: '/linux/linux-navigation', label: 'Salle Linux : se repérer dans un terminal' },
      ],
    },
    {
      id: 'linux-recherche',
      title: 'grep, pipes et comptage',
      duration: '7 min',
      goal: "Filtrer un journal avec grep et enchaîner les commandes avec le pipe |.",
      keyPoints: [
        "grep motif fichier garde les lignes qui contiennent le motif ; -i ignore la casse, -v inverse.",
        "Le pipe | envoie la sortie d'une commande à la suivante : grep 404 acces.log | wc -l.",
        "cut -d ' ' -f 1 extrait une colonne ; sort | uniq -c compte les valeurs.",
      ],
      commands: [
        { cmd: 'grep 404 logs/acces.log | wc -l', desc: 'compter les lignes contenant 404' },
        { cmd: "cut -d ' ' -f 1 logs/acces.log | sort | uniq -c", desc: 'compter les requêtes par IP' },
        { cmd: 'grep -i error logs/acces.log', desc: 'chercher sans tenir compte de la casse' },
        { cmd: 'grep -v 200 logs/acces.log', desc: 'afficher tout sauf les lignes avec 200' },
      ],
      actions: [
        { kind: 'room', to: '/linux/linux-recherche', label: 'Salle Linux : grep et les pipes' },
        { kind: 'room', to: '/cybersecurite/analyse-incident', label: 'Salle cyber : analyse de journaux' },
      ],
    },
    {
      id: 'linux-permissions',
      title: 'Comptes et permissions',
      duration: '8 min',
      goal: "Lire /etc/passwd, comprendre -rwxr-xr-x et repérer une mauvaise permission.",
      keyPoints: [
        "/etc/passwd est lisible par tous : user:x:UID:GID:... ; /etc/shadow (mots de passe) est réservé à root.",
        "Droits : rwx pour le propriétaire, le groupe, les autres. Un w pour others = tout le monde peut modifier.",
        "L'UID 0 est réservé à root : tout autre compte en UID 0 est une porte dérobée.",
      ],
      commands: [
        { cmd: 'cat /etc/passwd', desc: 'lister les comptes (UID dans le 3e champ)' },
        { cmd: "grep ':0:0:' /etc/passwd", desc: 'trouver tous les comptes UID 0' },
        { cmd: 'ls -l /usr/local/bin', desc: 'lire les droits des fichiers' },
        { cmd: 'find /var/backups', desc: 'repérer des sauvegardes oubliées' },
      ],
      actions: [
        { kind: 'room', to: '/linux/linux-permissions', label: 'Salle Linux : comptes, droits et fichiers sensibles' },
      ],
    },
    {
      id: 'linux-services',
      title: 'Services, ports et réseau',
      duration: '8 min',
      goal: "Voir les interfaces, les ports en écoute et les processus d'un serveur.",
      keyPoints: [
        "ip a montre les adresses des interfaces ; ss -tulpn liste les ports en écoute et leurs processus.",
        "0.0.0.0 = toutes les interfaces (exposé au réseau) ; 127.0.0.1 = local uniquement.",
        "ps aux liste les processus ; un service ne doit pas tourner en root sans nécessité.",
      ],
      commands: [
        { cmd: 'ip a', desc: 'interfaces et adresses IP' },
        { cmd: 'ss -tulpn', desc: 'ports en écoute et processus' },
        { cmd: 'ps aux', desc: 'processus en cours' },
        { cmd: 'cat /var/log/syslog', desc: 'journal système' },
      ],
      actions: [
        { kind: 'room', to: '/linux/linux-services', label: 'Salle Linux : services, ports et réseau' },
      ],
    },
    {
      id: 'linux-journaux',
      title: 'Journaux et secrets exposés',
      duration: '7 min',
      goal: "Enquêter dans les journaux et réagir quand une clé ou un mot de passe fuit.",
      keyPoints: [
        "/var/log/auth.log trace les connexions SSH et les sudo ; /var/log/syslog trace les services.",
        "Une clé privée ou un hash lisible par tous est une faille : révoquer, supprimer, restreindre.",
        "Un service inutile qui écoute est une porte d'entrée : désactivez-le ou limitez-le à 127.0.0.1.",
      ],
      commands: [
        { cmd: 'grep sshd /var/log/auth.log', desc: 'connexions et échecs SSH' },
        { cmd: 'grep -i failed /var/log/auth.log', desc: 'tentatives échouées' },
        { cmd: 'grep 03:14 /var/log/syslog', desc: 'événements autour d’une heure précise' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/cle-exposee', label: 'Salle cyber : la clé oubliée' },
        { kind: 'room', to: '/cybersecurite/analyse-incident', label: 'Salle cyber : traces dans les journaux' },
      ],
    },
    {
      id: 'linux-admin',
      title: 'Passer admin : sauvegardes et bons réflexes',
      duration: '6 min',
      goal: "Mettre en place les réflexes d'un administrateur système et réseau.",
      keyPoints: [
        "Une sauvegarde n'existe que si la restauration a été testée.",
        "Moindre privilège : chaque compte et chaque service reçoit seulement ce dont il a besoin.",
        "Documenter chaque changement et vérifier avec une commande avant de dire « c'est fait ».",
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/mise-en-service', label: 'Lab : mettre en service un équipement proprement' },
        { kind: 'ticket', to: '/depannage/inc-1063-port-security', label: 'Ticket : port bloqué par le port-security' },
        { kind: 'ticket', to: '/depannage', label: 'Voir les 10 tickets d’entreprise' },
      ],
    },
  ],
};

/* -------------------------------------------------------------------------- */
/*  École 3 — Cybersécurité                                                   */
/* -------------------------------------------------------------------------- */

const trackCyber: CourseTrack = {
  id: 'cyber',
  title: 'Cybersécurité',
  platform: 'Salles façon TryHackMe / Root Me',
  tagline: "Reconnaissance, web, secrets, SOC : apprendre en attaquant, penser en défenseur.",
  description:
    "Des salles courtes avec terminal Linux, cibles simulées et flags à capturer. Vous apprenez la méthode d'un analyste SOC et la remédiation de chaque faille, dans un cadre 100 % légal.",
  level: 'Débutant → Analyste SOC',
  tone: 'violet',
  lessons: [
    {
      id: 'cyber-cadre',
      title: 'Méthode et cadre légal',
      duration: '5 min',
      goal: "Savoir ce qu'on peut tester, et dans quel ordre.",
      keyPoints: [
        "Ne testez que des systèmes pour lesquels vous avez une autorisation écrite : c'est le périmètre.",
        "Démarche : reconnaissance → énumération → exploitation → preuve → remédiation.",
        "Toute action laisse une trace : notez les commandes et les résultats.",
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/reconnaissance', label: 'Salle : reconnaissance' },
      ],
      tip: "Ici, toutes les cibles sont fictives et simulées dans votre navigateur. Aucune requête ne sort de la page.",
    },
    {
      id: 'cyber-recon',
      title: 'Reconnaissance avec Nmap et HTTP',
      duration: '7 min',
      goal: "Découvrir les hôtes, les ports ouverts et les indices d'une page web.",
      keyPoints: [
        "nmap 10.10.0.0/24 découvre les hôtes vivants ; nmap -sV cible un hôte et donne les versions.",
        "curl affiche le HTML brut : lisez aussi les commentaires et les en-têtes.",
        "Une information « inutile » (version, commentaire de debug, bannière) est souvent le premier pas d'une attaque.",
      ],
      commands: [
        { cmd: 'nmap 10.10.0.0/24', desc: 'découvrir les hôtes actifs' },
        { cmd: 'nmap -sV 10.10.0.5', desc: 'services et versions sur une cible' },
        { cmd: 'curl http://10.10.0.5', desc: 'lire la page d’accueil en brut' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/reconnaissance', label: 'Salle : reconnaissance' },
      ],
    },
    {
      id: 'cyber-web',
      title: "Le web et l'injection SQL",
      duration: '8 min',
      goal: "Comprendre comment un formulaire mal filtré devient une porte d'entrée.",
      keyPoints: [
        "Un formulaire envoie des données ; si le serveur les colle dans une requête SQL, l'utilisateur peut écrire du SQL.",
        "admin'-- ou ' OR 1=1 -- commentent ou rendent vraie la condition : la connexion saute.",
        "Correction durable : requêtes préparées avec paramètres liés, jamais de concaténation.",
      ],
      commands: [
        { cmd: 'curl http://10.10.0.20/connexion', desc: 'lire le formulaire' },
        { cmd: "curl \"http://10.10.0.20/connexion?utilisateur=admin'--&mot_de_passe=x\"", desc: 'tester le contournement (salle autorisée)' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/portail-vulnerable', label: 'Salle : le portail vulnérable' },
      ],
    },
    {
      id: 'cyber-secrets',
      title: 'Clés, secrets et accès SSH',
      duration: '7 min',
      goal: "Identifier une clé privée exposée et savoir la remédier.",
      keyPoints: [
        "Une clé privée est un mot de passe permanent : elle ne reste jamais dans un dossier de sauvegarde.",
        "ssh -i <clé> utilisateur@hôte s'authentifie avec la clé ; le serveur accepte ou refuse.",
        "Remédiation : révoquer la clé côté serveur, la supprimer du stockage, changer les accès.",
      ],
      commands: [
        { cmd: 'ls backups', desc: 'repérer les fichiers laissés sur le poste' },
        { cmd: 'cat backups/id_ed25519', desc: 'lire la clé exposée' },
        { cmd: 'ssh -i backups/id_ed25519 backup@10.10.0.8', desc: 'se connecter avec la clé' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/cle-exposee', label: 'Salle : la clé oubliée' },
      ],
    },
    {
      id: 'cyber-soc',
      title: 'Analyse de journaux (SOC)',
      duration: '8 min',
      goal: "Reconstituer une intrusion à partir de journaux web et Linux.",
      keyPoints: [
        "Date, IP source, User-Agent, code HTTP : quatre colonnes pour trier le trafic normal du suspect.",
        "grep sur l'IP ou l'outil (sqlmap), puis lecture des lignes autour de l'incident.",
        "Conservez les preuves : les journaux servent à l'enquête, ne les supprimez jamais.",
      ],
      commands: [
        { cmd: 'grep 203.0.113.77 logs/acces.log', desc: 'toutes les requêtes de l’attaquant' },
        { cmd: 'grep sqlmap logs/acces.log', desc: 'repérer l’outil automatisé' },
        { cmd: 'grep export logs/acces.log', desc: 'trouver la requête d’export réussie' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/analyse-incident', label: 'Salle : traces dans les journaux' },
        { kind: 'room', to: '/linux/linux-recherche', label: 'Salle Linux : grep et les pipes' },
      ],
    },
    {
      id: 'cyber-xss',
      title: 'XSS : quand le navigateur exécute le visiteur',
      duration: '7 min',
      goal: "Comprendre comment un contenu piégé s'exécute chez les autres visiteurs et comment l'empêcher.",
      keyPoints: [
        "Un XSS stocké enregistre un script dans la page (livre d'or, commentaire, profil) : chaque visiteur l'exécute.",
        "Le script peut lire document.cookie et envoyer la session à l'attaquant s'il n'y a pas de protection.",
        "Correction : échapper les entrées à l'affichage, filtrer le HTML autorisé et mettre HttpOnly sur les cookies.",
      ],
      commands: [
        { cmd: 'curl http://10.10.0.30/livre-or', desc: 'lire la page et repérer le script injecté' },
        { cmd: 'grep script page.html', desc: 'chercher les balises script dans un code source' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/livre-or-xss', label: "Salle : le livre d'or piégé" },
      ],
    },
    {
      id: 'cyber-privileges',
      title: 'Élévation de privilèges : UID 0 et sudo',
      duration: '7 min',
      goal: "Repérer un compte ou une règle qui donne les droits de root sans raison.",
      keyPoints: [
        "Sous Linux, c'est l'UID qui donne les privilèges : tout compte en UID 0 est un root, quel que soit son nom.",
        "Une règle sudoers NOPASSWD: ALL pour un compte de service transforme une fuite de compte en prise de contrôle totale.",
        "Audit : lister les UID 0, lire /etc/sudoers.d, vérifier les clés autorisées, puis supprimer ce qui n'est plus justifié.",
      ],
      commands: [
        { cmd: "grep ':0:0:' /etc/passwd", desc: 'trouver tous les comptes UID 0' },
        { cmd: 'ls /etc/sudoers.d', desc: 'lister les règles sudo ajoutées' },
        { cmd: 'cat /etc/sudoers.d/maintenance', desc: 'lire une règle sudo' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/comptes-privileges', label: 'Salle : le compte oublié' },
        { kind: 'room', to: '/linux/linux-permissions', label: 'Salle Linux : comptes et permissions' },
      ],
    },
    {
      id: 'cyber-phishing',
      title: "Phishing : lire les en-têtes d'un e-mail",
      duration: '7 min',
      goal: "Reconnaître un e-mail frauduleux à partir de ses en-têtes et réagir vite.",
      keyPoints: [
        "Le nom affiché se falsifie : lisez l'adresse complète, le Return-Path et le domaine réel.",
        "Les résultats SPF et DMARC disent si le serveur expéditeur est autorisé pour ce domaine.",
        "Un lien vers un domaine inconnu ou une double extension (.pdf.html) sont des signaux d'alerte.",
        "Si un mot de passe a été saisi : réinitialiser, bloquer l'expéditeur, prévenir l'équipe.",
      ],
      commands: [
        { cmd: 'ls mail', desc: 'lister les messages et pièces jointes' },
        { cmd: 'cat mail/incident.eml', desc: 'lire les en-têtes complets du message' },
        { cmd: 'grep -i facture mail/incident.eml', desc: 'retrouver les lignes utiles' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/mail-phishing', label: 'Salle : le mail qui a tout déclenché' },
      ],
    },
    {
      id: 'cyber-ransomware',
      title: 'Rançongiciel : les premiers réflexes',
      duration: '8 min',
      goal: "Réagir à une attaque par rançongiciel sans aggraver la perte de données.",
      keyPoints: [
        "Isoler les machines touchées du réseau sans les éteindre : on coupe la propagation et on garde les preuves.",
        "Cherchez le point d'entrée : connexion distante inhabituelle, compte de service avec sudo, partage SMB.",
        "Conservez les journaux, ne payez pas la rançon et restaurez depuis une sauvegarde saine et testée.",
      ],
      commands: [
        { cmd: 'grep 198.51.100.23 logs/auth.log', desc: 'tracer les connexions de l’attaquant' },
        { cmd: 'cat logs/syslog-poste.log', desc: 'voir les fichiers chiffrés et leurs heures' },
        { cmd: 'cat preuves/chronologie.txt', desc: 'reconstituer la chronologie' },
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite/alerte-ransomware', label: 'Salle : alerte rançongiciel' },
        { kind: 'room', to: '/cybersecurite/analyse-incident', label: 'Salle : traces dans les journaux' },
      ],
    },
    {
      id: 'cyber-defense',
      title: 'Défense : durcir et filtrer',
      duration: '8 min',
      goal: "Appliquer les contre-mesures qui ferment vraiment les failles rencontrées.",
      keyPoints: [
        "Web : requêtes préparées et validation des chemins. Réseau : ACL, port security, VLAN séparés.",
        "Système : moindre privilège, moindres droits sur les fichiers, sauvegardes restreintes.",
        "Chaque faille corrigée se vérifie : on rejoue l'attaque et elle doit échouer.",
      ],
      actions: [
        { kind: 'lab', to: '/laboratoires/acl-etendue', label: 'Lab : ACL étendue' },
        { kind: 'lab', to: '/laboratoires/port-security', label: 'Lab : port security' },
        { kind: 'room', to: '/linux/linux-permissions', label: 'Salle Linux : comptes et permissions' },
      ],
    },
    {
      id: 'cyber-parcours',
      title: 'Continuer en toute légalité',
      duration: '5 min',
      goal: "Poursuivre l'entraînement sur des plateformes prévues pour ça.",
      keyPoints: [
        "Ici tout est simulé ; ne testez jamais un système réel sans autorisation écrite.",
        "Entraînez-vous ensuite sur des machines prévues pour ça (TryHackMe, Root Me, Hack The Box).",
        "Notez chaque technique apprise : commande, indice, remédiation.",
      ],
      actions: [
        { kind: 'room', to: '/cybersecurite', label: 'Voir toutes les salles cyber' },
        { kind: 'room', to: '/linux', label: 'Voir les salles Linux' },
      ],
    },
  ],
};

/* -------------------------------------------------------------------------- */
/*  École 4 — Dépannage entreprise                                            */
/* -------------------------------------------------------------------------- */

const trackDepannage: CourseTrack = {
  id: 'depannage',
  title: 'Dépannage entreprise',
  platform: 'Tickets réels · Helpdesk N1/N2',
  tagline: "Des incidents avec impact métier, comme dans un vrai service informatique.",
  description:
    "Des tickets réalistes : un poste muet, un VLAN oublié, une ACL trop large, une route de retour manquante. Vous diagnostiquez, corrigez et validez avec l'utilisateur.",
  level: 'Junior → Admin',
  tone: 'amber',
  lessons: [
    {
      id: 'fix-methode',
      title: 'La méthode de dépannage en 5 étapes',
      duration: '5 min',
      goal: "Traiter un ticket comme un professionnel, sans changer dix choses à la fois.",
      keyPoints: [
        "1. Reformuler le problème et son impact. 2. Collecter les faits (show, ping). 3. Tester une hypothèse.",
        "Une seule modification à la fois, puis vérifier ; notez ce que vous avez changé.",
        "Validez avec l'utilisateur et fermez le ticket en expliquant la cause.",
      ],
      commands: [
        { cmd: 'show ip interface brief', desc: 'état des interfaces' },
        { cmd: 'show vlan brief', desc: 'VLAN et ports' },
        { cmd: 'show ip route', desc: 'table de routage' },
        { cmd: 'ping <ip>', desc: 'tester une cible' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1042-poste-muet', label: 'Ticket : le poste de la salle de réunion est muet' },
        { kind: 'lab', to: '/laboratoires/premier-diagnostic', label: 'Lab : le port est coupé' },
      ],
    },
    {
      id: 'fix-couche2',
      title: 'Incidents de commutation : VLAN, port, trunk',
      duration: '7 min',
      goal: "Diagnostiquer un poste muet, un VLAN oublié ou un port bloqué.",
      keyPoints: [
        "Poste muet : port shutdown ? port-security en violation ? mauvais VLAN ? mauvaise passerelle ?",
        "Entre deux commutateurs : comparez show interfaces trunk des deux côtés.",
        "Un port en err-disabled se rallume avec shutdown puis no shutdown.",
      ],
      commands: [
        { cmd: 'show interfaces status', desc: 'état et mode des ports' },
        { cmd: 'show port-security interface fa0/2', desc: 'MAC apprises et violations' },
        { cmd: 'show interfaces trunk', desc: 'VLAN autorisés sur le trunk' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1042-poste-muet', label: 'Ticket : le poste de la salle de réunion est muet' },
        { kind: 'ticket', to: '/depannage/inc-1057-vlan-trunk', label: 'Ticket : le nouveau service ne voit pas son serveur' },
        { kind: 'ticket', to: '/depannage/inc-1063-port-security', label: 'Ticket : port bloqué par le port-security' },
      ],
    },
    {
      id: 'fix-securite',
      title: 'Incidents ACL et sécurité',
      duration: '7 min',
      goal: "Comprendre pourquoi une ACL bloque le bon trafic et corriger sans tout ouvrir.",
      keyPoints: [
        "Une ACL standard placée trop près de la destination bloque tous les flux vers elle.",
        "L'ordre compte : une règle deny placée avant le permit nécessaire casse le service.",
        "Vérifiez avec show access-lists et un ping entre deux hôtes clés.",
      ],
      commands: [
        { cmd: 'show access-lists', desc: 'lire les règles dans l’ordre' },
        { cmd: 'show running-config', desc: 'voir où l’ACL est appliquée' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1071-acl-erp', label: 'Ticket : l’ERP inaccessible depuis un poste' },
        { kind: 'lab', to: '/laboratoires/acl-standard', label: 'Lab : filtrer un poste avec une ACL standard' },
      ],
    },
    {
      id: 'fix-routage',
      title: 'Incidents de routage',
      duration: '7 min',
      goal: "Trouver une route manquante ou un mauvais masque entre deux sites.",
      keyPoints: [
        "Le ping aller peut marcher sans le retour : testez dans les deux sens.",
        "show ip route : la route manquante n'apparaît pas ; vérifiez aussi le masque des interfaces.",
        "Un mauvais masque coupe une partie des postes : comparez adresse/masque et plage d'hôtes.",
      ],
      commands: [
        { cmd: 'show ip route', desc: 'routes connues par le routeur' },
        { cmd: 'show ip interface brief', desc: 'adresses et masques' },
        { cmd: 'ping 192.168.20.10', desc: 'tester dans un sens puis dans l’autre' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1078-route-retour', label: 'Ticket : le site B répond une fois sur deux' },
        { kind: 'ticket', to: '/depannage/inc-1084-masque', label: 'Ticket : le routeur envoie les réponses dans le vide' },
      ],
    },
    {
      id: 'fix-vlan-utilisateur',
      title: 'Un poste a changé de service : le mauvais VLAN',
      duration: '6 min',
      goal: "Repérer un port access resté dans le VLAN par défaut après un déménagement.",
      keyPoints: [
        "Un port access dans le VLAN 1 (default) est isolé de son serveur s'il est dans un autre VLAN.",
        "show vlan brief montre le VLAN de chaque port : comparez le port du poste à celui du serveur.",
        "Correction : interface fa0/x puis switchport access vlan <numéro>, puis vérification avec show vlan brief.",
      ],
      commands: [
        { cmd: 'show vlan brief', desc: 'VLAN et ports access rattachés' },
        { cmd: 'switchport access vlan 30', desc: 'placer le port dans le VLAN 30' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1091-imprimante-vlan', label: "Ticket : l'imprimante de la scolarité a disparu" },
        { kind: 'lab', to: '/laboratoires/depannage-vlan', label: 'Lab : le port égaré' },
      ],
    },
    {
      id: 'fix-acl-implicite',
      title: "L'ACL et son refus implicite",
      duration: '7 min',
      goal: "Comprendre pourquoi une ACL qui autorise un poste bloque tous les autres.",
      keyPoints: [
        "Une ACL se lit de haut en bas et se termine toujours par un refus implicite de tout le reste.",
        "Si la dernière ligne est un deny ou s'il n'y a pas de permit final, le trafic légitime est coupé.",
        "Correction : ajouter permit ip any any en dernière ligne, après les règles précises.",
      ],
      commands: [
        { cmd: 'show access-lists', desc: 'lire les entrées dans l’ordre et leurs compteurs' },
        { cmd: 'ip access-list extended ACCES-PORTAIL', desc: 'entrer dans l’ACL nommée' },
        { cmd: 'permit ip any any', desc: 'autoriser tout le reste du trafic' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1095-acl-ecole', label: "Ticket : l'ACL du portail bloque les élèves" },
        { kind: 'lab', to: '/laboratoires/acl-etendue', label: 'Lab : ACL étendue' },
      ],
    },
    {
      id: 'fix-acces-internet',
      title: "Le site n'a plus Internet : la route par défaut",
      duration: '6 min',
      goal: "Repérer l'absence de route par défaut sur un routeur d'agence.",
      keyPoints: [
        "Sans route par défaut, un routeur ne sait pas où envoyer les paquets vers une destination inconnue.",
        "show ip route : cherchez la ligne S* 0.0.0.0/0 ; si elle manque, le routeur n'a pas de sortie.",
        "Syntaxe : ip route 0.0.0.0 0.0.0.0 <IP du routeur voisin>.",
      ],
      commands: [
        { cmd: 'show ip route', desc: 'routes connues et route par défaut' },
        { cmd: 'ip route 0.0.0.0 0.0.0.0 10.20.0.1', desc: 'ajouter la route par défaut' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1102-route-defaut', label: "Ticket : le nouveau site n'a plus Internet" },
        { kind: 'lab', to: '/laboratoires/route-defaut', label: 'Lab : route par défaut' },
      ],
    },
    {
      id: 'fix-errdisabled',
      title: 'Port en err-disabled après un changement de poste',
      duration: '7 min',
      goal: "Rétablir un port coupé par le port-security quand le poste a été remplacé.",
      keyPoints: [
        "Le port-security apprend la MAC du poste autorisé : un poste neuf déclenche une violation.",
        "Avec violation shutdown, le port passe en err-disabled : même le bon câble ne remonte pas.",
        "Correction : clear port-security sticky interface fa0/x, puis shutdown et no shutdown sur le port.",
      ],
      commands: [
        { cmd: 'show port-security interface fa0/1', desc: 'MAC apprises, violations, état du port' },
        { cmd: 'clear port-security sticky interface fa0/1', desc: 'effacer la MAC sticky apprise' },
        { cmd: 'shutdown / no shutdown', desc: 'réactiver un port err-disabled' },
      ],
      actions: [
        { kind: 'ticket', to: '/depannage/inc-1108-err-disabled', label: 'Ticket : le poste de la direction est bloqué' },
        { kind: 'lab', to: '/laboratoires/port-security', label: 'Lab : un poste par port' },
      ],
    },
    {
      id: 'fix-entreprise',
      title: 'Du ticket à la production',
      duration: '6 min',
      goal: "Adopter les réflexes d'un administrateur système et réseau en production.",
      keyPoints: [
        "Sauvegardez la configuration avant de modifier : show running-config, puis write memory.",
        "Documentez la cause et la correction dans le ticket : le prochain technicien doit comprendre.",
        "Anticipez l'impact : les changements risqués se font hors heures ouvrées.",
      ],
      actions: [
        { kind: 'ticket', to: '/depannage', label: 'Voir les 10 tickets d’entreprise' },
        { kind: 'lab', to: '/laboratoires/capstone-switch', label: 'Capstone : raccorder un nouveau site' },
      ],
    },
  ],
};

export const courseTracks: CourseTrack[] = [trackReseau, trackLinux, trackCyber, trackDepannage];

export const allLessons: (CourseLesson & { trackId: CourseTrackId })[] = courseTracks.flatMap((track) =>
  track.lessons.map((lesson) => ({ ...lesson, trackId: track.id })),
);

export function getTrackById(id: CourseTrackId): CourseTrack | undefined {
  return courseTracks.find((track) => track.id === id);
}

export function getLessonById(
  id: string | undefined,
): { track: CourseTrack; lesson: CourseLesson; index: number; next?: CourseLesson } | undefined {
  for (const track of courseTracks) {
    const index = track.lessons.findIndex((lesson) => lesson.id === id);
    if (index >= 0) {
      return { track, lesson: track.lessons[index], index, next: track.lessons[index + 1] };
    }
  }
  return undefined;
}

export function totalLessons(): number {
  return courseTracks.reduce((sum, track) => sum + track.lessons.length, 0);
}
