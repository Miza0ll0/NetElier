import type { ParcoursTrack } from './types';

export const cyberTrack: ParcoursTrack = {
  id: 'cyber',
  number: '03',
  title: 'Cybersécurité',
  subtitle: 'Blue Team & Bases Offensives',
  description:
    "Adopter la posture d'un analyste SOC : reconnaître une surface d'attaque, durcir un serveur, filtrer le réseau et répondre à un incident à partir des journaux.",
  accent: 'violet',
  icon: 'shield',
  modules: [
    {
      id: 'cyber-3-1',
      number: '3.1',
      title: 'Analyse & Reconnaissance',
      subtitle: 'Nmap, whois, dig, curl, netstat et ss',
      goal:
        "Cartographier un serveur comme un attaquant, pour comprendre ce qui est exposé et prioriser les corrections.",
      level: 'Débutant',
      duration: '30 min',
      lesson: {
        title: 'Reconnaissance : voir ce que voit l’attaquant',
        goal:
          "Utiliser les outils de reconnaissance dans un cadre autorisé et interpréter les résultats sans les surinterpréter.",
        points: [
          {
            title: 'Empreinte publique',
            body:
              "whois donne le propriétaire d'un domaine ou d'un bloc IP. dig interroge le DNS (A, MX, TXT) et révèle les services et fournisseurs liés au domaine.",
          },
          {
            title: 'Services web et HTTP',
            body:
              "curl -I envoie une requête HEAD et affiche les en-têtes : code HTTP, serveur, redirections, cookies, en-têtes de sécurité. C'est souvent le premier contact avec une application web.",
          },
          {
            title: 'Scanner les ports',
            body:
              "nmap -sV -p 22,80,443 cible quelques ports et tente d'identifier les versions de services. Un scan complet ou agressif doit toujours être autorisé par écrit.",
          },
          {
            title: 'Ports en écoute',
            body:
              "ss -tulpn (Linux) et netstat -tulnp (Windows/Linux) listent les sockets TCP/UDP en écoute, le processus et le PID. Tout service inutile exposé augmente la surface d'attaque.",
          },
        ],
        commands: [
          { command: 'whois muller.local', description: 'Interroger le registre du domaine.' },
          { command: 'dig muller.local MX +short', description: 'Afficher les enregistrements MX du domaine.' },
          { command: 'nmap -sV -p 22,80,443 10.10.30.20', description: 'Scanner les ports 22, 80 et 443 avec détection de version.' },
          { command: 'curl -I http://10.10.30.20', description: 'Afficher les en-têtes HTTP sans télécharger la page.' },
          { command: 'netstat -tulnp', description: 'Lister les ports TCP/UDP en écoute avec le processus.' },
          { command: 'ss -tulpn', description: 'Équivalent moderne de netstat sous Linux.' },
        ],
        tip:
          "Un port ouvert n'est pas forcément une vulnérabilité. Un port 8080 qui expose une interface d'admin sans mot de passe, oui.",
      },
      missions: [
        {
          id: 'cyber-3-1-1',
          number: 'Mission 3.1.1',
          ticket: 'Ticket #310',
          title: 'Cartographier le serveur web public',
          company: 'Muller & Associés',
          service: 'SOC — Audit autorisé',
          priority: 'Moyenne',
          duration: '12 min',
          simulator: 'shell',
          prompt: 'analyste@kali:~$',
          cwd: '/home/analyste',
          context:
            "Un audit externe est autorisé sur le serveur web 10.10.30.20 et le domaine muller.local. Identifiez le fournisseur DNS, les serveurs mail, les ports ouverts avec leurs versions, et les en-têtes HTTP renvoyés par le site.",
          quickCommands: [
            'whois muller.local',
            'dig muller.local MX +short',
            'nmap -sV -p 22,80,443 10.10.30.20',
            'curl -I http://10.10.30.20',
          ],
          banner: [
            { text: 'Kali GNU/Linux — Netelier Cyber Range', tone: 'info' },
            { text: 'Autorisation d’audit : AST-2026-041 — cible 10.10.30.20 uniquement', tone: 'warn' },
          ],
          responses: [
            {
              match: '^whois\\s+muller\\.local$',
              output: [
                'Domain Name: MULLER.LOCAL',
                'Registrar: Netelier Registrar SAS',
                'Creation Date: 2022-03-14T09:12:00Z',
                'Name Server: NS1.MULLER.LOCAL',
                'Name Server: NS2.MULLER.LOCAL',
                'Registrant Organization: Muller & Associés',
              ],
            },
            {
              match: '^dig\\s+muller\\.local\\s+(mx|MX)(\\s+\\+short)?$',
              output: ['10 mail1.muller.local.', '20 mail2.backup-mx.net.'],
            },
            {
              match: '^nmap\\s+-sV\\s+-p\\s*22,80,443\\s+10\\.10\\.30\\.20$',
              output: [
                'Starting Nmap 7.94 ( https://nmap.org ) at 2026-12-24 10:02 UTC',
                'Nmap scan report for srv-web.muller.local (10.10.30.20)',
                'Host is up (0.0021s latency).',
                'PORT    STATE SERVICE  VERSION',
                '22/tcp  open  ssh      OpenSSH 9.2p1 Ubuntu 2ubuntu2.13',
                '80/tcp  open  http     nginx 1.24.0',
                '443/tcp open  ssl/http nginx 1.24.0',
                'Service Info: OS: Linux; CPE: cpe:/o:linux:linux_kernel',
                'Nmap done: 1 IP address (1 host up) scanned in 4.21 seconds',
              ],
            },
            {
              match: '^curl\\s+-I\\s+https?://10\\.10\\.30\\.20/?$',
              output: [
                'HTTP/1.1 200 OK',
                'Server: nginx/1.24.0',
                'Date: Thu, 24 Dec 2026 10:03:11 GMT',
                'Content-Type: text/html; charset=utf-8',
                'X-Powered-By: PHP/8.2.12',
                'Set-Cookie: PHPSESSID=7f8c2a; Path=/; HttpOnly',
                'X-Frame-Options: SAMEORIGIN',
              ],
            },
          ],
          checks: [
            { id: 'whois', label: 'Identifier le domaine avec whois.', patterns: ['^whois\\s+muller\\.local$'] },
            { id: 'dig-mx', label: 'Lister les serveurs mail avec dig MX.', patterns: ['^dig\\s+muller\\.local\\s+mx(\\s+\\+short)?$'] },
            { id: 'nmap', label: 'Scanner les ports 22, 80 et 443 avec nmap -sV.', patterns: ['^nmap\\s+-sV\\s+-p\\s*22,80,443\\s+10\\.10\\.30\\.20$'] },
            { id: 'curl', label: 'Lire les en-têtes HTTP avec curl -I.', patterns: ['^curl\\s+-I\\s+https?://10\\.10\\.30\\.20/?$'] },
          ],
          hints: [
            'whois muller.local affiche le bureau d’enregistrement et les serveurs DNS.',
            'dig muller.local MX +short renvoie les deux serveurs mail, dont un externe : à noter pour la surface d’attaque.',
            'nmap -sV -p 22,80,443 10.10.30.20 identifie les versions. curl -I http://10.10.30.20 montre les en-têtes, dont X-Powered-By: PHP/8.2.12.',
          ],
          solution: [
            {
              title: 'Reconnaissance commentée',
              lines: [
                { command: 'whois muller.local', comment: 'Confirme le propriétaire et les serveurs DNS du domaine.' },
                { command: 'dig muller.local MX +short', comment: 'Deux MX : mail1 interne et un fournisseur externe mail2.backup-mx.net.' },
                { command: 'nmap -sV -p 22,80,443 10.10.30.20', comment: 'Trois ports ouverts : SSH 22, HTTP 80 et HTTPS 443, avec nginx 1.24.0 et OpenSSH 9.2.' },
                { command: 'curl -I http://10.10.30.20', comment: 'Le site répond 200 et expose X-Powered-By: PHP/8.2.12. Cette version devra être vérifiée.' },
              ],
            },
          ],
        },
        {
          id: 'cyber-3-1-2',
          number: 'Mission 3.1.2',
          ticket: 'Ticket #311',
          title: 'Inventorier les ports en écoute sur le serveur',
          company: 'Muller & Associés',
          service: 'SOC — Blue Team',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'shell',
          prompt: 'soc@srv-web01:~$',
          cwd: '/home/soc',
          context:
            "Le serveur web doit exposer uniquement SSH (22), HTTP (80) et HTTPS (443). Contrôlez les ports en écoute avec ss et netstat, puis confirmez avec nmap. Repérez le service inattendu.",
          quickCommands: ['ss -tulpn', 'netstat -tulnp', 'nmap -sV -p 22,80,443,3306 10.10.30.20'],
          banner: [{ text: 'Session SOC — lecture seule sur srv-web01', tone: 'muted' }],
          responses: [
            {
              match: '^(sudo\\s+)?ss\\s+-tulpn$',
              output: [
                'Netid State  Recv-Q Send-Q Local Address:Port   Peer Address:Port Process',
                'tcp   LISTEN 0      128    0.0.0.0:22           0.0.0.0:*         users:(("sshd",pid=812,fd=3))',
                'tcp   LISTEN 0      511    0.0.0.0:80           0.0.0.0:*         users:(("nginx",pid=3010,fd=6))',
                'tcp   LISTEN 0      511    0.0.0.0:443          0.0.0.0:*         users:(("nginx",pid=3010,fd=7))',
                'tcp   LISTEN 0      80     0.0.0.0:3306         0.0.0.0:*         users:(("mariadbd",pid=1420,fd=18))',
                'udp   UNCONN 0      0      127.0.0.53:53        0.0.0.0:*         users:(("systemd-resolve",pid=604,fd=12))',
              ],
            },
            {
              match: '^(sudo\\s+)?netstat\\s+-tulnp$',
              output: [
                'Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name',
                'tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN      812/sshd',
                'tcp        0      0 0.0.0.0:80              0.0.0.0:*               LISTEN      3010/nginx',
                'tcp        0      0 0.0.0.0:443             0.0.0.0:*               LISTEN      3010/nginx',
                'tcp        0      0 0.0.0.0:3306            0.0.0.0:*               LISTEN      1420/mariadbd',
                'udp        0      0 127.0.0.53:53           0.0.0.0:*                           604/systemd-resolve',
              ],
            },
            {
              match: '^nmap\\s+-sV\\s+-p\\s*22,80,443,3306\\s+10\\.10\\.30\\.20$',
              output: [
                'Nmap scan report for srv-web01 (10.10.30.20)',
                'PORT     STATE SERVICE  VERSION',
                '22/tcp   open  ssh      OpenSSH 9.2p1',
                '80/tcp   open  http     nginx 1.24.0',
                '443/tcp  open  ssl/http nginx 1.24.0',
                '3306/tcp open  mysql    MariaDB 10.11.6',
                'Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .',
              ],
            },
          ],
          checks: [
            { id: 'ss', label: 'Lister les ports avec ss -tulpn.', patterns: ['^(sudo\\s+)?ss\\s+-tulpn$'] },
            { id: 'netstat', label: 'Confirmer avec netstat -tulnp.', patterns: ['^(sudo\\s+)?netstat\\s+-tulnp$'] },
            { id: 'nmap', label: 'Confirmer de l’extérieur avec nmap -sV.', patterns: ['^nmap\\s+-sV\\s+-p\\s*22,80,443,3306\\s+10\\.10\\.30\\.20$'] },
          ],
          hints: [
            'ss -tulpn affiche TCP (-t), UDP (-u), les sockets en écoute (-l), les processus (-p) et les ports numériques (-n).',
            'netstat -tulnp donne la même information sur les systèmes plus anciens.',
            'nmap -sV -p 22,80,443,3306 10.10.30.20 confirme que MariaDB écoute sur 0.0.0.0:3306, donc accessible depuis le réseau.',
          ],
          solution: [
            {
              title: 'Analyse des ports',
              lines: [
                { command: 'ss -tulpn', comment: 'On voit sshd:22, nginx:80/443 et mariadbd:3306. Le DNS local 127.0.0.53 est normal.' },
                { command: 'netstat -tulnp', comment: 'Confirme les mêmes sockets et les PID.' },
                { command: 'nmap -sV -p 22,80,443,3306 10.10.30.20', comment: 'MariaDB 10.11.6 est exposé sur 0.0.0.0:3306 depuis l’extérieur : il devrait écouter sur 127.0.0.1 uniquement.' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'cyber-3-2',
      number: '3.2',
      title: 'Durcissement & Pare-feu',
      subtitle: 'SSH, ufw, iptables et principe du moindre privilège',
      goal:
        "Réduire la surface d'attaque d'un serveur : accès SSH restreint, pare-feu explicite et droits sudo limités au strict nécessaire.",
      level: 'Intermédiaire',
      duration: '30 min',
      lesson: {
        title: 'Durcir un serveur sans le couper',
        goal:
          "Appliquer les réglages essentiels avant d'activer un pare-feu, et vérifier chaque étape pour ne pas se verrouiller dehors.",
        points: [
          {
            title: 'Sécuriser SSH',
            body:
              "Dans /etc/ssh/sshd_config : PermitRootLogin no, PasswordAuthentication no (clés uniquement), AllowUsers limite les comptes autorisés. On valide avec sshd -t puis on recharge ssh. Gardez toujours une seconde session ouverte.",
          },
          {
            title: 'Pare-feu ufw',
            body:
              "ufw fonctionne par règles simples : ufw default deny incoming, ufw allow 22/tcp ou ufw allow from 10.10.0.0/16 to any port 22 proto tcp, puis ufw enable. ufw status verbose montre les règles actives.",
          },
          {
            title: 'iptables',
            body:
              "iptables -L -n liste les règles. -A INPUT -p tcp --dport 443 -j ACCEPT ajoute une règle en fin de chaîne, -I l'insère en tête. Les règles sont évaluées dans l'ordre : une règle DROP avant le bon ACCEPT bloque le flux.",
          },
          {
            title: 'Moindre privilège',
            body:
              "Un compte de service ne doit pas avoir ALL=(ALL) NOPASSWD:ALL. Dans /etc/sudoers.d/, limitez chaque ligne à une commande précise, par exemple deploy ALL=(root) NOPASSWD: /bin/systemctl restart netelier.service. Validez avec visudo -c.",
          },
        ],
        commands: [
          { command: 'grep -E "PermitRootLogin|PasswordAuthentication" /etc/ssh/sshd_config', description: 'Contrôler la configuration SSH active.' },
          { command: "sed -i 's/^#\\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config", description: 'Interdire la connexion directe de root.' },
          { command: "sed -i 's/^#\\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config", description: 'Imposer les clés SSH.' },
          { command: 'sshd -t', description: 'Tester la syntaxe de la configuration SSH.' },
          { command: 'systemctl reload ssh', description: 'Recharger SSH sans couper les sessions.' },
          { command: 'ufw allow from 10.10.0.0/16 to any port 22 proto tcp', description: 'Autoriser SSH depuis le réseau d’administration uniquement.' },
          { command: 'ufw enable', description: 'Activer le pare-feu.' },
          { command: 'ufw status verbose', description: 'Vérifier les règles.' },
          { command: 'iptables -L -n --line-numbers', description: 'Lister les règles iptables.' },
          { command: 'iptables -A INPUT -p tcp --dport 443 -j ACCEPT', description: 'Autoriser HTTPS en entrée.' },
          { command: 'visudo -c', description: 'Vérifier la syntaxe des fichiers sudoers.' },
        ],
        tip:
          "Avant ufw enable, autorisez toujours SSH. Sinon, la première connexion suivante sera refusée. Testez dans une console de secours.",
      },
      missions: [
        {
          id: 'cyber-3-2-1',
          number: 'Mission 3.2.1',
          ticket: 'Ticket #320',
          title: 'Durcir l’accès SSH du serveur de production',
          company: 'Muller & Associés',
          service: 'Infrastructure',
          priority: 'Critique',
          duration: '15 min',
          simulator: 'shell',
          prompt: 'admin@srv-prod:~$',
          cwd: '/home/admin',
          context:
            "Un audit a relevé que root peut se connecter en SSH et que l'authentification par mot de passe est active. Désactivez PermitRootLogin et PasswordAuthentication, testez la syntaxe, rechargez SSH. Autorisez ensuite SSH uniquement depuis le réseau d'administration 10.10.0.0/16 dans ufw, activez le pare-feu et vérifiez.",
          quickCommands: [
            'grep -E "PermitRootLogin|PasswordAuthentication" /etc/ssh/sshd_config',
            "sudo sed -i 's/^#\\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config",
            "sudo sed -i 's/^#\\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config",
            'sudo sshd -t',
            'sudo systemctl reload ssh',
            'sudo ufw allow from 10.10.0.0/16 to any port 22 proto tcp',
            'sudo ufw enable',
            'sudo ufw status verbose',
          ],
          banner: [
            { text: 'Connexion SSH sur srv-prod — session de secours ouverte', tone: 'muted' },
            { text: 'Audit : PermitRootLogin yes / PasswordAuthentication yes', tone: 'warn' },
          ],
          responses: [
            {
              match: '^(sudo\\s+)?grep\\s+-E\\s+["\']PermitRootLogin\\|PasswordAuthentication["\']\\s+/etc/ssh/sshd_config$',
              whenCheckDone: 'root-no',
              outputWhenDone: [
                'PermitRootLogin no',
                'PasswordAuthentication no',
              ],
              output: [
                '#PermitRootLogin prohibit-password',
                'PermitRootLogin yes',
                '#PasswordAuthentication yes',
              ],
            },
            {
              match: '^(sudo\\s+)?sed\\s+-i\\s+.*PermitRootLogin no.*sshd_config$',
              output: [],
            },
            {
              match: '^(sudo\\s+)?sed\\s+-i\\s+.*PasswordAuthentication no.*sshd_config$',
              output: [],
            },
            { match: '^(sudo\\s+)?sshd\\s+-t$', output: ['sshd: configuration valide.'], tone: 'ok' },
            {
              match: '^(sudo\\s+)?systemctl\\s+reload\\s+ssh(\\.service)?$',
              output: ['ssh.service rechargé. Les sessions ouvertes restent actives.'],
              tone: 'ok',
            },
            {
              match: '^(sudo\\s+)?ufw\\s+(allow|limit)(\\s+from\\s+\\S+)?\\s+((to\\s+any\\s+)?port\\s+22(\\s+proto\\s+tcp)?|22/tcp|22|ssh)$',
              output: ['Règle ajoutée : autoriser 22/tcp depuis 10.10.0.0/16.'],
              tone: 'ok',
            },
            {
              match: '^(sudo\\s+)?ufw\\s+enable$',
              output: ['Commande : ufw enable', 'Pare-feu actif et démarrage automatique activé.', 'Status: active'],
              tone: 'ok',
            },
            {
              match: '^(sudo\\s+)?ufw\\s+status(\\s+verbose)?$',
              output: [
                'Status: active',
                'Logging: on (low)',
                'Default: deny (incoming), allow (outgoing), disabled (routed)',
                '',
                'To                         Action      From',
                '--                         ------      ----',
                '22/tcp                     ALLOW IN    10.10.0.0/16',
                '443/tcp                    ALLOW IN    Anywhere',
              ],
            },
          ],
          checks: [
            { id: 'audit-ssh', label: 'Contrôler la configuration SSH actuelle.', patterns: ['^(sudo\\s+)?grep\\s+-E\\s+["\']PermitRootLogin\\|PasswordAuthentication["\']\\s+/etc/ssh/sshd_config$'] },
            { id: 'root-no', label: 'Désactiver PermitRootLogin.', patterns: ['^(sudo\\s+)?sed\\s+-i\\s+.*PermitRootLogin no.*sshd_config$'] },
            { id: 'password-no', label: 'Désactiver PasswordAuthentication.', patterns: ['^(sudo\\s+)?sed\\s+-i\\s+.*PasswordAuthentication no.*sshd_config$'] },
            { id: 'sshd-test', label: 'Tester la syntaxe avec sshd -t.', patterns: ['^(sudo\\s+)?sshd\\s+-t$'] },
            { id: 'reload-ssh', label: 'Recharger SSH avec systemctl reload ssh.', patterns: ['^(sudo\\s+)?systemctl\\s+reload\\s+ssh(\\.service)?$'] },
            { id: 'ufw-ssh', label: 'Autoriser SSH dans ufw (idéalement depuis 10.10.0.0/16).', patterns: ['^(sudo\\s+)?ufw\\s+allow(\\s+from\\s+10\\.10\\.0\\.0/16)?\\s+((to\\s+any\\s+)?port\\s+22(\\s+proto\\s+tcp)?|22/tcp|22|ssh)$', '^(sudo\\s+)?ufw\\s+(allow|limit)\\s+(22/tcp|22|ssh)$'] },
            { id: 'ufw-enable', label: 'Activer le pare-feu avec ufw enable.', patterns: ['^(sudo\\s+)?ufw\\s+enable$'] },
            { id: 'ufw-status', label: 'Vérifier les règles avec ufw status verbose.', patterns: ['^(sudo\\s+)?ufw\\s+status(\\s+verbose)?$'] },
          ],
          hints: [
            'Commencez par grep -E "PermitRootLogin|PasswordAuthentication" /etc/ssh/sshd_config pour voir l’existant.',
            "Utilisez sudo sed -i 's/^#\\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config puis la même commande pour PasswordAuthentication no.",
            'Testez avec sudo sshd -t, rechargez avec sudo systemctl reload ssh. Ensuite : sudo ufw allow from 10.10.0.0/16 to any port 22 proto tcp, sudo ufw enable, sudo ufw status verbose.',
          ],
          solution: [
            {
              title: 'Durcissement commenté',
              lines: [
                { command: 'grep -E "PermitRootLogin|PasswordAuthentication" /etc/ssh/sshd_config', comment: 'On constate que root et les mots de passe sont autorisés.' },
                { command: "sudo sed -i 's/^#\\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config", comment: 'Interdit toute connexion SSH directe en root.' },
                { command: "sudo sed -i 's/^#\\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config", comment: 'N’autorise que les clés SSH.' },
                { command: 'sudo sshd -t', comment: 'Valide la syntaxe avant de recharger : une erreur ici évite de couper SSH.' },
                { command: 'sudo systemctl reload ssh', comment: 'Applique la configuration sans interrompre les sessions.' },
                { command: 'sudo ufw allow from 10.10.0.0/16 to any port 22 proto tcp', comment: 'SSH n’est autorisé que depuis le réseau d’administration.' },
                { command: 'sudo ufw enable', comment: 'Active le pare-feu avec la règle SSH déjà en place.' },
                { command: 'sudo ufw status verbose', comment: 'Confirme que le pare-feu est actif et que la règle 22/tcp est limitée à 10.10.0.0/16.' },
              ],
            },
          ],
        },
        {
          id: 'cyber-3-2-2',
          number: 'Mission 3.2.2',
          ticket: 'Ticket #321',
          title: 'Limiter les droits sudo et filtrer le trafic avec iptables',
          company: 'Muller & Associés',
          service: 'Exploitation',
          priority: 'Haute',
          duration: '15 min',
          simulator: 'shell',
          prompt: 'admin@srv-app:~$',
          cwd: '/home/admin',
          context:
            "Le compte deploy possède ALL=(ALL) NOPASSWD:ALL dans /etc/sudoers.d/deploy. Il ne doit pouvoir redémarrer que le service netelier.service. Le serveur ne doit exposer que SSH (22) et HTTPS (443) ; HTTP (80) doit être bloqué. Contrôlez sudoers, corrigez-le, validez, puis appliquez les règles iptables et vérifiez.",
          quickCommands: [
            'sudo cat /etc/sudoers.d/deploy',
            "sudo sed -i 's|deploy ALL=(ALL) NOPASSWD:ALL|deploy ALL=(root) NOPASSWD: /bin/systemctl restart netelier.service|' /etc/sudoers.d/deploy",
            'sudo visudo -c',
            'sudo iptables -L -n --line-numbers',
            'sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT',
            'sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT',
            'sudo iptables -A INPUT -p tcp --dport 80 -j DROP',
            'sudo iptables -L -n --line-numbers',
          ],
          banner: [{ text: 'Session admin sur srv-app — audit sudoers en cours', tone: 'warn' }],
          responses: [
            {
              match: '^(sudo\\s+)?cat\\s+/etc/sudoers\\.d/deploy$',
              whenCheckDone: 'sudo-limite',
              outputWhenDone: ['deploy ALL=(root) NOPASSWD: /bin/systemctl restart netelier.service'],
              output: ['deploy ALL=(ALL) NOPASSWD:ALL'],
            },
            {
              match: '^(sudo\\s+)?sed\\s+-i\\s+.*deploy ALL=\\(root\\) NOPASSWD: /bin/systemctl restart netelier\\.service.*sudoers\\.d/deploy$',
              output: [],
            },
            {
              match: '^(sudo\\s+)?visudo\\s+-c$',
              whenCheckDone: 'sudo-limite',
              outputWhenDone: ['/etc/sudoers: parsed OK', '/etc/sudoers.d/deploy: parsed OK'],
              output: ['/etc/sudoers: parsed OK', '/etc/sudoers.d/deploy: parsed OK'],
              tone: 'ok',
            },
            {
              match: '^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+22\\s+-j\\s+ACCEPT$',
              output: [],
            },
            {
              match: '^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+443\\s+-j\\s+ACCEPT$',
              output: [],
            },
            {
              match: '^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+80\\s+-j\\s+DROP$',
              output: [],
            },
            {
              match: '^(sudo\\s+)?iptables\\s+-L(\\s+-n)?(\\s+--line-numbers)?$',
              whenCheckDone: 'iptables-http-drop',
              outputWhenDone: [
                'Chain INPUT (policy ACCEPT)',
                'num  target     prot opt source               destination',
                '1    ACCEPT     tcp  --  0.0.0.0/0            0.0.0.0/0            tcp dpt:22',
                '2    ACCEPT     tcp  --  0.0.0.0/0            0.0.0.0/0            tcp dpt:443',
                '3    DROP       tcp  --  0.0.0.0/0            0.0.0.0/0            tcp dpt:80',
              ],
              output: [
                'Chain INPUT (policy ACCEPT)',
                'num  target     prot opt source               destination',
                '1    ACCEPT     all  --  0.0.0.0/0            0.0.0.0/0            state RELATED,ESTABLISHED',
                '2    ACCEPT     tcp  --  0.0.0.0/0            0.0.0.0/0            tcp dpt:22',
              ],
            },
          ],
          checks: [
            { id: 'lire-sudoers', label: 'Lire la règle sudo actuelle de deploy.', patterns: ['^(sudo\\s+)?cat\\s+/etc/sudoers\\.d/deploy$'] },
            { id: 'sudo-limite', label: 'Limiter deploy au redémarrage de netelier.service.', patterns: ['^(sudo\\s+)?sed\\s+-i\\s+.*deploy ALL=\\(root\\) NOPASSWD: /bin/systemctl restart netelier\\.service.*sudoers\\.d/deploy$'] },
            { id: 'visudo', label: 'Valider sudoers avec visudo -c.', patterns: ['^(sudo\\s+)?visudo\\s+-c$'] },
            { id: 'iptables-https', label: 'Autoriser HTTPS (443) dans iptables.', patterns: ['^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+443\\s+-j\\s+ACCEPT$'] },
            { id: 'iptables-ssh', label: 'Autoriser SSH (22) dans iptables.', patterns: ['^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+22\\s+-j\\s+ACCEPT$'] },
            { id: 'iptables-http-drop', label: 'Bloquer HTTP (80) dans iptables.', patterns: ['^(sudo\\s+)?iptables\\s+-A\\s+INPUT\\s+-p\\s+tcp\\s+--dport\\s+80\\s+-j\\s+DROP$'] },
            { id: 'iptables-verif', label: 'Vérifier les règles avec iptables -L -n --line-numbers.', patterns: ['^(sudo\\s+)?iptables\\s+-L(\\s+-n)?(\\s+--line-numbers)?$'] },
          ],
          hints: [
            'sudo cat /etc/sudoers.d/deploy montre la règle trop permissive.',
            "sed -i remplace la ligne par : deploy ALL=(root) NOPASSWD: /bin/systemctl restart netelier.service. Validez avec sudo visudo -c.",
            'Ajoutez les règles dans l’ordre : ACCEPT 22, ACCEPT 443, DROP 80. Vérifiez ensuite avec sudo iptables -L -n --line-numbers.',
          ],
          solution: [
            {
              title: 'Moindre privilège et filtrage',
              lines: [
                { command: 'sudo cat /etc/sudoers.d/deploy', comment: 'ALL=(ALL) NOPASSWD:ALL donne tous les droits sans mot de passe : trop large.' },
                { command: "sudo sed -i 's|deploy ALL=(ALL) NOPASSWD:ALL|deploy ALL=(root) NOPASSWD: /bin/systemctl restart netelier.service|' /etc/sudoers.d/deploy", comment: 'Le compte deploy ne peut plus lancer que la commande de redémarrage.' },
                { command: 'sudo visudo -c', comment: 'Vérifie la syntaxe : une erreur dans sudoers peut bloquer tout sudo.' },
                { command: 'sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT', comment: 'Autorise SSH en entrée.' },
                { command: 'sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT', comment: 'Autorise HTTPS en entrée.' },
                { command: 'sudo iptables -A INPUT -p tcp --dport 80 -j DROP', comment: 'Bloque HTTP en clair.' },
                { command: 'sudo iptables -L -n --line-numbers', comment: 'Contrôle l’ordre des règles : 22 et 443 acceptés avant le DROP de 80.' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'cyber-3-3',
      number: '3.3',
      title: 'Analyse de Logs & Réponse aux Incidents (SOC)',
      subtitle: 'Brute-force, scan, élévation de privilèges et injection web',
      goal:
        "Lire des journaux d'incident, identifier l'IP ou le compte suspect, qualifier l'attaque et choisir la bonne remédiation.",
      level: 'Intermédiaire',
      duration: '40 min',
      lesson: {
        title: 'Méthode SOC en 4 réflexes',
        goal:
          "Transformer une ligne de log en décision : qui, quoi, quand, quelle action immédiate et quelle correction durable.",
        points: [
          {
            title: '1. Repérer l’indicateur',
            body:
              "Cherchez l'adresse IP, le compte ou l'URL qui revient anormalement. Un même compte avec 40 échecs en 2 minutes est plus suspect qu'une erreur isolée.",
          },
          {
            title: '2. Qualifier l’attaque',
            body:
              "Échecs répétés sur SSH = brute-force. Connexions sur de nombreux ports en quelques secondes = scan. Commande sudo inattendue depuis un compte web = élévation de privilèges. Paramètre SQL ou script dans une URL = injection web.",
          },
          {
            title: '3. Choisir la remédiation immédiate',
            body:
              "Bloquer l'IP au pare-feu, désactiver ou verrouiller le compte, isoler la machine, tuer la session. On préserve les preuves (copie des logs) avant toute modification.",
          },
          {
            title: '4. Corriger la cause',
            body:
              "Désactiver l'authentification par mot de passe SSH, activer Fail2ban, appliquer le moindre privilège, utiliser des requêtes paramétrées, fermer les ports inutiles. Puis vérifier et documenter.",
          },
        ],
        commands: [
          { command: 'grep "Failed password" /var/log/auth.log', description: 'Repérer les échecs SSH.' },
          { command: 'grep "Accepted" /var/log/auth.log', description: 'Voir les connexions acceptées.' },
          { command: 'awk \'{print $1}\' acces.log | sort | uniq -c | sort -nr', description: 'Compter les requêtes par IP.' },
          { command: 'journalctl -u ssh --since "10 minutes ago"', description: 'Lire les événements SSH récents.' },
          { command: 'fail2ban-client status sshd', description: 'Vérifier les IP bannies par Fail2ban.' },
          { command: 'lastb', description: 'Afficher les dernières connexions échouées.' },
        ],
        tip:
          "Ne bloquez pas une IP avant d'avoir copié les lignes de log concernées : la preuve peut disparaître avec la rotation des journaux.",
      },
      missions: [
        {
          id: 'cyber-3-3-1',
          number: 'Mission 3.3.1',
          ticket: 'Ticket #330',
          title: 'Attaque brute-force sur SSH',
          company: 'Muller & Associés',
          service: 'SOC — Niveau 1',
          priority: 'Critique',
          duration: '10 min',
          simulator: 'investigation',
          context:
            "Le serveur srv-web01 signale une hausse des connexions SSH. Le journal auth.log contient des centaines d'échecs puis une connexion réussie. Identifiez l'IP suspecte, l'attaque et la remédiation adaptée.",
          hints: [
            'Dans auth.log, la même IP apparaît des dizaines de fois avec « Failed password » en quelques secondes.',
            'Une rafale d’échecs suivie d’un succès sur le compte admin s’appelle un brute-force SSH.',
            'La bonne réponse combine blocage de l’IP, Fail2ban et désactivation de l’authentification par mot de passe au profit des clés.',
          ],
          solution: [
            {
              title: 'Lecture de l’incident',
              lines: [
                { command: 'grep "Failed password" /var/log/auth.log | awk \'{print $11}\' | sort | uniq -c', comment: '203.0.113.45 apparaît 487 fois : c’est la source de la rafale.' },
                { command: 'grep "Accepted" /var/log/auth.log', comment: 'Une connexion réussie depuis la même IP sur admin confirme le brute-force.' },
                { command: 'Action immédiate : bloquer 203.0.113.45 et désactiver le compte admin si nécessaire.', comment: 'On stoppe l’attaquant et on préserve les logs.' },
                { command: 'Action durable : Fail2ban + PasswordAuthentication no + clés SSH.', comment: 'Sans mot de passe SSH, le brute-force devient inexploitable.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'auth.log — srv-web01',
            source: '/var/log/auth.log · 24/12/2026 · 09:41',
            logLines: [
              { text: '09:41:02 sshd[4120]: Failed password for admin from 203.0.113.45 port 51422 ssh2', tone: 'warn' },
              { text: '09:41:03 sshd[4121]: Failed password for admin from 203.0.113.45 port 51430 ssh2', tone: 'warn' },
              { text: '09:41:03 sshd[4122]: Failed password for root from 203.0.113.45 port 51438 ssh2', tone: 'warn' },
              { text: '09:41:04 sshd[4123]: Failed password for admin from 203.0.113.45 port 51444 ssh2', tone: 'warn' },
              { text: '09:41:05 sshd[4124]: Failed password for admin from 203.0.113.45 port 51452 ssh2', tone: 'warn' },
              { text: '09:41:07 sshd[4125]: Accepted password for admin from 203.0.113.45 port 51460 ssh2', tone: 'error' },
              { text: '09:41:07 sshd[4125]: pam_unix(sshd:session): session opened for user admin by (uid=0)', tone: 'error' },
            ],
            questions: [
              {
                id: 'soc-bruteforce-ip',
                label: 'Quelle est l’adresse IP à l’origine de l’attaque ?',
                kind: 'text',
                accepted: ['203.0.113.45'],
                placeholder: 'Ex. 203.0.113.45',
                explanation: 'Toutes les tentatives échouées puis la connexion acceptée viennent de 203.0.113.45.',
              },
              {
                id: 'soc-bruteforce-type',
                label: 'Quel type d’attaque est visible dans ces journaux ?',
                kind: 'choice',
                options: [
                  'Brute-force SSH',
                  'Injection SQL',
                  'Scan de ports',
                  'Déni de service volumétrique',
                ],
                accepted: ['Brute-force SSH'],
                explanation: 'Des dizaines de tentatives de mot de passe en quelques secondes, puis un succès, caractérisent un brute-force SSH.',
              },
              {
                id: 'soc-bruteforce-action',
                label: 'Quelle remédiation choisir en priorité ?',
                kind: 'choice',
                options: [
                  'Bloquer 203.0.113.45, activer Fail2ban et désactiver PasswordAuthentication au profit des clés SSH',
                  'Redémarrer le serveur et ignorer l’alerte',
                  'Changer uniquement le mot de passe de root',
                  'Ouvrir le port 22 à tout Internet pour tester',
                ],
                accepted: ['Bloquer 203.0.113.45, activer Fail2ban et désactiver PasswordAuthentication au profit des clés SSH'],
                explanation: 'On bloque la source, on ralentit les tentatives suivantes avec Fail2ban et on supprime l’authentification par mot de passe.',
              },
            ],
          },
        },
        {
          id: 'cyber-3-3-2',
          number: 'Mission 3.3.2',
          ticket: 'Ticket #331',
          title: 'Scan de ports détecté par le pare-feu',
          company: 'Muller & Associés',
          service: 'SOC — Niveau 1',
          priority: 'Haute',
          duration: '8 min',
          simulator: 'investigation',
          context:
            "Le pare-feu enregistre des connexions sur de nombreux ports depuis une même IP en quelques secondes. Identifiez l'IP, le type d'activité et la bonne réaction.",
          hints: [
            'Une même IP tente les ports 21, 22, 23, 25, 80, 443, 3306, 3389 en moins de 3 secondes : ce n’est pas un usage normal.',
            'Cette énumération systématique des ports s’appelle un scan de ports (souvent réalisé avec Nmap).',
            'Il faut bloquer l’IP, vérifier qu’aucun service sensible n’est exposé et fermer les ports inutiles.',
          ],
          solution: [
            {
              title: 'Lecture de l’incident',
              lines: [
                { command: 'Compter les ports ciblés par IP', comment: '198.51.100.23 touche 14 ports différents en 2 secondes.' },
                { command: 'Qualifier : scan de ports / reconnaissance', comment: 'L’attaquant cherche les services exposés avant de cibler une vulnérabilité.' },
                { command: 'Réagir : bloquer l’IP et réduire la surface d’attaque', comment: 'On ferme les ports inutiles et on limite l’accès aux services d’administration.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'Journal pare-feu — pfSense',
            source: 'filter.log · 24/12/2026 · 11:02',
            logLines: [
              { text: '11:02:11 DROP TCP 198.51.100.23:44112 -> 10.10.30.20:21', tone: 'warn' },
              { text: '11:02:11 DROP TCP 198.51.100.23:44113 -> 10.10.30.20:22', tone: 'warn' },
              { text: '11:02:11 DROP TCP 198.51.100.23:44114 -> 10.10.30.20:23', tone: 'warn' },
              { text: '11:02:12 DROP TCP 198.51.100.23:44120 -> 10.10.30.20:25', tone: 'warn' },
              { text: '11:02:12 DROP TCP 198.51.100.23:44125 -> 10.10.30.20:80', tone: 'warn' },
              { text: '11:02:13 DROP TCP 198.51.100.23:44130 -> 10.10.30.20:443', tone: 'warn' },
              { text: '11:02:13 DROP TCP 198.51.100.23:44131 -> 10.10.30.20:3306', tone: 'error' },
              { text: '11:02:13 DROP TCP 198.51.100.23:44132 -> 10.10.30.20:3389', tone: 'warn' },
            ],
            questions: [
              {
                id: 'soc-scan-ip',
                label: 'Quelle adresse IP réalise l’activité suspecte ?',
                kind: 'text',
                accepted: ['198.51.100.23'],
                placeholder: 'Ex. 198.51.100.23',
                explanation: 'Toutes les connexions refusées proviennent de 198.51.100.23.',
              },
              {
                id: 'soc-scan-type',
                label: 'Comment qualifier cette activité ?',
                kind: 'choice',
                options: ['Scan de ports', 'Brute-force SSH', 'Injection SQL', 'Exfiltration de données'],
                accepted: ['Scan de ports'],
                explanation: 'Plusieurs ports différents sont testés en quelques secondes : c’est une reconnaissance par scan de ports.',
              },
              {
                id: 'soc-scan-action',
                label: 'Quelle est la bonne réaction ?',
                kind: 'choice',
                options: [
                  'Bloquer 198.51.100.23, vérifier les services exposés et fermer les ports inutiles',
                  'Bloquer le port 443 pour tous les utilisateurs',
                  'Répondre à l’attaquant pour négocier',
                  'Supprimer les journaux du pare-feu',
                ],
                accepted: ['Bloquer 198.51.100.23, vérifier les services exposés et fermer les ports inutiles'],
                explanation: 'On bloque la source et on réduit la surface d’attaque sans couper les services légitimes.',
              },
            ],
          },
        },
        {
          id: 'cyber-3-3-3',
          number: 'Mission 3.3.3',
          ticket: 'Ticket #332',
          title: 'Élévation de privilèges après compromission web',
          company: 'Muller & Associés',
          service: 'SOC — Niveau 2',
          priority: 'Critique',
          duration: '10 min',
          simulator: 'investigation',
          context:
            "Le compte www-data (site web) apparaît dans les journaux sudo avec des commandes réservées à root. Une session a été ouverte puis un compte a été créé. Identifiez le compte compromis, l'indice d'élévation et la remédiation.",
          hints: [
            'www-data est le compte du serveur web. Il ne devrait jamais lancer sudo /bin/bash ni useradd.',
            'La séquence sudo /bin/bash puis useradd backdoor est une élévation de privilèges réussie : l’attaquant a obtenu root.',
            'Il faut isoler la machine, préserver les logs, tuer la session, révoquer les secrets puis chercher le web shell ou la faille applicative.',
          ],
          solution: [
            {
              title: 'Lecture de l’incident',
              lines: [
                { command: 'Repérer le compte : www-data', comment: 'Le compte de service web exécute des commandes d’administration : anormal.' },
                { command: 'Repérer l’escalade : sudo /bin/bash → root', comment: 'Le compte a ouvert un shell root puis créé une porte dérobée.' },
                { command: 'Isoler : désactiver l’accès réseau, tuer la session, préserver les logs', comment: 'On empêche la persistance et on conserve les preuves.' },
                { command: 'Corriger : supprimer le compte backdoor, révoquer les secrets, corriger l’application', comment: 'Puis rechercher le web shell et la faille d’origine.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'auth.log & journal applicatif',
            source: 'srv-web01 · 24/12/2026 · 14:18',
            logLines: [
              { text: '14:18:02 www-data: sudo: www-data : TTY=unknown ; PWD=/var/www/html ; USER=root ; COMMAND=/bin/bash', tone: 'error' },
              { text: '14:18:04 www-data: useradd -m -s /bin/bash backdoor', tone: 'error' },
              { text: '14:18:04 www-data: passwd backdoor', tone: 'error' },
              { text: '14:18:09 www-data: sudo: www-data : COMMAND=/bin/cp /tmp/.cache.sh /var/www/html/health.php', tone: 'error' },
              { text: '14:19:41 kernel: [app] POST /upload.php 200 — fichier health.php créé', tone: 'warn' },
              { text: '14:20:03 kernel: [app] Connexion SSH réussie pour backdoor depuis 10.10.30.77', tone: 'error' },
            ],
            questions: [
              {
                id: 'soc-privesc-compte',
                label: 'Quel compte a été compromis et utilisé pour l’élévation ?',
                kind: 'text',
                accepted: ['www-data'],
                placeholder: 'Nom du compte',
                explanation: 'www-data, compte du serveur web, lance sudo /bin/bash et crée un compte backdoor.',
              },
              {
                id: 'soc-privesc-indice',
                label: 'Quel événement confirme l’élévation de privilèges ?',
                kind: 'choice',
                options: [
                  'www-data exécute sudo /bin/bash puis crée backdoor',
                  'Un utilisateur ouvre la page d’accueil',
                  'Le serveur redémarre après une mise à jour',
                  'Un certificat TLS expire',
                ],
                accepted: ['www-data exécute sudo /bin/bash puis crée backdoor'],
                explanation: 'Le passage de www-data à un shell root suivi de la création d’un compte est une escalade de privilèges avérée.',
              },
              {
                id: 'soc-privesc-action',
                label: 'Quelle est la première action de réponse à incident ?',
                kind: 'choice',
                options: [
                  'Isoler le serveur, préserver les logs, tuer la session et supprimer le compte backdoor',
                  'Éteindre le serveur sans copier les journaux',
                  'Changer seulement le mot de passe de backdoor',
                  'Ignorer l’alerte car www-data est un compte système',
                ],
                accepted: ['Isoler le serveur, préserver les logs, tuer la session et supprimer le compte backdoor'],
                explanation: 'On contient la compromission, on conserve les preuves, puis on éradique le compte et le web shell avant de restaurer.',
              },
            ],
          },
        },
        {
          id: 'cyber-3-3-4',
          number: 'Mission 3.3.4',
          ticket: 'Ticket #333',
          title: 'Tentative d’injection SQL sur le catalogue',
          company: 'Muller & Associés',
          service: 'SOC — Niveau 2',
          priority: 'Critique',
          duration: '10 min',
          simulator: 'investigation',
          context:
            "Le site e-commerce enregistre des requêtes anormales sur /produits.php. Le développeur a concaténé l'identifiant du produit directement dans sa requête SQL. Identifiez l'IP, l'attaque et la correction.",
          hints: [
            'Le paramètre id contient une apostrophe puis UNION SELECT : c’est une signature d’injection SQL.',
            'L’IP 192.0.2.88 tente aussi sqlmap dans le user-agent : l’attaque est automatisée.',
            'La correction durable est de passer par des requêtes préparées (PDO) et de bloquer l’IP avec une règle WAF temporaire.',
          ],
          solution: [
            {
              title: 'Lecture de l’incident',
              lines: [
                { command: 'IP source : 192.0.2.88', comment: 'Toutes les requêtes malveillantes viennent de cette adresse.' },
                { command: 'Qualifier : tentative d’injection SQL (UNION SELECT)', comment: 'L’attaquant tente de faire sortir des données de la base via le paramètre id.' },
                { command: 'Bloquer l’IP et surveiller', comment: 'Règle WAF ou pare-feu applicatif en attendant le correctif.' },
                { command: 'Corriger : requêtes préparées PDO + validation du paramètre entier', comment: 'La valeur ne doit jamais être concaténée dans la requête SQL.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'nginx access.log — shop.muller.local',
            source: '/var/log/nginx/access.log · 24/12/2026 · 16:05',
            logLines: [
              { text: '16:05:01 GET /produits.php?id=1 200 4120 "Mozilla/5.0"', tone: 'muted' },
              { text: '16:05:14 GET /produits.php?id=1%27%20OR%20%271%27%3D%271 200 4890 "Mozilla/5.0"', tone: 'warn' },
              { text: '16:05:21 GET /produits.php?id=1%27%20UNION%20SELECT%20username,password%20FROM%20users-- 200 5120 "sqlmap/1.8" 192.0.2.88', tone: 'error' },
              { text: '16:05:22 GET /produits.php?id=1%27%20UNION%20SELECT%20NULL,table_name%20FROM%20information_schema.tables-- 200 5340 "sqlmap/1.8" 192.0.2.88', tone: 'error' },
              { text: '16:05:23 GET /produits.php?id=1%27%20AND%20SLEEP(5)-- 200 4120 "sqlmap/1.8" 192.0.2.88', tone: 'error' },
              { text: '16:05:24 GET /admin/login.php 302 0 "Mozilla/5.0" 192.0.2.88', tone: 'warn' },
            ],
            questions: [
              {
                id: 'soc-sqli-ip',
                label: 'Quelle adresse IP mène l’attaque ?',
                kind: 'text',
                accepted: ['192.0.2.88'],
                placeholder: 'Ex. 192.0.2.88',
                explanation: 'Les requêtes UNION SELECT et sqlmap proviennent de 192.0.2.88.',
              },
              {
                id: 'soc-sqli-type',
                label: 'De quel type d’attaque s’agit-il ?',
                kind: 'choice',
                options: ['Injection SQL', 'Brute-force SSH', 'Scan de ports', 'Phishing'],
                accepted: ['Injection SQL'],
                explanation: 'Les charges OR 1=1, UNION SELECT et SLEEP(5) dans le paramètre id sont des injections SQL.',
              },
              {
                id: 'soc-sqli-action',
                label: 'Quelle correction durable faut-il appliquer ?',
                kind: 'choice',
                options: [
                  'Bloquer 192.0.2.88 et remplacer la concaténation SQL par des requêtes préparées PDO',
                  'Masquer le message d’erreur PHP uniquement',
                  'Autoriser toutes les IP à accéder à /admin',
                  'Sauvegarder la base sans corriger le code',
                ],
                accepted: ['Bloquer 192.0.2.88 et remplacer la concaténation SQL par des requêtes préparées PDO'],
                explanation: 'Les requêtes préparées séparent le code SQL des données. Bloquer l’IP limite l’attaque pendant la correction.',
              },
            ],
          },
        },
      ],
    },
  ],
};
