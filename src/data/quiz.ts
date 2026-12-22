export interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface QuizSessionQuestion extends QuizQuestion {
  originalId: string;
}

export const quizQuestions: QuizQuestion[] = [
  {
    id: 'q-vlan-brief',
    category: 'VLAN',
    question: 'Quelle commande affiche les VLAN et les ports qui leur sont affectés ?',
    options: ['show vlan brief', 'show interfaces trunk', 'show ip route', 'show running-config'],
    answer: 0,
    explanation:
      'show vlan brief liste les VLAN avec leur nom, leur état et les ports access rattachés. show interfaces trunk sert à vérifier les liens trunk.',
  },
  {
    id: 'q-trunk-mode',
    category: 'Trunk',
    question: 'Quelle commande transforme un port de commutateur en trunk 802.1Q statique ?',
    options: ['switchport mode trunk', 'switchport access vlan 1', 'switchport trunk native vlan 1', 'no shutdown'],
    answer: 0,
    explanation:
      'switchport mode trunk place le port en mode trunk. On configure cette commande dans le mode configuration d’interface.',
  },
  {
    id: 'q-trunk-allowed',
    category: 'Trunk',
    question: 'Quelle commande limite un trunk aux VLAN 10 et 20 ?',
    options: [
      'switchport trunk allowed vlan 10,20',
      'switchport access vlan 10,20',
      'vlan 10,20',
      'switchport mode trunk 10,20',
    ],
    answer: 0,
    explanation:
      'switchport trunk allowed vlan 10,20 remplace la liste des VLAN autorisés sur ce trunk. La variante add 20 ajoute un VLAN à la liste existante.',
  },
  {
    id: 'q-route-table',
    category: 'Routage',
    question: 'Quelle commande affiche la table de routage d’un routeur ?',
    options: ['show ip route', 'show ip interface brief', 'show interfaces status', 'show vlan brief'],
    answer: 0,
    explanation:
      'show ip route affiche les routes connectées (C) et statiques (S) que le routeur utilise pour choisir le prochain saut.',
  },
  {
    id: 'q-static-route',
    category: 'Routage',
    question: 'Comment ajouter une route statique vers 192.168.2.0/24 via 10.0.0.2 ?',
    options: [
      'ip route 192.168.2.0 255.255.255.0 10.0.0.2',
      'ip route 10.0.0.2 255.255.255.0 192.168.2.0',
      'route add 192.168.2.0 10.0.0.2',
      'ip address 192.168.2.0 255.255.255.0 10.0.0.2',
    ],
    answer: 0,
    explanation:
      'La syntaxe est ip route <réseau> <masque> <passerelle>. Ici, la passerelle 10.0.0.2 doit être joignable par une interface connectée du routeur.',
  },
  {
    id: 'q-config-mode',
    category: 'CLI',
    question: 'Dans quel mode faut-il entrer pour créer un VLAN ?',
    options: [
      'Le mode configuration globale, après configure terminal',
      'Le mode utilisateur, directement',
      'Le mode privilégié, avec la commande vlan 10',
      'Le mode configuration d’interface',
    ],
    answer: 0,
    explanation:
      'On passe de enable à configure terminal, puis on tape vlan 10. Le mode configuration globale permet ensuite d’entrer dans le mode configuration du VLAN.',
  },
  {
    id: 'q-no-shutdown',
    category: 'CLI',
    question: 'Que fait la commande no shutdown sur une interface ?',
    options: [
      'Elle active administrativement l’interface.',
      'Elle supprime l’adresse IP de l’interface.',
      'Elle remet le compteur d’erreurs à zéro.',
      'Elle désactive le port.',
    ],
    answer: 0,
    explanation:
      'no shutdown remet l’interface en service. La commande shutdown, à l’inverse, la désactive administrativement.',
  },
  {
    id: 'q-interfaces-trunk',
    category: 'Trunk',
    question: 'Quelle commande vérifie qu’un port est trunk et quels VLAN sont autorisés ?',
    options: ['show interfaces trunk', 'show vlan brief', 'show ip interface brief', 'show version'],
    answer: 0,
    explanation:
      'show interfaces trunk affiche le mode, l’encapsulation, le VLAN natif, les VLAN autorisés et les VLAN actifs sur chaque trunk.',
  },
  {
    id: 'q-inter-vlan',
    category: 'VLAN',
    question: 'Pourquoi deux postes dans deux VLAN différents ne communiquent-ils pas sans routeur ?',
    options: [
      'Les VLAN séparent les domaines de diffusion ; il faut un routage de niveau 3 entre eux.',
      'Parce que leurs adresses MAC sont toujours identiques.',
      'Parce que les câbles Ethernet ne transportent pas les paquets IP.',
      'Parce que le protocole ICMP est désactivé dans les VLAN.',
    ],
    answer: 0,
    explanation:
      'Un VLAN est un domaine de diffusion séparé. Pour passer d’un VLAN à l’autre, il faut un équipement de niveau 3 (routeur ou commutateur de niveau 3) qui route entre les sous-réseaux.',
  },
  {
    id: 'q-ipconfig',
    category: 'Poste',
    question: 'Sur un poste, quelle commande affiche l’adresse IP, le masque et la passerelle ?',
    options: ['ipconfig', 'show ip route', 'show vlan brief', 'configure terminal'],
    answer: 0,
    explanation:
      'ipconfig affiche l’adressage du poste. Vérifier IP, masque et passerelle est souvent la première étape d’un diagnostic.',
  },
  {
    id: 'q-interface-enter',
    category: 'CLI',
    question: 'Quelle commande entre dans la configuration du port Fa0/1 ?',
    options: ['interface fa0/1', 'vlan fa0/1', 'switchport fa0/1', 'enable fa0/1'],
    answer: 0,
    explanation:
      'La commande interface fa0/1, tapée en mode configuration globale, fait passer le prompt en mode configuration d’interface.',
  },
  {
    id: 'q-show-ip-brief',
    category: 'Routage',
    question: 'Quelle commande donne l’état et l’adresse IP de chaque interface d’un routeur ?',
    options: ['show ip interface brief', 'show interfaces trunk', 'show vlan brief', 'ipconfig /all'],
    answer: 0,
    explanation:
      'show ip interface brief résume chaque interface : adresse IP, état administratif et état du protocole. Utile pour repérer une interface down.',
  },
  {
    id: 'q-native-vlan',
    category: 'Trunk',
    question: 'À quoi sert le VLAN natif sur un trunk 802.1Q ?',
    options: [
      'Il transporte le trafic non étiqueté sur le lien trunk.',
      'Il chiffre les VLAN qui traversent le trunk.',
      'Il supprime automatiquement le VLAN 1.',
      'Il remplace l’adresse MAC des paquets.',
    ],
    answer: 0,
    explanation:
      'Sur un trunk 802.1Q, le trafic sans étiquette (par exemple le trafic de contrôle ou un VLAN mal déclaré) appartient au VLAN natif, par défaut le VLAN 1. Les deux extrémités doivent utiliser le même VLAN natif.',
  },
  {
    id: 'q-voice-vlan',
    category: 'VLAN',
    question: 'Comment brancher un téléphone IP et un PC sur un même port de commutateur ?',
    options: [
      'Un port access pour le PC et un port voice VLAN pour le téléphone',
      'Deux ports access sur le même câble',
      'Un port trunk interdit aux téléphones',
      'Un port routé avec une seule adresse IP',
    ],
    answer: 0,
    explanation:
      'Un port de téléphonie est configuré en mode access pour le PC (data) et avec switchport voice vlan pour le téléphone. Le téléphone étiquette lui-même sa voix, ce qui isole les deux flux.',
  },
  {
    id: 'q-show-mac',
    category: 'CLI',
    question: 'Quelle commande affiche les adresses MAC apprises par un commutateur ?',
    options: ['show mac address-table', 'show arp', 'show ip route', 'show running-config'],
    answer: 0,
    explanation:
      'show mac address-table liste les MAC apprises, le VLAN et le port associé. C’est utile pour savoir sur quel port se trouve un poste.',
  },
  {
    id: 'q-arp',
    category: 'Réseau',
    question: 'À quoi sert le protocole ARP sur un réseau local ?',
    options: [
      'À trouver l’adresse MAC associée à une adresse IP.',
      'À attribuer les adresses IP automatiquement.',
      'À router les paquets entre deux sites.',
      'À chiffrer les mots de passe.',
    ],
    answer: 0,
    explanation:
      'ARP fait le lien entre la couche 3 (IP) et la couche 2 (MAC) : avant d’envoyer une trame, le poste demande « qui a l’IP 192.168.10.1 ? » et obtient l’adresse MAC correspondante.',
  },
  {
    id: 'q-dhcp',
    category: 'Services',
    question: 'Que fait un serveur DHCP ?',
    options: [
      'Il attribue automatiquement IP, masque, passerelle et DNS aux postes.',
      'Il résout les noms de domaine en adresses IP.',
      'Il stocke les journaux des serveurs.',
      'Il filtre les paquets selon des règles.',
    ],
    answer: 0,
    explanation:
      'DHCP distribue la configuration réseau aux clients (DORA : Discover, Offer, Request, Ack). Sans DHCP, il faut configurer chaque poste à la main.',
  },
  {
    id: 'q-dns',
    category: 'Services',
    question: 'À quoi sert le DNS ?',
    options: [
      'À traduire un nom de domaine en adresse IP.',
      'À attribuer les adresses IP des postes.',
      'À empêcher les boucles de commutation.',
      'À chiffrer le trafic web.',
    ],
    answer: 0,
    explanation:
      'Le DNS associe un nom lisible (portail.ecole.local) à une adresse IP. Si le DNS ne répond pas, un nom ne se résout plus alors que le ping vers l’IP fonctionne encore.',
  },
  {
    id: 'q-default-route',
    category: 'Routage',
    question: 'Quelle commande ajoute une route par défaut via 10.0.0.2 ?',
    options: [
      'ip route 0.0.0.0 0.0.0.0 10.0.0.2',
      'ip route 10.0.0.2 0.0.0.0 0.0.0.0',
      'ip default-gateway 0.0.0.0',
      'route default 10.0.0.2',
    ],
    answer: 0,
    explanation:
      'La route par défaut s’écrit ip route 0.0.0.0 0.0.0.0 <passerelle>. Le routeur l’utilise quand aucune route plus précise ne correspond à la destination.',
  },
  {
    id: 'q-longest-match',
    category: 'Routage',
    question: 'Un routeur connaît 10.0.0.0/8 et 10.10.0.0/16. Où envoie-t-il un paquet vers 10.10.1.5 ?',
    options: [
      'Par la route /16, car elle est plus précise.',
      'Par la route /8, car elle est plus grande.',
      'Il envoie le paquet sur les deux routes.',
      'Il jette le paquet.',
    ],
    answer: 0,
    explanation:
      'Le routeur choisit toujours la route la plus précise : le préfixe le plus long qui correspond à la destination. Ici /16 gagne sur /8.',
  },
  {
    id: 'q-ping-loopback',
    category: 'Poste',
    question: 'Que teste la commande ping 127.0.0.1 sur un poste ?',
    options: [
      'La pile réseau locale du poste lui-même.',
      'Le routeur de sortie du réseau.',
      'Le serveur DNS.',
      'La passerelle par défaut.',
    ],
    answer: 0,
    explanation:
      '127.0.0.1 est l’adresse de boucle locale : si elle répond, la carte et la pile IP du poste fonctionnent. Si elle échoue, inutile de chercher plus loin sur le réseau.',
  },
  {
    id: 'q-traceroute',
    category: 'Dépannage',
    question: 'Que montre la commande traceroute (ou tracert) ?',
    options: [
      'Le chemin des routeurs traversés jusqu’à la destination.',
      'Les mots de passe des équipements traversés.',
      'La liste des VLAN du réseau.',
      'Les adresses MAC des postes.',
    ],
    answer: 0,
    explanation:
      'traceroute affiche chaque saut avec son temps de réponse. On voit ainsi le routeur où le paquet s’arrête ou ralentit.',
  },
  {
    id: 'q-trunk-mismatch',
    category: 'Dépannage',
    question: 'Deux commutateurs sont reliés, mais un seul côté est en trunk. Que se passe-t-il ?',
    options: [
      'Le lien ne transporte pas les VLAN étiquetés et le trafic entre commutateurs échoue.',
      'Le trunk fonctionne quand même en mode fallback.',
      'Les VLAN sont fusionnés automatiquement.',
      'Le port passe en mode routé.',
    ],
    answer: 0,
    explanation:
      'Un côté trunk et l’autre access crée un désaccord : les trames étiquetées sont ignorées côté access. Il faut configurer le trunk des deux côtés.',
  },
  {
    id: 'q-port-security-violation',
    category: 'Sécurité',
    question: 'Quelle action du port-security coupe le port (err-disabled) en cas de violation ?',
    options: ['shutdown', 'restrict', 'protect', 'sticky'],
    answer: 0,
    explanation:
      'violation shutdown met le port en err-disabled et coupe le lien. restrict bloque l’intrus mais laisse le port actif, protect fait de même sans journaliser. sticky concerne l’apprentissage des MAC.',
  },
  {
    id: 'q-err-disabled',
    category: 'Dépannage',
    question: 'Comment rallumer un port en err-disabled après une violation port-security ?',
    options: [
      'Interface, puis shutdown et no shutdown',
      'clear ip route *',
      'no switchport mode access',
      'Redémarrer le PC',
    ],
    answer: 0,
    explanation:
      'Un port err-disabled se réactive en le coupant puis en le rallumant : shutdown puis no shutdown. On corrige aussi la cause (MAC intrus, violation) avant de le faire.',
  },
  {
    id: 'q-acl-implicit-deny',
    category: 'ACL',
    question: 'Une ACL étendue autorise seulement un poste puis s’arrête. Que subit le reste du trafic ?',
    options: [
      'Il est refusé par le deny implicite any any.',
      'Il est autorisé par défaut.',
      'Il est routé vers la passerelle.',
      'Il est mis en file d’attente.',
    ],
    answer: 0,
    explanation:
      'Toute ACL se termine par un refus implicite. Il faut terminer par permit ip any any pour autoriser le reste du trafic.',
  },
  {
    id: 'q-acl-standard-place',
    category: 'ACL',
    question: 'Où placer de préférence une ACL standard (filtre par source) ?',
    options: [
      'Le plus près possible de la destination.',
      'Le plus près possible de la source.',
      'Sur le poste lui-même.',
      'Sur le commutateur d’accès uniquement.',
    ],
    answer: 0,
    explanation:
      'Une ACL standard ne voit que l’adresse source : placée près de la source, elle bloquerait aussi les autres destinations. On la place donc près de la destination, contrairement à l’ACL étendue.',
  },
  {
    id: 'q-wildcard',
    category: 'ACL',
    question: 'Que signifie le joker 0.0.0.255 dans une ACL ?',
    options: [
      'Les trois premiers octets sont fixes, le dernier est libre.',
      'Les trois premiers octets sont libres, le dernier est fixe.',
      'Aucune adresse ne correspond.',
      'Toutes les adresses du monde correspondent.',
    ],
    answer: 0,
    explanation:
      'Dans un joker, 0 = octet à vérifier et 255 = octet ignoré. 0.0.0.255 couvre donc 192.168.10.0 à 192.168.10.255, soit le réseau /24.',
  },
  {
    id: 'q-linux-chmod',
    category: 'Linux',
    question: 'Que fait la commande chmod 600 fichier ?',
    options: [
      'Seul le propriétaire peut lire et modifier le fichier.',
      'Tout le monde peut lire et modifier le fichier.',
      'Le fichier devient exécutable pour tous.',
      'Le fichier est supprimé.',
    ],
    answer: 0,
    explanation:
      '600 = rw- pour le propriétaire, --- pour le groupe et les autres. C’est le réglage typique d’une clé privée SSH.',
  },
  {
    id: 'q-linux-sudo',
    category: 'Linux',
    question: 'Que vérifie la commande sudo avant d’exécuter une commande en administrateur ?',
    options: [
      'Les droits accordés à l’utilisateur dans le fichier sudoers.',
      'La vitesse de la carte réseau.',
      'L’adresse MAC du serveur.',
      'Le nom du groupe DNS.',
    ],
    answer: 0,
    explanation:
      'sudo consulte /etc/sudoers et /etc/sudoers.d/. Une règle NOPASSWD: ALL pour un compte de service ouvre une porte d’entrée si ce compte est compromis.',
  },
  {
    id: 'q-linux-uid0',
    category: 'Linux',
    question: 'Dans /etc/passwd, que révèle un compte avec l’UID 0 ?',
    options: [
      'C’est un compte administrateur comme root, même s’il porte un autre nom.',
      'C’est un compte invité sans aucun droit.',
      'C’est un compte expiré.',
      'C’est un alias du groupe sudo uniquement.',
    ],
    answer: 0,
    explanation:
      'Sous Linux, c’est l’UID qui donne les privilèges, pas le nom. Tout compte en UID 0 a les droits de root : c’est pour cela qu’on le recherche dans les audits.',
  },
  {
    id: 'q-linux-iptables',
    category: 'Sécurité',
    question: 'Quelle commande montre les ports en écoute sur un serveur Linux ?',
    options: ['ss -tulpn', 'ls -la', 'chmod 755', 'df -h'],
    answer: 0,
    explanation:
      'ss -tulpn liste les sockets TCP (-t) et UDP (-u) en écoute (-l), sans résolution de noms (-n) avec le processus (-p). Un port 0.0.0.0:3306 exposé sans besoin est une surface d’attaque.',
  },
  {
    id: 'q-sql-injection',
    category: 'Cybersécurité',
    question: 'Comment empêcher durablement une injection SQL dans une page de connexion ?',
    options: [
      'Utiliser des requêtes préparées avec des paramètres liés.',
      'Cacher le champ mot de passe en HTML.',
      'Interdire le mot clé OR dans les journaux.',
      'Changer le nom des colonnes de la base.',
    ],
    answer: 0,
    explanation:
      'Les requêtes préparées séparent le code SQL des valeurs saisies : une chaîne comme admin\'-- reste une donnée. Masquer un champ ou renommer une colonne ne corrige pas la faille.',
  },
  {
    id: 'q-xss',
    category: 'Cybersécurité',
    question: 'Quel est le risque d’un XSS stocké dans un livre d’or ?',
    options: [
      'Le script s’exécute dans le navigateur des visiteurs et peut voler leur session.',
      'Le serveur redémarre à chaque visite.',
      'Les VLAN du site sont fusionnés.',
      'Le serveur web perd son adresse IP.',
    ],
    answer: 0,
    explanation:
      'Un XSS stocké enregistre le script dans la page : chaque visiteur l’exécute. Le script peut lire les cookies non protégés ou agir à la place de l’utilisateur. Il faut échapper les entrées à l’affichage et utiliser des cookies HttpOnly.',
  },
  {
    id: 'q-phishing',
    category: 'Cybersécurité',
    question: 'Quel élément d’un e-mail suspect le trahit le mieux ?',
    options: [
      'Le domaine réel de l’expéditeur, différent du nom affiché.',
      'La couleur du texte.',
      'Le nombre de destinataires.',
      'La taille de la pièce jointe.',
    ],
    answer: 0,
    explanation:
      'Le nom affiché se falsifie facilement. Il faut lire l’adresse complète et le champ Return-Path/Received : un domaine inconnu ou mal orthographié est un signal fort.',
  },
  {
    id: 'q-ransomware-reflex',
    category: 'Cybersécurité',
    question: 'Premier réflexe face à une alerte rançongiciel ?',
    options: [
      'Isoler les machines touchées du réseau sans les éteindre.',
      'Payer la rançon immédiatement.',
      'Supprimer les journaux pour gagner de la place.',
      'Redémarrer tous les serveurs en même temps.',
    ],
    answer: 0,
    explanation:
      'Isoler empêche la propagation vers les partages et les autres postes. On préserve les preuves en mémoire et les journaux, et on ne redémarre pas avant d’avoir analysé.',
  },
  {
    id: 'q-wifi-wpa',
    category: 'Sans-fil',
    question: 'Quel mode de sécurité Wi-Fi faut-il éviter aujourd’hui ?',
    options: ['WEP', 'WPA2', 'WPA3', 'WPA2-Enterprise'],
    answer: 0,
    explanation:
      'WEP se casse en quelques minutes. Utilisez WPA2 au minimum, WPA3 si possible, et WPA2-Enterprise avec un serveur d’authentification pour un réseau d’entreprise.',
  },
  {
    id: 'q-ssid-invite',
    category: 'Sans-fil',
    question: 'Comment isoler le Wi-Fi invité du réseau interne ?',
    options: [
      'Un SSID et un VLAN séparés, avec une règle de filtrage vers l’interne.',
      'Le même SSID avec un mot de passe plus long.',
      'Un débit limité seulement.',
      'Un cache DNS plus petit.',
    ],
    answer: 0,
    explanation:
      'Le Wi-Fi invité doit être dans un VLAN dédié et ne pas pouvoir joindre les serveurs internes. La séparation logique se fait par VLAN et par ACL.',
  },
  {
    id: 'q-save-config',
    category: 'CLI',
    question: 'Que se passe-t-il si on oublie write memory après une configuration Cisco ?',
    options: [
      'La configuration est perdue au redémarrage de l’équipement.',
      'Les VLAN sont supprimés immédiatement.',
      'Le routeur perd son adresse MAC.',
      'Rien, la configuration est toujours conservée.',
    ],
    answer: 0,
    explanation:
      'La configuration est en mémoire vive (running-config). write memory ou copy running-config startup-config l’enregistre en mémoire non volatile pour qu’elle survive à un redémarrage.',
  },
  {
    id: 'q-banner-motd',
    category: 'CLI',
    question: 'À quoi sert la commande banner motd ?',
    options: [
      'Afficher un message d’avertissement à chaque connexion.',
      'Changer le nom de l’équipement.',
      'Créer un VLAN par défaut.',
      'Définir l’adresse IP de gestion.',
    ],
    answer: 0,
    explanation:
      'banner motd affiche un message avant l’authentification. Un bon message rappelle que l’accès est réservé au personnel autorisé et que les actions sont journalisées.',
  },
  {
    id: 'q-enable-secret',
    category: 'CLI',
    question: 'Quelle commande protège le passage en mode privilégié ?',
    options: [
      'enable secret <mot de passe>',
      'hostname SW1',
      'switchport mode access',
      'ip address 192.168.1.1 255.255.255.0',
    ],
    answer: 0,
    explanation:
      'enable secret chiffre le mot de passe du mode privilégié. enable password le stocke en clair : il faut préférer secret.',
  },
  {
    id: 'q-misconfigured-gateway',
    category: 'Dépannage',
    question: 'Un poste joint son voisin du même sous-réseau mais aucun autre réseau. Que vérifier d’abord ?',
    options: [
      'Sa passerelle par défaut.',
      'Son adresse MAC.',
      'La couleur de son câble.',
      'Le nom de son compte.',
    ],
    answer: 0,
    explanation:
      'Sans passerelle correcte, le poste ne sait pas où envoyer les paquets destinés à un autre réseau. Même symptôme avec un masque faux : le poste croit que la destination est dans son réseau.',
  },
  {
    id: 'q-mask-symptom',
    category: 'Dépannage',
    question: 'Un poste en 192.168.40.200/24 joint son serveur, mais pas le routeur configuré en 192.168.40.1/25. Pourquoi ?',
    options: [
      'Le routeur en /25 ne voit pas les adresses au-delà de .127.',
      'Le poste a une adresse MAC interdite.',
      'Le serveur a un masque trop grand.',
      'Le VLAN 1 est désactivé.',
    ],
    answer: 0,
    explanation:
      'Un /25 s’arrête à 192.168.40.127. Le routeur considère donc 192.168.40.200 comme hors de son réseau et ne trouve pas de route pour lui répondre.',
  },
  {
    id: 'q-layer-order',
    category: 'Dépannage',
    question: 'Dans quel ordre diagnostiquer un incident réseau ?',
    options: [
      'Couche 1 (câble, port), puis couche 2 (VLAN, trunk), puis couche 3 (IP, routes).',
      'Couche 3, puis couche 1, puis couche 2.',
      'D’abord le DNS, ensuite le reste.',
      'Par ordre alphabétique des équipements.',
    ],
    answer: 0,
    explanation:
      'On vérifie d’abord ce qui est physique et local (lien, port), puis la commutation (VLAN, trunk) et enfin le routage (adresse, passerelle, route). Inutile de chercher une route si le câble est coupé.',
  },
  {
    id: 'q-osi-layer2',
    category: 'Réseau',
    question: 'À quelle couche du modèle OSI travaille un commutateur classique ?',
    options: ['Couche 2, liaison de données', 'Couche 1, physique', 'Couche 3, réseau', 'Couche 7, application'],
    answer: 0,
    explanation:
      'Le commutateur classique lit les adresses MAC et commute les trames : c’est la couche 2. Un routeur travaille en couche 3 avec les adresses IP.',
  },
  {
    id: 'q-broadcast-domain',
    category: 'VLAN',
    question: 'Combien de domaines de diffusion créent trois VLAN sur un commutateur ?',
    options: ['Trois', 'Un seul', 'Deux', 'Aucun'],
    answer: 0,
    explanation:
      'Chaque VLAN est un domaine de diffusion séparé : les broadcasts restent dans leur VLAN. Trois VLAN = trois domaines de diffusion, c’est l’un des intérêts du découpage.',
  },
  {
    id: 'q-speed-duplex',
    category: 'Réseau',
    question: 'Que provoque un désaccord de duplex (full d’un côté, half de l’autre) ?',
    options: [
      'Des collisions et des performances très dégradées.',
      'Une adresse IP en double.',
      'Une suppression automatique du VLAN.',
      'Un chiffrement des trames.',
    ],
    answer: 0,
    explanation:
      'En half-duplex, une extrémité écoute avant d’émettre, l’autre émet en même temps : collisions, retransmissions et lenteur. Laissez auto/auto ou fixez la même chose des deux côtés.',
  },
  {
    id: 'q-vlsm',
    category: 'Routage',
    question: 'Pourquoi utiliser des sous-réseaux de tailles différentes (VLSM) ?',
    options: [
      'Pour gaspiller moins d’adresses et réserver la bonne taille à chaque service.',
      'Pour supprimer le besoin de routeur.',
      'Pour rendre toutes les adresses publiques.',
      'Pour désactiver ARP.',
    ],
    answer: 0,
    explanation:
      'Avec VLSM, un lien WAN prend un /30 (2 hôtes), un petit service un /26, un gros service un /23. On économise les adresses au lieu de couper tout en /24.',
  },
];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createQuizSession(count = 8, excludeIds: string[] = []): QuizSessionQuestion[] {
  const excluded = new Set(excludeIds);
  const fresh = shuffle(quizQuestions.filter((question) => !excluded.has(question.id)));
  const fallback = shuffle(quizQuestions.filter((question) => excluded.has(question.id)));
  const selected = [...fresh, ...fallback].slice(0, Math.min(count, quizQuestions.length));
  return selected.map((question) => {
    const indexed = question.options.map((text, index) => ({
      text,
      correct: index === question.answer,
    }));
    const shuffled = shuffle(indexed);
    return {
      ...question,
      originalId: question.id,
      options: shuffled.map((option) => option.text),
      answer: shuffled.findIndex((option) => option.correct),
    };
  });
}
