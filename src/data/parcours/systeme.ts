import type { ParcoursTrack } from './types';

export const systemeTrack: ParcoursTrack = {
  id: 'systeme',
  number: '01',
  title: 'Administration Système',
  subtitle: 'Windows Server & Linux',
  description:
    "Administrer un serveur au quotidien : maîtriser le terminal Bash, structurer Active Directory, automatiser avec PowerShell et réparer les pannes à partir des journaux.",
  accent: 'lime',
  icon: 'server',
  modules: [
    {
      id: 'sys-1-1',
      number: '1.1',
      title: 'Bases Linux & Terminal Bash',
      subtitle: 'Fichiers, droits, processus, services, utilisateurs et disques',
      goal:
        "Prendre le contrôle d'un serveur Linux en ligne de commande et diagnostiquer les problèmes courants sans interface graphique.",
      level: 'Débutant',
      duration: '35 min',
      lesson: {
        title: 'Les réflexes du terminal Bash',
        goal:
          "Lire un système Linux avec les bonnes commandes : fichiers et permissions, processus et services, comptes et espace disque.",
        points: [
          {
            title: 'Fichiers et permissions',
            body:
              "ls -la affiche les fichiers cachés et les droits. chmod règle les droits (4 lecture, 2 écriture, 1 exécution), chown change le propriétaire et le groupe. find cherche par nom ou date, grep filtre du texte.",
          },
          {
            title: 'Processus et services',
            body:
              "ps aux liste les processus. systemctl status, restart et enable gèrent les services systemd. journalctl lit les journaux, avec -u pour un service précis.",
          },
          {
            title: 'Comptes utilisateurs',
            body:
              "useradd crée un compte, usermod le modifie (-aG ajoute un groupe secondaire, -c change le commentaire), passwd définit ou change le mot de passe.",
          },
          {
            title: 'Disques et espace',
            body:
              "df -h montre l'occupation des systèmes de fichiers. du -sh résume la taille d'un dossier. Les deux se lisent en humain : K, M, G.",
          },
        ],
        commands: [
          { command: 'ls -la', description: 'Lister les fichiers, droits et fichiers cachés.' },
          { command: 'chmod 640 fichier', description: 'Propriétaire rw, groupe r, autres aucun droit.' },
          { command: 'chown root:compta fichier', description: 'Changer le propriétaire et le groupe.' },
          { command: 'find /var -name "*.log" -mtime +30', description: 'Chercher les fichiers modifiés il y a plus de 30 jours.' },
          { command: 'grep -i "erreur" fichier.log', description: 'Filtrer les lignes qui contiennent un mot.' },
          { command: 'ps aux', description: 'Afficher tous les processus en cours.' },
          { command: 'systemctl status nginx', description: 'Afficher l’état du service nginx.' },
          { command: 'systemctl restart nginx', description: 'Redémarrer le service nginx.' },
          { command: 'journalctl -u nginx -n 20', description: 'Lire les 20 dernières lignes du journal de nginx.' },
          { command: 'useradd -m -s /bin/bash stagiaire', description: 'Créer un utilisateur avec son dossier personnel et Bash.' },
          { command: 'usermod -aG compta stagiaire', description: 'Ajouter l’utilisateur à un groupe secondaire.' },
          { command: 'passwd stagiaire', description: 'Définir ou modifier le mot de passe.' },
          { command: 'df -h', description: 'Afficher l’espace disque utilisé en format lisible.' },
          { command: 'du -sh /var/log', description: 'Afficher la taille totale d’un dossier.' },
        ],
        tip:
          "Avant de modifier des droits, observez toujours l'état initial avec ls -la. Une erreur de chmod peut couper l'accès à tout un service.",
      },
      missions: [
        {
          id: 'sys-1-1-1',
          number: 'Mission 1.1.1',
          ticket: 'Ticket #101',
          title: 'Le partage Comptabilité est inaccessible',
          company: 'Cabinet Lorne',
          service: 'Comptabilité',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'shell',
          prompt: 'admin@srv-compta:/srv/partage/compta$',
          cwd: '/srv/partage/compta',
          context:
            "Le service Comptabilité n'arrive plus à lire ni modifier budget.csv depuis le partage réseau. Le fichier appartient à root:root avec les droits 644. Le groupe compta doit pouvoir lire et écrire, et les autres comptes ne doivent plus rien voir.",
          quickCommands: ['ls -la', 'chown root:compta budget.csv', 'chmod 640 budget.csv', 'id julie'],
          banner: [
            { text: 'Serveur srv-compta — session administrateur', tone: 'muted' },
            { text: 'Dernière alerte : « permission denied » sur /srv/partage/compta/budget.csv', tone: 'warn' },
          ],
          responses: [
            {
              match: '^ls(\\s+-[a-z]+)*$',
              whenCheckDone: 'droits-corriges',
              outputWhenDone: [
                'total 24',
                'drwxrws---  2 root compta 4096 déc. 24 09:12 .',
                'drwxr-xr-x  4 root root   4096 déc. 20 18:40 ..',
                '-rw-r-----  1 root compta 18432 déc. 24 08:55 budget.csv',
                '-rw-r-----  1 root compta  2048 déc. 24 08:55 notes.txt',
              ],
              output: [
                'total 24',
                'drwxr-xr-x  2 root root   4096 déc. 24 09:12 .',
                'drwxr-xr-x  4 root root   4096 déc. 20 18:40 ..',
                '-rw-r--r--  1 root root  18432 déc. 24 08:55 budget.csv',
                '-rw-r--r--  1 root root   2048 déc. 24 08:55 notes.txt',
              ],
            },
            { match: '^chown\\s+(root:compta|root\\.compta)\\s+(\\S*/)?budget\\.csv$', output: [] },
            { match: '^chmod\\s+(0?640|u=rw,g=r,o=)\\s+(\\S*/)?budget\\.csv$', output: [] },
            {
              match: '^id\\s+julie$',
              whenCheckDone: 'julie-groupe',
              outputWhenDone: ['uid=1042(julie) gid=1042(julie) groupes=1042(julie),2001(compta)'],
              output: ['uid=1042(julie) gid=1042(julie) groupes=1042(julie),2001(compta)'],
            },
            {
              match: '^id\\s+julie$',
              output: ['uid=1042(julie) gid=1042(julie) groupes=1042(julie),2001(compta)'],
            },
            {
              match: '^(sudo\\s+)?(cat|less)\\s+(\\S*/)?(budget\\.csv)$',
              output: ['cat: budget.csv: Permission denied'],
              tone: 'error',
            },
          ],
          checks: [
            { id: 'inspecte-droits', label: 'Inspecter les droits de budget.csv avec ls -la.', patterns: ['^ls\\s+-(la|l|al)(\\s+\\S+)*$'] },
            { id: 'proprietaire-groupe', label: 'Changer le propriétaire et le groupe avec chown root:compta.', patterns: ['^(sudo\\s+)?chown\\s+(root:compta|root\\.compta)\\s+(\\S*/)?budget\\.csv$'] },
            { id: 'droits-corriges', label: 'Passer les droits à 640 avec chmod.', patterns: ['^(sudo\\s+)?chmod\\s+(0?640|u=rw,g=r,o=)\\s+(\\S*/)?budget\\.csv$'] },
            { id: 'julie-groupe', label: 'Vérifier que julie fait partie du groupe compta avec id.', patterns: ['^(sudo\\s+)?(id|groups)\\s+julie$'] },
          ],
          hints: [
            'Commencez par lister le dossier avec ls -la pour voir le propriétaire et les droits actuels.',
            'chown root:compta budget.csv change le propriétaire et le groupe. chmod 640 budget.csv retire tous les droits aux autres.',
            'Pour confirmer l’appartenance au groupe, utilisez id julie et cherchez compta dans la liste des groupes.',
          ],
          solution: [
            {
              title: 'Diagnostic et correction',
              lines: [
                { command: 'ls -la', comment: 'On observe root:root et -rw-r--r-- : le groupe compta n’a aucun droit.' },
                { command: 'chown root:compta budget.csv', comment: 'Le fichier appartient maintenant au groupe compta.' },
                { command: 'chmod 640 budget.csv', comment: '6 = rw pour le propriétaire, 4 = r pour le groupe, 0 = rien pour les autres.' },
                { command: 'id julie', comment: 'On vérifie que julie est bien membre du groupe compta.' },
              ],
            },
          ],
        },
        {
          id: 'sys-1-1-2',
          number: 'Mission 1.1.2',
          ticket: 'Ticket #102',
          title: "Le service web de paie ne répond plus",
          company: 'Cabinet Lorne',
          service: 'Production / Paie',
          priority: 'Critique',
          duration: '10 min',
          simulator: 'shell',
          prompt: 'admin@srv-web01:~$',
          cwd: '/home/admin',
          context:
            "Le portail de paie affiche une erreur 502 depuis 08 h 10. Le service nginx est arrêté après une mise à jour. Le service backup.service a aussi échoué cette nuit. Identifier le processus, vérifier l'état, redémarrer nginx et lire le journal pour comprendre la cause.",
          quickCommands: [
            'ps aux',
            'systemctl status nginx',
            'systemctl restart nginx',
            'journalctl -u nginx -n 20',
            'grep -i "emerg" /var/log/nginx/error.log',
            'find /var/log/nginx -name "*.log"',
          ],
          banner: [
            { text: 'Connexion SSH réussie sur srv-web01', tone: 'muted' },
            { text: 'Monitoring : portail-paie.netelier.local — HTTP 502 depuis 08:10', tone: 'warn' },
          ],
          responses: [
            {
              match: '^(ps\\s+aux|ps\\s+-ef)$',
              output: [
                'USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND',
                'root         1  0.0  0.1 168512 12800 ?        Ss   déc.23   0:04 /sbin/init',
                'root       612  0.0  0.2  28412  9216 ?        Ss   déc.23   0:01 /usr/sbin/sshd',
                'postgres   845  0.2  2.1 312400 74880 ?        S    déc.23   1:22 postgres: writer',
                'root      1204  0.0  0.0  10232  2048 ?        Ss   déc.23   0:00 /usr/sbin/cron -f',
                'admin     2841  0.1  0.5  19480  6144 pts/0    Ss   08:12   0:00 -bash',
                'root      3010  0.0  0.1  13412  4864 ?        Ss   08:14   0:00 /usr/sbin/nginx -g daemon off',
              ],
            },
            {
              match: '^systemctl\\s+status\\s+nginx(\\.service)?$',
              whenCheckDone: 'nginx-redemarre',
              outputWhenDone: [
                '● nginx.service - A high performance web server and a reverse proxy server',
                '     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)',
                '     Active: active (running) since jeu. 2026-12-24 08:18:05 UTC; 12s ago',
                '   Main PID: 3010 (nginx)',
                '     CGroup: /system.slice/nginx.service',
                '             ├─3010 "nginx: master process"',
                '             └─3011 "nginx: worker process"',
              ],
              output: [
                '× nginx.service - A high performance web server and a reverse proxy server',
                '     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)',
                '     Active: failed (Result: exit-code) since jeu. 2026-12-24 08:10:02 UTC; 4min ago',
                '   Main PID: 2980 (code=exited, status=1/FAILURE)',
                '     CGroup: /system.slice/nginx.service',
              ],
            },
            {
              match: '^systemctl\\s+restart\\s+nginx(\\.service)?$',
              output: ['Job for nginx.service completed successfully.'],
            },
            {
              match: '^journalctl\\s+(-u\\s+nginx(\\.service)?)(\\s+-n\\s+\\d+)?$',
              output: [
                'déc. 24 08:09:58 srv-web01 systemd[1]: Starting nginx.service...',
                'déc. 24 08:10:00 srv-web01 nginx[2978]: nginx: [emerg] unknown directive "proxy_passs" in /etc/nginx/conf.d/paie.conf:14',
                'déc. 24 08:10:02 srv-web01 systemd[1]: nginx.service: Main process exited, code=exited, status=1/FAILURE',
                'déc. 24 08:10:02 srv-web01 systemd[1]: nginx.service: Failed with result \'exit-code\'.',
                'déc. 24 08:10:02 srv-web01 systemd[1]: Failed to start nginx.service.',
              ],
            },
            {
              match: '^journalctl\\s+(-u\\s+backup(\\.service)?)(\\s+-n\\s+\\d+)?$',
              output: [
                'déc. 24 02:00:01 srv-web01 backup[2214]: Début de la sauvegarde /srv/partage',
                'déc. 24 02:00:03 srv-web01 backup[2214]: tar: /srv/partage/compta: fichier modifié pendant la lecture',
                'déc. 24 02:00:04 srv-web01 backup[2214]: Échec de la sauvegarde : code retour 2',
              ],
            },
            {
              match: '^grep\\s+-i\\s+["\']?emerg["\']?\\s+/var/log/nginx/error\\.log$',
              output: ['2026/12/24 08:10:00 [emerg] 2978#2978: unknown directive "proxy_passs" in /etc/nginx/conf.d/paie.conf:14'],
            },
            {
              match: '^find\\s+/var/log/nginx\\s+-name\\s+["\']?\\*\\.log["\']?$',
              output: ['/var/log/nginx/access.log', '/var/log/nginx/error.log'],
            },
          ],
          checks: [
            { id: 'processus', label: 'Lister les processus avec ps aux.', patterns: ['^ps\\s+(aux|-ef)$'] },
            { id: 'statut-nginx', label: 'Vérifier l’état de nginx avec systemctl status nginx.', patterns: ['^systemctl\\s+status\\s+nginx(\\.service)?$'] },
            { id: 'nginx-redemarre', label: 'Redémarrer nginx avec systemctl restart nginx.', patterns: ['^systemctl\\s+restart\\s+nginx(\\.service)?$'] },
            { id: 'journal-nginx', label: 'Lire le journal de nginx avec journalctl -u nginx.', patterns: ['^journalctl\\s+-u\\s+nginx(\\.service)?(\\s+-n\\s+\\d+)?$'] },
            { id: 'grep-erreur', label: 'Retrouver l’erreur avec grep dans error.log.', patterns: ['^grep\\s+-i\\s+["\']?emerg["\']?\\s+/var/log/nginx/error\\.log$'] },
            { id: 'find-logs', label: 'Retrouver les journaux avec find.', patterns: ['^find\\s+/var/log/nginx\\s+-name\\s+["\']?\\*\\.log["\']?$'] },
          ],
          hints: [
            'ps aux montre les processus en cours. systemctl status nginx donne l’état du service.',
            'Pour relancer le service : systemctl restart nginx. Pour lire ses logs : journalctl -u nginx -n 20.',
                            'La ligne [emerg] unknown directive indique une faute de frappe dans /etc/nginx/conf.d/paie.conf. Elle a été corrigée avant votre intervention.',
                'Pour retrouver l’erreur : grep -i "emerg" /var/log/nginx/error.log. Pour lister les journaux : find /var/log/nginx -name "*.log".',
              ],
          solution: [
            {
              title: 'Remise en service',
              lines: [
                { command: 'ps aux', comment: 'On vérifie que le processus nginx n’est pas en cours d’exécution.' },
                { command: 'systemctl status nginx', comment: 'Le service est en état failed : il faut le redémarrer.' },
                { command: 'systemctl restart nginx', comment: 'systemd relance nginx et applique la configuration corrigée.' },
                { command: 'journalctl -u nginx -n 20', comment: 'Le journal confirme la directive inconnue avant la correction.' },
                { command: 'grep -i "emerg" /var/log/nginx/error.log', comment: 'grep isole la ligne d’erreur : directive « proxy_passs » inconnue.' },
                { command: 'find /var/log/nginx -name "*.log"', comment: 'find liste les fichiers de journal disponibles pour le diagnostic.' },
              ],
            },
          ],
        },
        {
          id: 'sys-1-1-3',
          number: 'Mission 1.1.3',
          ticket: 'Ticket #103',
          title: 'Préparer le compte d’un stagiaire et vérifier le disque',
          company: 'Cabinet Lorne',
          service: 'DSI',
          priority: 'Moyenne',
          duration: '12 min',
          simulator: 'shell',
          prompt: 'admin@srv-compta:~$',
          cwd: '/home/admin',
          context:
            "Un stagiaire arrive lundi dans le service Comptabilité. Il faut créer son compte Linux avec un dossier personnel, l'ajouter au groupe compta, définir un mot de passe temporaire. Le serveur a aussi déclenché une alerte disque : vérifiez l'occupation et la taille des journaux.",
          quickCommands: [
            'useradd -m -s /bin/bash stagiaire',
            'usermod -aG compta stagiaire',
            'passwd stagiaire',
            'id stagiaire',
            'df -h',
            'du -sh /var/log',
          ],
          banner: [
            { text: 'Alerte monitoring : /var atteint 81 % de son espace', tone: 'warn' },
          ],
          responses: [
            { match: '^useradd\\s+(-m\\s+)?(-s\\s+/bin/bash\\s+)?stagiaire$', output: [] },
            { match: '^usermod\\s+-aG\\s+compta\\s+stagiaire$', output: [] },
            {
              match: '^passwd\\s+stagiaire$',
              output: [
                'Nouveau mot de passe :',
                'Retyper le nouveau mot de passe :',
                'passwd : tous les jetons d’authentification ont été mis à jour avec succès',
              ],
              tone: 'ok',
            },
            {
              match: '^id\\s+stagiaire$',
              whenCheckDone: 'groupe-compta',
              outputWhenDone: ['uid=1051(stagiaire) gid=1051(stagiaire) groupes=1051(stagiaire),2001(compta)'],
              output: ['id: « stagiaire » : aucun utilisateur de ce nom'],
            },
            {
              match: '^df\\s+-h$',
              output: [
                'Sys. de fichiers Taille Utilisé Dispo Uti% Monté sur',
                '/dev/sda1            40G     12G   26G  32% /',
                '/dev/sdb1            80G     64G   12G  84% /var',
                'tmpfs               1,6G    1,2M  1,6G   1% /run',
              ],
            },
            {
              match: '^du\\s+-sh\\s+/var/log/?$',
              output: ['1,8G\t/var/log'],
            },
            {
              match: '^du\\s+-sh\\s+/var/log/(\\S+)$',
              output: ['640M\t/var/log/journal'],
            },
          ],
          checks: [
            { id: 'compte-cree', label: 'Créer le compte stagiaire avec useradd -m -s /bin/bash.', patterns: ['^(sudo\\s+)?useradd\\s+(-m\\s+)?(-s\\s+/bin/bash\\s+)?stagiaire$', '^(sudo\\s+)?useradd\\s+-s\\s+/bin/bash\\s+-m\\s+stagiaire$'] },
            { id: 'groupe-compta', label: 'Ajouter stagiaire au groupe compta avec usermod -aG.', patterns: ['^(sudo\\s+)?usermod\\s+(-aG|-a\\s+-G)\\s+compta\\s+stagiaire$', '^(sudo\\s+)?gpasswd\\s+-a\\s+stagiaire\\s+compta$'] },
            { id: 'mot-de-passe', label: 'Définir le mot de passe avec passwd stagiaire.', patterns: ['^(sudo\\s+)?passwd\\s+stagiaire$'] },
            { id: 'espace-disque', label: 'Contrôler l’espace disque avec df -h.', patterns: ['^(sudo\\s+)?df\\s+-h$'] },
            { id: 'taille-journal', label: 'Mesurer /var/log avec du -sh.', patterns: ['^(sudo\\s+)?du\\s+-sh\\s+/var/log/?$'] },
          ],
          hints: [
            'useradd -m crée le dossier personnel. -s /bin/bash choisit le shell.',
            'Avec usermod, le -a est essentiel : sans lui, l’utilisateur perd ses groupes secondaires. Utilisez usermod -aG compta stagiaire.',
            'passwd stagiaire demande le nouveau mot de passe. Ensuite : df -h pour les partitions et du -sh /var/log pour le dossier des journaux.',
          ],
          solution: [
            {
              title: 'Création du compte et contrôle disque',
              lines: [
                { command: 'useradd -m -s /bin/bash stagiaire', comment: 'Crée le compte avec un dossier /home/stagiaire et Bash.' },
                { command: 'usermod -aG compta stagiaire', comment: 'Ajoute le groupe compta sans écraser les groupes existants.' },
                { command: 'passwd stagiaire', comment: 'Définit un mot de passe temporaire que le stagiaire devra changer.' },
                { command: 'id stagiaire', comment: 'Vérifie le compte et l’appartenance à compta.' },
                { command: 'df -h', comment: 'La partition /var est utilisée à 84 %, c’est elle qui déclenche l’alerte.' },
                { command: 'du -sh /var/log', comment: 'Le dossier /var/log pèse 1,8 Go : les journaux sont le premier suspect.' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'sys-1-2',
      number: '1.2',
      title: 'Windows Server & Active Directory Lab',
      subtitle: 'Annuaire, OU, comptes, groupes et GPO',
      goal:
        "Construire une structure Active Directory propre et appliquer une politique de sécurité à une unité d'organisation.",
      level: 'Débutant',
      duration: '25 min',
      lesson: {
        title: 'Active Directory : organiser avant d’administrer',
        goal:
          "Comprendre la hiérarchie domaine → OU → objets et le rôle des groupes et des GPO dans la sécurité.",
        points: [
          {
            title: 'Domaine et OU',
            body:
              "Le domaine est la racine de l'annuaire (ex. netelier.local). Les unités d'organisation (OU) rangent les utilisateurs, groupes et ordinateurs par service ou par site. Une OU sert aussi à déléguer l'administration et à cibler les GPO.",
          },
          {
            title: 'Utilisateurs et groupes',
            body:
              "Un utilisateur represente une personne. Un groupe rassemble des comptes pour leur donner des droits communs. On ajoute les utilisateurs dans des groupes de sécurité plutôt que de donner les droits un par un.",
          },
          {
            title: 'GPO de sécurité',
            body:
              "Une stratégie de groupe (GPO) applique des règles aux objets d'une OU : longueur du mot de passe, verrouillage du compte, pare-feu, redirection de dossiers. Elle se lie à l'OU, pas au domaine entier, pour limiter la portée.",
          },
          {
            title: 'Bonnes pratiques',
            body:
              "Un compte par personne, aucun mot de passe partagé, groupes nommés clairement (GG_Service), et une OU par besoin réel. On vérifie toujours la portée d'une GPO avant de la lier.",
          },
        ],
        commands: [
          { command: 'dsa.msc', description: 'Ouvrir Active Directory Users and Computers.' },
          { command: 'gpmc.msc', description: 'Ouvrir la console Gestion des stratégies de groupe.' },
          { command: 'New-ADOrganizationalUnit', description: 'Créer une OU en PowerShell.' },
          { command: 'New-ADUser', description: 'Créer un compte utilisateur en PowerShell.' },
          { command: 'New-ADGroup', description: 'Créer un groupe de sécurité.' },
          { command: 'Add-ADGroupMember', description: 'Ajouter un compte à un groupe.' },
          { command: 'New-GPLink', description: 'Lier une GPO à une OU.' },
        ],
        tip:
          "Dans une GPO, le filtrage de sécurité par groupe permet de tester une politique sur quelques comptes avant de la généraliser.",
      },
      missions: [
        {
          id: 'sys-1-2-1',
          number: 'Mission 1.2.1',
          ticket: 'Ticket #120',
          title: 'Ouvrir le service Comptabilité dans Active Directory',
          company: 'Muller & Associés',
          service: 'DSI',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'ad',
          context:
            "Le service Comptabilité n'existe pas encore dans l'annuaire. Créez l'OU Comptabilite, le compte claire.martin, le groupe de sécurité GG_Compta avec claire.martin comme membre, puis liez la GPO GPO_Securite_Compta à l'OU avec la règle de mot de passe demandée.",
          hints: [
            'Commencez par créer l’OU Comptabilite depuis le formulaire « Nouvelle OU ».',
            'Créez claire.martin et GG_Compta en les plaçant dans l’OU Comptabilite. Ajoutez ensuite claire.martin au groupe.',
            'Dans « Lier une GPO », choisissez l’OU Comptabilite et la règle : longueur du mot de passe 12 caractères, verrouillage après 5 échecs.',
          ],
          solution: [
            {
              title: 'Ordre de création recommandé',
              lines: [
                { command: 'Nouvelle OU : Comptabilite', comment: 'L’OU isole les comptes et permet de cibler la GPO.' },
                { command: 'Nouvel utilisateur : claire.martin (dans Comptabilite)', comment: 'Un compte nominatif pour la collaboratrice.' },
                { command: 'Nouveau groupe : GG_Compta (dans Comptabilite)', comment: 'Le groupe portera les droits sur les ressources Comptabilité.' },
                { command: 'Ajouter un membre : claire.martin → GG_Compta', comment: 'L’utilisateur obtient les droits via son groupe.' },
                { command: 'Lier la GPO GPO_Securite_Compta à Comptabilite', comment: 'La politique s’applique uniquement aux objets de cette OU.' },
              ],
            },
          ],
          ad: {
            domain: 'muller.local',
            ous: [{ id: 'ou-compta', label: 'Créer l’OU Comptabilite.', name: 'Comptabilite' }],
            users: [
              { id: 'user-claire', label: 'Créer le compte claire.martin dans Comptabilite.', name: 'claire.martin', ou: 'Comptabilite' },
            ],
            groups: [
              {
                id: 'group-compta',
                label: 'Créer le groupe GG_Compta avec claire.martin comme membre.',
                name: 'GG_Compta',
                ou: 'Comptabilite',
                members: ['claire.martin'],
              },
            ],
            gpos: [
              {
                id: 'gpo-compta',
                label: 'Lier GPO_Securite_Compta à l’OU Comptabilite.',
                name: 'GPO_Securite_Compta',
                linkedTo: 'Comptabilite',
                setting: 'Mot de passe : 12 caractères, verrouillage après 5 échecs',
                settingOptions: [
                  'Mot de passe : 12 caractères, verrouillage après 5 échecs',
                  'Mot de passe : 4 caractères, aucun verrouillage',
                  'Autoriser le partage de session administrateur',
                ],
              },
            ],
          },
        },
        {
          id: 'sys-1-2-2',
          number: 'Mission 1.2.2',
          ticket: 'Ticket #121',
          title: 'Onboarding de deux stagiaires',
          company: 'Muller & Associés',
          service: 'DSI',
          priority: 'Moyenne',
          duration: '10 min',
          simulator: 'ad',
          context:
            "Deux stagiaires arrivent le même jour. Préparez une OU Stagiaires, créez les comptes stagiaire1 et stagiaire2 dans cette OU, un groupe GG_Stagiaires avec les deux comptes, puis liez une GPO de restriction à l'OU.",
          hints: [
            'Créez d’abord l’OU Stagiaires pour que les comptes et le groupe y soient rangés.',
            'Un groupe peut contenir plusieurs membres : ajoutez stagiaire1 puis stagiaire2 à GG_Stagiaires.',
            'La GPO GPO_Restriction_Stagiaires se lie à Stagiaires. Choisissez la règle qui interdit les supports amovibles.',
          ],
          solution: [
            {
              title: 'Structure finale',
              lines: [
                { command: 'OU : Stagiaires', comment: 'Une OU dédiée pour limiter les droits et appliquer les GPO.' },
                { command: 'Utilisateurs : stagiaire1, stagiaire2 (dans Stagiaires)', comment: 'Comptes temporaires créés pour la durée du stage.' },
                { command: 'Groupe : GG_Stagiaires (dans Stagiaires)', comment: 'Regroupe les deux comptes pour les droits communs.' },
                { command: 'Membres : stagiaire1 et stagiaire2 → GG_Stagiaires', comment: 'Chaque stagiaire hérite des droits du groupe.' },
                { command: 'GPO : GPO_Restriction_Stagiaires → Stagiaires', comment: 'La restriction s’applique uniquement aux stagiaires.' },
              ],
            },
          ],
          ad: {
            domain: 'muller.local',
            ous: [{ id: 'ou-stagiaires', label: 'Créer l’OU Stagiaires.', name: 'Stagiaires' }],
            users: [
              { id: 'user-stagiaire1', label: 'Créer le compte stagiaire1 dans Stagiaires.', name: 'stagiaire1', ou: 'Stagiaires' },
              { id: 'user-stagiaire2', label: 'Créer le compte stagiaire2 dans Stagiaires.', name: 'stagiaire2', ou: 'Stagiaires' },
            ],
            groups: [
              {
                id: 'group-stagiaires',
                label: 'Créer GG_Stagiaires avec stagiaire1 et stagiaire2 comme membres.',
                name: 'GG_Stagiaires',
                ou: 'Stagiaires',
                members: ['stagiaire1', 'stagiaire2'],
              },
            ],
            gpos: [
              {
                id: 'gpo-stagiaires',
                label: 'Lier GPO_Restriction_Stagiaires à l’OU Stagiaires.',
                name: 'GPO_Restriction_Stagiaires',
                linkedTo: 'Stagiaires',
                setting: 'Interdire les supports amovibles et l’accès au Panneau de configuration',
                settingOptions: [
                  'Interdire les supports amovibles et l’accès au Panneau de configuration',
                  'Donner les droits administrateur local aux stagiaires',
                  'Désactiver le pare-feu Windows',
                ],
              },
            ],
          },
        },
      ],
    },
    {
      id: 'sys-1-3',
      number: '1.3',
      title: 'PowerShell & Automatisation',
      subtitle: 'Pipelines, admin Windows, Active Directory et scripts de production',
      goal:
        "Utiliser PowerShell pour interroger, modifier et automatiser un parc Windows sans cliquer dans les consoles.",
      level: 'Intermédiaire',
      duration: '50 min',
      lesson: {
        title: 'PowerShell : parler en objets',
        goal:
          "Comprendre les commandes (cmdlets), les pipelines et la gestion d'erreurs pour écrire des scripts fiables.",
        points: [
          {
            title: 'Cmdlets et help',
            body:
              "Une cmdlet suit le format Verbe-Nom : Get-Service, Test-Connection, New-ADUser. Get-Help explique les paramètres et donne des exemples. Get-Member révèle les propriétés d'un objet.",
          },
          {
            title: 'Pipelines',
            body:
              "Le tube | envoie les objets d'une commande vers la suivante. Where-Object filtre, Select-Object choisit les colonnes, Sort-Object trie, Format-Table affiche un tableau lisible.",
          },
          {
            title: 'Erreurs et robustesse',
            body:
              "try / catch intercepte les erreurs. -ErrorAction Stop transforme une erreur non bloquante en exception. En production, on journalise le résultat et on vérifie le code de retour.",
          },
          {
            title: 'Scripts de production',
            body:
              "Get-Date sert à horodater les sauvegardes et les rapports. Import-Csv lit un fichier de référence. Export-Csv et ConvertTo-Html produisent des rapports. Get-WinEvent interroge les journaux Windows.",
          },
        ],
        commands: [
          { command: 'Get-Help Get-Service -Examples', description: 'Lire l’aide et des exemples d’une cmdlet.' },
          { command: 'Get-Service | Where-Object Status -eq "Stopped"', description: 'Filtrer les services arrêtés.' },
          { command: 'Get-Service | Select-Object Name, Status', description: 'N’afficher que les colonnes utiles.' },
          { command: 'try { ... } catch { Write-Error $_ }', description: 'Intercepter et signaler une erreur.' },
          { command: 'Test-Connection srv01 -Count 2', description: 'Tester la réponse ICMP d’un serveur.' },
          { command: 'Test-NetConnection srv01 -Port 443', description: 'Tester l’ouverture d’un port TCP.' },
          { command: 'Get-NetIPAddress -AddressFamily IPv4', description: 'Afficher les adresses IPv4.' },
          { command: 'Resolve-DnsName netelier.local', description: 'Résoudre un nom DNS.' },
          { command: 'Restart-Service Spooler', description: 'Redémarrer un service Windows.' },
          { command: 'Get-Volume', description: 'Afficher l’espace des volumes.' },
          { command: 'Get-ADUser -Filter * -Properties LastLogonDate', description: 'Lister les comptes AD et leur dernière connexion.' },
          { command: 'New-ADUser -Name "Paul Martin" -SamAccountName pmartin', description: 'Créer un compte AD.' },
          { command: 'Unlock-ADAccount -Identity pmartin', description: 'Déverrouiller un compte AD.' },
          { command: 'Add-ADGroupMember -Identity GG_Compta -Members pmartin', description: 'Ajouter un compte à un groupe.' },
          { command: 'Import-Csv .\\users.csv | ForEach-Object { ... }', description: 'Traiter un fichier CSV ligne par ligne.' },
          { command: 'Get-Date -Format "yyyyMMdd-HHmm"', description: 'Horodater un fichier de sauvegarde.' },
          { command: 'Get-ChildItem C:\\Logs -Recurse | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30)', description: 'Trouver les fichiers de plus de 30 jours.' },
          { command: 'Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4625}', description: 'Lire les échecs de connexion Windows.' },
        ],
        tip:
          "Testez toujours une commande avec -WhatIf ou sur un seul objet avant de l'appliquer à tout un parc. Un pipeline mal filtré peut modifier des centaines de comptes.",
      },
      missions: [
        {
          id: 'sys-1-3-1',
          number: 'Mission 1.3.1',
          ticket: 'Ticket #130',
          title: 'Lister les services arrêtés et comprendre la syntaxe',
          company: 'Merger Industrie',
          service: 'Exploitation',
          priority: 'Moyenne',
          duration: '10 min',
          simulator: 'powershell',
          prompt: 'PS C:\\Users\\admin\\Desktop>',
          context:
            "Avant de redémarrer des services, le responsable veut la liste des services arrêtés et un extrait d'aide pour Get-Service. Interrogez les services, filtrez ceux qui sont arrêtés, affichez uniquement Nom et État, puis testez un bloc try/catch sur un service inexistant.",
          quickCommands: [
            'Get-Help Get-Service -Examples',
            'Get-Service | Where-Object Status -eq "Stopped"',
            'Get-Service | Select-Object Name, Status',
            'try { Get-Service "ServiceInexistant" -ErrorAction Stop } catch { Write-Error $_ }',
          ],
          banner: [
            { text: 'Windows PowerShell 5.1 — Netelier Simulator', tone: 'info' },
            { text: 'Machine : SRV-APP01 — Session administrateur', tone: 'muted' },
          ],
          responses: [
            {
              match: '^Get-Help\\s+Get-Service(\\s+-Examples)?$',
              output: [
                'NAME',
                '    Get-Service',
                'SYNTAX',
                '    Get-Service [-Name] <String[]> [-ComputerName <String[]>] [-DependentServices] [-RequiredServices]',
                'EXAMPLES',
                '    Get-Service -Name "Spooler"',
                '    Get-Service | Where-Object Status -eq "Stopped"',
              ],
            },
            {
              match: '^Get-Service$',
              output: [
                'Status   Name               DisplayName',
                '------   ----               -----------',
                'Running  Appinfo            Application Information',
                'Stopped  BackupAgent        Netelier Backup Agent',
                'Running  DHCP               DHCP Client',
                'Stopped  Spooler            Print Spooler',
                'Running  WinRM              Windows Remote Management',
              ],
            },
            {
              match: '^Get-Service\\s*\\|\\s*Where-Object\\s+(\\$_\\.)?Status\\s+-eq\\s+["\']?Stopped["\']?$',
              output: [
                'Status   Name               DisplayName',
                '------   ----               -----------',
                'Stopped  BackupAgent        Netelier Backup Agent',
                'Stopped  Spooler            Print Spooler',
              ],
            },
            {
              match: '^Get-Service\\s*\\|\\s*Where-Object\\s*\\{\\s*\\$_\\.Status\\s+-eq\\s+["\']Stopped["\']\\s*\\}$',
              output: [
                'Status   Name               DisplayName',
                '------   ----               -----------',
                'Stopped  BackupAgent        Netelier Backup Agent',
                'Stopped  Spooler            Print Spooler',
              ],
            },
            {
              match: '^Get-Service\\s*\\|\\s*Select-Object\\s+(Name\\s*,\\s*Status|Status\\s*,\\s*Name)$',
              output: [
                'Name               Status',
                '----               ------',
                'Appinfo            Running',
                'BackupAgent        Stopped',
                'DHCP               Running',
                'Spooler            Stopped',
                'WinRM              Running',
              ],
            },
            {
              match: '^try\\s*\\{.+\\}\\s*catch\\s*\\{.+\\}$',
              output: [
                'Get-Service : Le service « ServiceInexistant » est introuvable.',
                'Au caractère Ligne:1 : 7',
                '+ try { Get-Service "ServiceInexistant" -ErrorAction Stop } catch { Write-Error $_ }',
                '+       ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
                '    + CategoryInfo          : ObjectNotFound: (ServiceInexistant:String) [Get-Service], ServiceCommandException',
                '    + FullyQualifiedErrorId : NoServiceFoundForGivenName',
                'L’erreur a été interceptée par catch : le script continue.',
              ],
              tone: 'warn',
            },
          ],
          checks: [
            { id: 'aide', label: 'Afficher l’aide de Get-Service avec Get-Help.', patterns: ['^Get-Help\\s+Get-Service(\\s+-Examples)?$'] },
            { id: 'services-arretes', label: 'Filtrer les services arrêtés avec Where-Object.', patterns: ['^Get-Service\\s*\\|\\s*Where-Object\\s+(\\$_\\.)?Status\\s+-eq\\s+["\']?Stopped["\']?$', '^Get-Service\\s*\\|\\s*Where-Object\\s*\\{\\s*\\$_\\.Status\\s+-eq\\s+["\']Stopped["\']\\s*\\}$'] },
            { id: 'colonnes', label: 'Sélectionner Name et Status avec Select-Object.', patterns: ['^Get-Service\\s*\\|\\s*Select-Object\\s+(Name\\s*,\\s*Status|Status\\s*,\\s*Name)$'] },
            { id: 'try-catch', label: 'Intercepter une erreur avec try / catch.', patterns: ['^try\\s*\\{.+\\}\\s*catch\\s*\\{.+\\}$'] },
          ],
          hints: [
            'Get-Help Get-Service -Examples affiche des exemples prêts à adapter.',
            'Le tube | envoie les objets de Get-Service vers Where-Object. Comparez Status à "Stopped".',
            'Select-Object Name, Status garde deux colonnes. Pour try/catch, ajoutez -ErrorAction Stop dans le try pour forcer l’exception.',
          ],
          solution: [
            {
              title: 'Pipeline PowerShell',
              lines: [
                { command: 'Get-Help Get-Service -Examples', comment: 'On consulte l’aide avant d’utiliser les paramètres.' },
                { command: 'Get-Service | Where-Object Status -eq "Stopped"', comment: 'Where-Object ne laisse passer que les services arrêtés.' },
                { command: 'Get-Service | Select-Object Name, Status', comment: 'Select-Object projette seulement les propriétés utiles.' },
                { command: 'try { Get-Service "ServiceInexistant" -ErrorAction Stop } catch { Write-Error $_ }', comment: 'try/catch capture l’erreur et évite d’interrompre le script.' },
              ],
            },
          ],
        },
        {
          id: 'sys-1-3-2',
          number: 'Mission 1.3.2',
          ticket: 'Ticket #131',
          title: 'Diagnostiquer un serveur qui ne répond pas',
          company: 'Merger Industrie',
          service: 'Réseau & Systèmes',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'powershell',
          prompt: 'PS C:\\Users\\admin>',
          context:
            "Le serveur applicatif SRV-APP02 ne répond plus sur le port 443. Le service Spooler est arrêté et le volume C: manque d'espace. Enchaînez les tests réseau, l'adresse IP, la résolution DNS, le redémarrage du service et le contrôle des volumes.",
          quickCommands: [
            'Test-Connection SRV-APP02 -Count 2',
            'Test-NetConnection SRV-APP02 -Port 443',
            'Get-NetIPAddress -AddressFamily IPv4',
            'Resolve-DnsName SRV-APP02.netelier.local',
            'Restart-Service Spooler',
            'Get-Volume',
          ],
          banner: [{ text: 'Machine : SRV-ADMIN01 — Session administrateur', tone: 'muted' }],
          responses: [
            {
              match: '^Test-Connection\\s+(-ComputerName\\s+)?SRV-APP02(\\.netelier\\.local)?(\\s+-Count\\s+\\d+)?$',
              output: [
                'Source        Destination     Replies   Time(ms)',
                '------        -----------     -------   --------',
                'SRV-ADMIN01   SRV-APP02       2         1',
                'Test-Connection : 2 réponses sur 2, latence moyenne 1 ms.',
              ],
            },
            {
              match: '^Test-NetConnection\\s+(-ComputerName\\s+)?SRV-APP02(\\.netelier\\.local)?\\s+-Port\\s+443$',
              output: [
                'ComputerName     : SRV-APP02',
                'RemoteAddress    : 10.10.20.15',
                'RemotePort       : 443',
                'InterfaceAlias   : Ethernet0',
                'SourceAddress    : 10.10.20.5',
                'TcpTestSucceeded : True',
              ],
            },
            {
              match: '^Get-NetIPAddress(\\s+-AddressFamily\\s+IPv4)?$',
              output: [
                'IPAddress         : 10.10.20.5',
                'InterfaceAlias    : Ethernet0',
                'PrefixLength      : 24',
                'AddressFamily     : IPv4',
                'IPAddress         : 127.0.0.1',
                'InterfaceAlias    : Loopback Pseudo-Interface 1',
                'PrefixLength      : 8',
              ],
            },
            {
              match: '^Resolve-DnsName\\s+SRV-APP02(\\.netelier\\.local)?$',
              output: [
                'Name                     Type   TTL   Section    IPAddress',
                '----                     ----   ---   -------    ---------',
                'SRV-APP02.netelier.local A      300   Answer     10.10.20.15',
              ],
            },
            {
              match: '^Restart-Service\\s+(-Name\\s+)?Spooler$',
              output: ['Spooler : redémarré avec succès. Status = Running.'],
              tone: 'ok',
            },
            {
              match: '^Get-Volume$',
              output: [
                'DriveLetter FriendlyName FileSystemType HealthStatus SizeRemaining Size',
                '----------- ------------ -------------- ------------ ------------- ----',
                'C           System       NTFS           Healthy           14,2 GB 120 GB',
                'D           Data         NTFS           Warning            2,1 GB  80 GB',
              ],
            },
          ],
          checks: [
            { id: 'ping', label: 'Tester la réponse avec Test-Connection.', patterns: ['^Test-Connection\\s+(-ComputerName\\s+)?SRV-APP02(\\.netelier\\.local)?(\\s+-Count\\s+\\d+)?$'] },
            { id: 'port', label: 'Tester le port 443 avec Test-NetConnection -Port.', patterns: ['^Test-NetConnection\\s+(-ComputerName\\s+)?SRV-APP02(\\.netelier\\.local)?\\s+-Port\\s+443$'] },
            { id: 'ip', label: 'Afficher les adresses IPv4 avec Get-NetIPAddress.', patterns: ['^Get-NetIPAddress(\\s+-AddressFamily\\s+IPv4)?$'] },
            { id: 'dns', label: 'Résoudre le nom avec Resolve-DnsName.', patterns: ['^Resolve-DnsName\\s+SRV-APP02(\\.netelier\\.local)?$'] },
            { id: 'restart', label: 'Redémarrer Spooler avec Restart-Service.', patterns: ['^Restart-Service\\s+(-Name\\s+)?Spooler$'] },
            { id: 'volumes', label: 'Contrôler les volumes avec Get-Volume.', patterns: ['^Get-Volume$'] },
          ],
          hints: [
            'Test-Connection vérifie ICMP. Test-NetConnection -Port 443 vérifie le service applicatif, pas seulement la machine.',
            'Get-NetIPAddress -AddressFamily IPv4 affiche l’adressage. Resolve-DnsName confirme que le nom pointe vers 10.10.20.15.',
            'Restart-Service Spooler relance le service. Get-Volume montre que D: est presque plein (2,1 Go restants).',
          ],
          solution: [
            {
              title: 'Check-list de diagnostic',
              lines: [
                { command: 'Test-Connection SRV-APP02 -Count 2', comment: 'La machine répond : le problème n’est pas une coupure réseau.' },
                { command: 'Test-NetConnection SRV-APP02 -Port 443', comment: 'Le port TCP 443 est ouvert : le service applicatif écoute.' },
                { command: 'Get-NetIPAddress -AddressFamily IPv4', comment: 'Le client est bien en 10.10.20.5/24.' },
                { command: 'Resolve-DnsName SRV-APP02.netelier.local', comment: 'Le DNS renvoie 10.10.20.15, cohérent avec le test TCP.' },
                { command: 'Restart-Service Spooler', comment: 'Relance le service d’impression arrêté.' },
                { command: 'Get-Volume', comment: 'D: est en état Warning : il faudra libérer de l’espace.' },
              ],
            },
          ],
        },
        {
          id: 'sys-1-3-3',
          number: 'Mission 1.3.3',
          ticket: 'Ticket #132',
          title: 'Déverrouiller un compte et ajouter un membre AD',
          company: 'Merger Industrie',
          service: 'Support utilisateurs',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'powershell',
          prompt: 'PS C:\\Users\\admin>',
          context:
            "Paul Martin est bloqué : son compte AD est verrouillé après plusieurs erreurs de mot de passe et il n'est pas dans le groupe GG_Compta. Retrouvez son compte, déverrouillez-le, créez le compte de Léa Dubois et ajoutez-la au groupe. Importez aussi le fichier users.csv pour un audit rapide.",
          quickCommands: [
            'Get-ADUser -Identity pmartin -Properties LockedOut, LastLogonDate',
            'Unlock-ADAccount -Identity pmartin',
            'New-ADUser -Name "Lea Dubois" -SamAccountName ldubois -UserPrincipalName ldubois@merger.local -AccountPassword (Read-Host -AsSecureString "Mot de passe") -Enabled $true',
            'Add-ADGroupMember -Identity GG_Compta -Members pmartin,ldubois',
            'Import-Csv .\\users.csv | ForEach-Object { Get-ADUser -Identity $_.SamAccountName }',
          ],
          banner: [
            { text: 'Module ActiveDirectory chargé — Domaine merger.local', tone: 'info' },
            { text: 'Fichier courant : C:\\Users\\admin\\users.csv', tone: 'muted' },
          ],
          responses: [
            {
              match: '^Get-ADUser\\s+-Identity\\s+pmartin(\\s+-Properties\\s+LockedOut,\\s*LastLogonDate)?$',
              output: [
                'DistinguishedName : CN=Paul Martin,OU=Comptabilite,DC=merger,DC=local',
                'Enabled           : True',
                'LockedOut         : True',
                'LastLogonDate     : 23/12/2026 17:42:10',
                'Name              : Paul Martin',
                'SamAccountName    : pmartin',
              ],
            },
            {
              match: '^Unlock-ADAccount\\s+-Identity\\s+pmartin$',
              output: ['Compte pmartin déverrouillé.'],
              tone: 'ok',
            },
            {
              match: '^New-ADUser\\s+-Name\\s+["\']Lea Dubois["\']\\s+-SamAccountName\\s+ldubois.*$',
              output: ['Compte ldubois créé dans OU=Comptabilite,DC=merger,DC=local.'],
              tone: 'ok',
            },
            {
              match: '^Add-ADGroupMember\\s+-Identity\\s+GG_Compta\\s+-Members\\s+(pmartin(\\s*,\\s*ldubois)?|ldubois(\\s*,\\s*pmartin)?)$',
              output: ['Membres ajoutés au groupe GG_Compta.'],
              tone: 'ok',
            },
            {
              match: '^Import-Csv\\s+(\\.\\\\|\\./)?users\\.csv(\\s*\\|\\s*ForEach-Object\\s*\\{.*\\})?$',
              output: [
                'SamAccountName : pmartin   Service : Comptabilite   Etat : Actif',
                'SamAccountName : ldubois   Service : Comptabilite   Etat : Actif',
                'SamAccountName : smoreau   Service : Direction     Etat : Actif',
                '4 comptes lus depuis users.csv.',
              ],
            },
          ],
          checks: [
            { id: 'audit-paul', label: 'Retrouver le compte pmartin avec Get-ADUser.', patterns: ['^Get-ADUser\\s+-Identity\\s+pmartin(\\s+-Properties\\s+LockedOut,\\s*LastLogonDate)?$'] },
            { id: 'deverrouiller', label: 'Déverrouiller pmartin avec Unlock-ADAccount.', patterns: ['^Unlock-ADAccount\\s+-Identity\\s+pmartin$'] },
            { id: 'creer-lea', label: 'Créer ldubois avec New-ADUser.', patterns: ['^New-ADUser\\s+-Name\\s+["\']Lea Dubois["\']\\s+-SamAccountName\\s+ldubois.*$'] },
            { id: 'ajouter-groupe', label: 'Ajouter pmartin et/ou ldubois à GG_Compta avec Add-ADGroupMember.', patterns: ['^Add-ADGroupMember\\s+-Identity\\s+GG_Compta\\s+-Members\\s+(pmartin(\\s*,\\s*ldubois)?|ldubois(\\s*,\\s*pmartin)?)$'] },
            { id: 'import-csv', label: 'Traiter users.csv avec Import-Csv | ForEach-Object.', patterns: ['^Import-Csv\\s+(\\.\\\\|\\./)?users\\.csv(\\s*\\|\\s*ForEach-Object\\s*\\{.*\\})?$'] },
          ],
          hints: [
            'Get-ADUser -Identity pmartin -Properties LockedOut montre l’état du compte.',
            'Unlock-ADAccount -Identity pmartin retire le verrou. Pour créer Léa : New-ADUser -Name "Lea Dubois" -SamAccountName ldubois ... -Enabled $true.',
            'Add-ADGroupMember -Identity GG_Compta -Members pmartin,ldubois ajoute les deux comptes. Import-Csv .\\users.csv | ForEach-Object { ... } lit chaque ligne.',
          ],
          solution: [
            {
              title: 'Administration AD en PowerShell',
              lines: [
                { command: 'Get-ADUser -Identity pmartin -Properties LockedOut, LastLogonDate', comment: 'On confirme que le compte est verrouillé.' },
                { command: 'Unlock-ADAccount -Identity pmartin', comment: 'Le compte est immédiatement déverrouillé.' },
                { command: 'New-ADUser -Name "Lea Dubois" -SamAccountName ldubois -UserPrincipalName ldubois@merger.local -AccountPassword (Read-Host -AsSecureString "Mot de passe") -Enabled $true', comment: 'Crée le compte avec un mot de passe saisi de façon sécurisée.' },
                { command: 'Add-ADGroupMember -Identity GG_Compta -Members pmartin,ldubois', comment: 'Ajoute les deux comptes au groupe de sécurité.' },
                { command: 'Import-Csv .\\users.csv | ForEach-Object { Get-ADUser -Identity $_.SamAccountName }', comment: '$_.SamAccountName lit la colonne du CSV pour chaque ligne.' },
              ],
            },
          ],
        },
        {
          id: 'sys-1-3-4',
          number: 'Mission 1.3.4',
          ticket: 'Ticket #133',
          title: 'Écrire le script de sauvegarde et de nettoyage',
          company: 'Merger Industrie',
          service: 'Exploitation',
          priority: 'Moyenne',
          duration: '12 min',
          simulator: 'powershell',
          prompt: 'PS C:\\Scripts>',
          context:
            "Le script de sauvegarde nocturne n'est pas fiable : il écrase la veille et ne supprime jamais les vieux journaux. Ajoutez un horodatage, nettoyez les fichiers de plus de 30 jours, générez un rapport CSV/HTML et auditez les journaux avec Get-WinEvent.",
          quickCommands: [
            '$stamp = Get-Date -Format "yyyyMMdd-HHmm"',
            'Copy-Item C:\\Data C:\\Backup\\Data-$stamp -Recurse -Force',
            'Get-ChildItem C:\\Logs -Recurse | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item -Force',
            'Get-Service | Select-Object Name, Status | Export-Csv C:\\Rapports\\services.csv -NoTypeInformation',
            'Get-Service | ConvertTo-Html | Set-Content C:\\Rapports\\services.html',
            'Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4625} -MaxEvents 5',
          ],
          banner: [{ text: 'Machine : SRV-BACKUP01 — Dossier C:\\Scripts', tone: 'muted' }],
          responses: [
            {
              match: '^\\$stamp\\s*=\\s*Get-Date\\s+-Format\\s+["\']yyyyMMdd-HHmm["\']$',
              output: ['$stamp = 20261224-0230'],
            },
            {
              match: '^Copy-Item\\s+C:\\\\Data\\s+C:\\\\Backup\\\\Data-\\$stamp\\s+-Recurse(\\s+-Force)?$',
              output: ['Sauvegarde créée : C:\\Backup\\Data-20261224-0230 (1,4 Go, 2841 fichiers).'],
              tone: 'ok',
            },
            {
              match: '^Get-ChildItem\\s+C:\\\\Logs\\s+-Recurse\\s*\\|\\s*Where-Object\\s+LastWriteTime\\s+-lt\\s+\\(Get-Date\\)\\.AddDays\\(-30\\)(\\s*\\|\\s*Remove-Item(\\s+-Force)?)?$',
              output: ['Anciens fichiers ciblés : 37 fichiers de plus de 30 jours.', 'Nettoyage simulé : 37 fichiers supprimés.'],
              tone: 'ok',
            },
            {
              match: '^Get-Service\\s*\\|\\s*Select-Object\\s+Name,Status\\s*\\|\\s*Export-Csv\\s+C:\\\\Rapports\\\\services\\.csv\\s+-NoTypeInformation$',
              output: ['Rapport CSV écrit : C:\\Rapports\\services.csv (5 lignes).'],
              tone: 'ok',
            },
            {
              match: '^Get-Service\\s*\\|\\s*ConvertTo-Html\\s*\\|\\s*Set-Content\\s+C:\\\\Rapports\\\\services\\.html$',
              output: ['Rapport HTML écrit : C:\\Rapports\\services.html.'],
              tone: 'ok',
            },
            {
              match: '^Get-WinEvent\\s+-FilterHashtable\\s+@\\{LogName=["\']Security["\'];\\s*Id=4625\\}(\\s+-MaxEvents\\s+\\d+)?$',
              output: [
                'TimeCreated          Id ProviderName  Message',
                '-----------          -- ------------  -------',
                '24/12/2026 02:14:07 4625 Microsoft-Windows-Security-Auditing Échec de connexion : compte inconnu (IP 10.10.20.99)',
                '24/12/2026 02:14:09 4625 Microsoft-Windows-Security-Auditing Échec de connexion : compte inconnu (IP 10.10.20.99)',
                '24/12/2026 02:15:01 4625 Microsoft-Windows-Security-Auditing Échec de connexion : compte inconnu (IP 10.10.20.99)',
              ],
            },
          ],
          checks: [
            { id: 'horodatage', label: 'Créer un horodatage avec Get-Date -Format.', patterns: ['^\\$stamp\\s*=\\s*Get-Date\\s+-Format\\s+["\']yyyyMMdd-HHmm["\']$'] },
            { id: 'sauvegarde', label: 'Copier les données vers un dossier horodaté avec Copy-Item.', patterns: ['^Copy-Item\\s+C:\\\\Data\\s+C:\\\\Backup\\\\Data-\\$stamp\\s+-Recurse(\\s+-Force)?$'] },
            { id: 'nettoyage', label: 'Nettoyer les fichiers de plus de 30 jours.', patterns: ['^Get-ChildItem\\s+C:\\\\Logs\\s+-Recurse\\s*\\|\\s*Where-Object\\s+LastWriteTime\\s+-lt\\s+\\(Get-Date\\)\\.AddDays\\(-30\\)(\\s*\\|\\s*Remove-Item(\\s+-Force)?)?$'] },
            { id: 'rapport-csv', label: 'Exporter un rapport CSV avec Export-Csv.', patterns: ['^Get-Service\\s*\\|\\s*Select-Object\\s+Name,Status\\s*\\|\\s*Export-Csv\\s+C:\\\\Rapports\\\\services\\.csv\\s+-NoTypeInformation$'] },
            { id: 'rapport-html', label: 'Générer un rapport HTML avec ConvertTo-Html.', patterns: ['^Get-Service\\s*\\|\\s*ConvertTo-Html\\s*\\|\\s*Set-Content\\s+C:\\\\Rapports\\\\services\\.html$'] },
            { id: 'audit-logs', label: 'Auditer les échecs de connexion avec Get-WinEvent.', patterns: ['^Get-WinEvent\\s+-FilterHashtable\\s+@\\{LogName=["\']Security["\'];\\s*Id=4625\\}(\\s+-MaxEvents\\s+\\d+)?$'] },
          ],
          hints: [
            'Get-Date -Format "yyyyMMdd-HHmm" produit un timestamp trié et lisible dans un nom de fichier.',
            'Get-ChildItem C:\\Logs -Recurse | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) cible les fichiers anciens. Ajoutez | Remove-Item -Force pour les supprimer.',
            'Export-Csv -NoTypeInformation écrit un CSV propre. ConvertTo-Html | Set-Content produit un rapport lisible. Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4625} lit les échecs de connexion.',
          ],
          solution: [
            {
              title: 'Script de production commenté',
              lines: [
                { command: '$stamp = Get-Date -Format "yyyyMMdd-HHmm"', comment: 'Un nom de sauvegarde unique par exécution : pas d’écrasement.' },
                { command: 'Copy-Item C:\\Data C:\\Backup\\Data-$stamp -Recurse -Force', comment: 'Copie le dossier complet dans un dossier daté.' },
                { command: 'Get-ChildItem C:\\Logs -Recurse | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item -Force', comment: 'Ne supprime que les fichiers modifiés il y a plus de 30 jours.' },
                { command: 'Get-Service | Select-Object Name, Status | Export-Csv C:\\Rapports\\services.csv -NoTypeInformation', comment: 'Rapport CSV exploitable dans Excel.' },
                { command: 'Get-Service | ConvertTo-Html | Set-Content C:\\Rapports\\services.html', comment: 'Version HTML lisible dans un navigateur.' },
                { command: 'Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4625} -MaxEvents 5', comment: 'Les événements 4625 révèlent les échecs de connexion, ici depuis 10.10.20.99.' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'sys-1-4',
      number: '1.4',
      title: 'Sauvegarde & Dépannage',
      subtitle: 'Troubleshooting guidé par les journaux',
      goal:
        "Lire un journal d'événements Windows ou syslog, identifier la cause racine et appliquer la correction adaptée.",
      level: 'Intermédiaire',
      duration: '25 min',
      lesson: {
        title: 'Lire un journal avant d’agir',
        goal:
          "Adopter une méthode stable : observer, corréler l'heure et l'erreur, formuler une hypothèse, corriger, vérifier.",
        points: [
          {
            title: 'Event Viewer (Windows)',
            body:
              "Les journaux Application, System et Security enregistrent source, identifiant d'événement, niveau et heure. Les filtres par ID (ex. 7031 arrêt brutal d'un service, 4625 échec de connexion) accélèrent l'enquête.",
          },
          {
            title: 'syslog (Linux)',
            body:
              "syslog et journald stockent les messages par service et priorité (err, warning, info). journalctl -p err -b affiche les erreurs du démarrage, journalctl -u service cible un service.",
          },
          {
            title: 'Sauvegardes fiables',
            body:
              "Une sauvegarde doit être datée, vérifiée et déposée sur un support distinct. Côté Windows : Windows Server Backup ou robocopy /MIR. Côté Linux : tar, rsync ou restic, avec contrôle de l'espace et du code retour.",
          },
          {
            title: 'Méthode de dépannage',
            body:
              "Un seul changement à la fois. On note l'heure exacte de l'incident, on cherche les erreurs juste avant, puis on corrige la cause (espace disque, droits, configuration) avant de relancer le service.",
          },
        ],
        commands: [
          { command: 'Get-WinEvent -LogName System -MaxEvents 50', description: 'Lire les 50 derniers événements système Windows.' },
          { command: 'Get-WinEvent -FilterHashtable @{LogName="Application"; Level=2}', description: 'Filtrer les erreurs applicatives.' },
          { command: 'journalctl -p err -b', description: 'Afficher les erreurs du dernier démarrage Linux.' },
          { command: 'journalctl -u backup.service --since "02:00"', description: 'Lire le journal d’un service depuis une heure donnée.' },
          { command: 'robocopy D:\\Data E:\\Backup\\Data /MIR /R:2 /W:5 /LOG+:backup.log', description: 'Miroir de sauvegarde Windows avec journal.' },
          { command: 'tar -czf /backup/data-$(date +%F).tar.gz /srv/data', description: 'Archive compressée horodatée.' },
          { command: 'rsync -avz --delete /srv/data backup@nas:/backup/', description: 'Synchronisation incrémentale vers un NAS.' },
          { command: 'systemctl restart backup.service', description: 'Relancer le service de sauvegarde après correction.' },
        ],
        tip:
          "Cherchez toujours la première erreur, pas la dernière. Les messages suivants sont souvent des conséquences en cascade.",
      },
      missions: [
        {
          id: 'sys-1-4-1',
          number: 'Mission 1.4.1',
          ticket: 'Ticket #140',
          title: 'La sauvegarde Windows échoue chaque nuit',
          company: 'Merger Industrie',
          service: 'Exploitation',
          priority: 'Critique',
          duration: '10 min',
          simulator: 'investigation',
          context:
            "La sauvegarde nocturne de SRV-FILES01 échoue depuis trois jours. Le lecteur D: est presque plein et le service de sauvegarde s'arrête brutalement. Lisez les journaux Event Viewer, identifiez l'erreur et choisissez la correction.",
          hints: [
            'Repérez l’identifiant 7031 : il indique qu’un service s’est arrêté de manière inattendue.',
            'Corrélez l’erreur avec les événements de stockage : le volume D: est saturé, la sauvegarde ne peut pas créer l’archive.',
            'La bonne action libère de l’espace puis relance le service. Évitez de désactiver la sauvegarde ou d’élargir les droits.',
          ],
          solution: [
            {
              title: 'Diagnostic commenté',
              lines: [
                { command: 'Événement 7031 (System)', comment: 'Le service NetelierBackup s’est arrêté brutalement : cause à chercher juste avant.' },
                { command: 'Événement 201 (System)', comment: 'Le volume D: n’a plus que 0,4 % d’espace libre : l’écriture de l’archive échoue.' },
                { command: 'Cause racine : saturation du volume de sauvegarde', comment: 'Le service plante quand il tente de créer le fichier .vhdx.' },
                { command: 'Correction : archiver/purger les anciennes sauvegardes puis redémarrer NetelierBackup', comment: 'On libère de l’espace et on vérifie que le service repart.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'Event Viewer — System & Application',
            source: 'SRV-FILES01 · 24/12/2026 · 02:00–02:06',
            logLines: [
              { text: '02:00:01  System   Information   Service Control Manager   7036  Le service NetelierBackup est passé à l’état Running.', tone: 'muted' },
              { text: '02:00:02  Application Information   NetelierBackup   1000  Début de la sauvegarde complète de D:\\Data vers D:\\Backup.', tone: 'info' },
              { text: '02:02:17  System   Warning       disk          153  Le volume D: n’a plus que 0,4 % d’espace libre (312 Mo).', tone: 'warn' },
              { text: '02:02:19  Application Error        NetelierBackup   2001  Échec de création de l’archive : espace insuffisant (0x80070070).', tone: 'error' },
              { text: '02:02:20  System   Error         Service Control Manager   7031  Le service NetelierBackup s’est arrêté de façon inattendue. 1er échec.', tone: 'error' },
              { text: '02:03:00  System   Information   Service Control Manager   7036  Le service NetelierBackup est passé à l’état Stopped.', tone: 'muted' },
            ],
            questions: [
              {
                id: 'log-erreur',
                label: 'Quel identifiant d’événement montre l’arrêt brutal du service ?',
                kind: 'text',
                accepted: ['7031'],
                placeholder: 'Ex. 7031',
                explanation: 'L’événement 7031 du Service Control Manager signale un arrêt inattendu du service.',
              },
              {
                id: 'log-cause',
                label: 'Quelle est la cause racine de l’échec ?',
                kind: 'choice',
                options: [
                  'Le volume D: est saturé (0,4 % libre)',
                  'Le mot de passe du service a expiré',
                  'Le pare-feu bloque le port 445',
                  'La sauvegarde est désactivée par GPO',
                ],
                accepted: ['Le volume D: est saturé (0,4 % libre)'],
                explanation: 'L’événement disk 153 et l’erreur 0x80070070 confirment un manque d’espace sur D:.',
              },
              {
                id: 'log-correction',
                label: 'Quelle action corrige durablement l’incident ?',
                kind: 'choice',
                options: [
                  'Purger les anciennes archives, libérer de l’espace puis redémarrer NetelierBackup',
                  'Désactiver le service de sauvegarde jusqu’à lundi',
                  'Donner les droits administrateur à tous les utilisateurs',
                  'Supprimer les journaux Windows pour libérer 300 Mo',
                ],
                accepted: ['Purger les anciennes archives, libérer de l’espace puis redémarrer NetelierBackup'],
                explanation: 'On traite la cause (espace disque) puis on relance le service et on vérifie la prochaine sauvegarde.',
              },
            ],
          },
        },
        {
          id: 'sys-1-4-2',
          number: 'Mission 1.4.2',
          ticket: 'Ticket #141',
          title: 'La sauvegarde Linux s’arrête sur une erreur de permissions',
          company: 'Cabinet Lorne',
          service: 'Production',
          priority: 'Haute',
          duration: '10 min',
          simulator: 'investigation',
          context:
            "Le script /usr/local/bin/backup.sh échoue depuis la rotation des logs. Le service backup.service redémarre en boucle. Lisez le syslog, trouvez l'erreur exacte et choisissez la correction.",
          hints: [
            'Cherchez la première ligne de niveau err : tar signale un fichier qu’il ne peut pas lire.',
            'Le fichier /srv/data/paie.db appartient à root avec les droits 600. Le service tourne avec l’utilisateur backup.',
            'Il faut donner au groupe backup l’accès en lecture au fichier, puis relancer backup.service.',
          ],
          solution: [
            {
              title: 'Analyse du syslog',
              lines: [
                { command: 'journalctl -u backup.service', comment: 'La première erreur est : tar: /srv/data/paie.db: Permission denied.' },
                { command: 'ls -la /srv/data/paie.db', comment: 'Le fichier est en root:root 600 : le compte backup ne peut pas le lire.' },
                { command: 'chown root:backup /srv/data/paie.db && chmod 640 /srv/data/paie.db', comment: 'Le groupe backup obtient la lecture sans ouvrir le fichier à tous.' },
                { command: 'systemctl restart backup.service', comment: 'On relance le service et on vérifie son statut.' },
              ],
            },
          ],
          investigation: {
            logTitle: 'Syslog — srv-files01',
            source: '/var/log/syslog · 24/12/2026 · 02:00',
            logLines: [
              { text: '02:00:01 systemd[1]: Starting Daily backup to NAS...', tone: 'muted' },
              { text: '02:00:02 backup.sh[884]: tar: /srv/data/paie.db: Cannot open: Permission denied', tone: 'error' },
              { text: '02:00:02 backup.sh[884]: tar: Exiting with failure status due to previous errors', tone: 'error' },
              { text: '02:00:03 systemd[1]: backup.service: Main process exited, code=exited, status=2/INVALIDARGUMENT', tone: 'error' },
              { text: '02:00:03 systemd[1]: backup.service: Failed with result \'exit-code\'.', tone: 'warn' },
              { text: '02:05:01 systemd[1]: backup.service: Scheduled restart job, restart counter is at 3.', tone: 'warn' },
            ],
            questions: [
              {
                id: 'log-fichier',
                label: 'Quel fichier provoque l’erreur Permission denied ?',
                kind: 'text',
                accepted: ['/srv/data/paie.db', 'paie.db'],
                placeholder: 'Chemin complet du fichier',
                explanation: 'tar ne peut pas ouvrir /srv/data/paie.db : c’est la première erreur du journal.',
              },
              {
                id: 'log-cause',
                label: 'Pourquoi le service ne peut-il pas lire ce fichier ?',
                kind: 'choice',
                options: [
                  'Le fichier est en root:root avec les droits 600',
                  'Le fichier n’existe plus',
                  'Le NAS est hors ligne',
                  'Le service tourne avec trop de droits',
                ],
                accepted: ['Le fichier est en root:root avec les droits 600'],
                explanation: 'Le service tourne sous backup ; avec 600 et root:root, aucun autre compte ne peut lire le fichier.',
              },
              {
                id: 'log-correction',
                label: 'Quelle correction rétablit la sauvegarde sans affaiblir la sécurité ?',
                kind: 'choice',
                options: [
                  'chown root:backup /srv/data/paie.db puis chmod 640 et redémarrer backup.service',
                  'chmod 777 /srv/data/paie.db',
                  'Supprimer paie.db du script de sauvegarde',
                  'Lancer tar en root dans cron sans contrôle',
                ],
                accepted: ['chown root:backup /srv/data/paie.db puis chmod 640 et redémarrer backup.service'],
                explanation: 'On donne uniquement la lecture au groupe backup, puis on relance le service.',
              },
            ],
          },
        },
      ],
    },
  ],
};
