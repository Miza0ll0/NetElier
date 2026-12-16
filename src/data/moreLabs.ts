import type { Lab, NetworkState } from '../types';
import { findAccessList, macFor, pingWorks, testPing } from '../lib/network';
import {
  address,
  buildNetwork,
  getIface,
  hasNamedVlan,
  host,
  isAccessInVlan,
  isTrunk,
  makeRouter,
  makeSwitch,
  objective,
  trunkAllowsExactly,
  trunkCarriesVlan,
} from './builders';

function aclApplied(state: NetworkState, deviceId: string, name: string): boolean {
  const device = state.devices[deviceId];
  const needle = name.toLowerCase();
  return Boolean(
    device?.interfaces.some(
      (iface) => iface.aclIn?.toLowerCase() === needle || iface.aclOut?.toLowerCase() === needle,
    ),
  );
}

/* -------------------------------------------------------------------------- */
/*  Lab 6 — Mise en service d'un commutateur                                  */
/* -------------------------------------------------------------------------- */

const labCommissioning: Lab = {
  id: 'mise-en-service',
  number: 6,
  title: "Mise en service d'un commutateur",
  tagline: 'Sortez un commutateur neuf de son carton, proprement.',
  description:
    "Configurez l'identité, la sécurité de base, deux VLAN et la passerelle de gestion, puis enregistrez la configuration.",
  difficulty: 'Débutant',
  duration: '15 min',
  topics: ['Configuration de base', 'VLAN', 'Sécurité', 'Sauvegarde'],
  brief:
    "Un commutateur neuf arrive dans une agence. Son nom d'usine est SW1 et rien n'est configuré. Devenez SW-ACCUEIL, protégez l'accès privilégié, créez les VLAN 10 (ACCUEIL) et 20 (VIP), placez les deux postes dans leur VLAN, déclarez la passerelle de gestion 192.168.10.254, puis enregistrez la configuration pour qu'elle survive à un redémarrage.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 330, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'dynamic', accessVlan: 1, description: 'Poste accueil' },
        { name: 'Fa0/2', mode: 'dynamic', accessVlan: 1, description: 'Poste VIP' },
      ]),
      host('PC-ACCUEIL', 'PC-ACCUEIL', 88, 150, '192.168.10.11', '192.168.10.254'),
      host('PC-VIP', 'PC-VIP', 640, 150, '192.168.20.11', '192.168.20.254'),
    ],
    [
      ['PC-ACCUEIL', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-VIP', 'Fa0', 'SW1', 'Fa0/2'],
    ],
  ),
  objectives: [
    objective('hostname', 'Le commutateur porte le nom SW-ACCUEIL.', (state) => state.devices.SW1?.hostname === 'SW-ACCUEIL'),
    objective('secret', 'Un secret enable Netelier2026 protège le mode privilégié.', (state) => state.devices.SW1?.enableSecret === 'Netelier2026'),
    objective('banner', 'Un banner MOTD est défini.', (state) => Boolean(state.devices.SW1?.banner?.trim())),
    objective('vlan-10', 'Le VLAN 10 existe et se nomme ACCUEIL.', (state) => hasNamedVlan(state, 'SW1', 10, 'ACCUEIL')),
    objective('vlan-20', 'Le VLAN 20 existe et se nomme VIP.', (state) => hasNamedVlan(state, 'SW1', 20, 'VIP')),
    objective('port-10', 'Fa0/1 est en mode access dans le VLAN 10.', (state) => isAccessInVlan(state, 'SW1', 'Fa0/1', 10)),
    objective('port-20', 'Fa0/2 est en mode access dans le VLAN 20.', (state) => isAccessInVlan(state, 'SW1', 'Fa0/2', 20)),
    objective('gateway', 'La passerelle de gestion est 192.168.10.254.', (state) => state.devices.SW1?.defaultGateway === '192.168.10.254'),
    objective(
      'saved',
      'La configuration est enregistrée (write memory) avec le nom et les VLAN.',
      (state) => {
        const saved = state.devices.SW1?.startupConfig ?? '';
        return saved.includes('hostname SW-ACCUEIL') && saved.includes('vlan 20') && saved.includes('ip default-gateway 192.168.10.254');
      },
    ),
  ],
  hints: [
    "Tapez enable (ou en), puis configure terminal (ou conf t).",
    "Renommez avec hostname SW-ACCUEIL. Définissez le secret avec enable secret Netelier2026, puis chiffrez les mots de passe avec service password-encryption.",
    "Pour le banner : banner motd #Acces reserve au personnel autorise#. Les dièses délimitent le message.",
    "Créez les VLAN : vlan 10, name ACCUEIL, exit ; vlan 20, name VIP, exit. Puis interface fa0/1, switchport mode access, switchport access vlan 10, exit ; même chose pour fa0/2 dans le VLAN 20.",
    "Déclarez ip default-gateway 192.168.10.254 en mode configuration globale, puis terminez par end et enregistrez avec write memory (ou wr). Vérifiez avec show startup-config.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'hostname SW-ACCUEIL',
        'enable secret Netelier2026',
        'service password-encryption',
        'banner motd #Acces reserve au personnel autorise#',
        'vlan 10',
        'name ACCUEIL',
        'exit',
        'vlan 20',
        'name VIP',
        'exit',
        'interface fa0/1',
        'switchport mode access',
        'switchport access vlan 10',
        'spanning-tree portfast',
        'exit',
        'interface fa0/2',
        'switchport mode access',
        'switchport access vlan 20',
        'spanning-tree portfast',
        'exit',
        'ip default-gateway 192.168.10.254',
        'end',
        'write memory',
        'show startup-config',
      ],
    },
  ],
  addresses: [
    address('SW1', 'Fa0/1', '—', '10 — ACCUEIL'),
    address('SW1', 'Fa0/2', '—', '20 — VIP'),
    address('SW1', 'Vlan1 (gestion)', '—', 'Passerelle 192.168.10.254'),
    address('PC-ACCUEIL', 'Fa0', '192.168.10.11/24', '10 — ACCUEIL'),
    address('PC-VIP', 'Fa0', '192.168.20.11/24', '20 — VIP'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'port-security',
};

/* -------------------------------------------------------------------------- */
/*  Lab 7 — Port security                                                     */
/* -------------------------------------------------------------------------- */

const labPortSecurity: Lab = {
  id: 'port-security',
  number: 7,
  title: 'Port security : un poste par port',
  tagline: 'Empêchez un poste inconnu de se brancher sur le réseau.',
  description:
    "Activez le port-security sur le port du poste comptable, limitez-le à une adresse MAC et apprenez-la en sticky.",
  difficulty: 'Intermédiaire',
  duration: '18 min',
  topics: ['Sécurité L2', 'Port security', 'MAC sticky', 'VLAN'],
  brief:
    "Dans une salle de bureaux, n'importe qui peut débrancher un câble et brancher son ordinateur portable : il obtient immédiatement une adresse dans le VLAN 10. Activez le port-security sur Fa0/2 (poste PC-B) avec une seule adresse MAC autorisée, apprise automatiquement (sticky), et une violation en mode restrict. Le port ne doit pas se couper : PC-B doit continuer à joindre le serveur de fichiers.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 330, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste A' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'Poste B — comptabilité' },
        { name: 'Fa0/3', mode: 'access', accessVlan: 10, description: 'Serveur de fichiers' },
      ]),
      host('PC-A', 'PC-A', 88, 64, '192.168.10.11', '192.168.10.1'),
      host('PC-B', 'PC-B', 88, 236, '192.168.10.12', '192.168.10.1'),
      host('SRV-FICHIERS', 'SRV-FICHIERS', 620, 150, '192.168.10.100', '192.168.10.1', 'server'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
      ['SRV-FICHIERS', 'Fa0', 'SW1', 'Fa0/3'],
    ],
  ),
  objectives: [
    objective('ps-enabled', 'Le port-security est activé sur Fa0/2.', (state) => Boolean(getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.enabled)),
    objective('ps-max', 'Fa0/2 accepte au maximum 1 adresse MAC.', (state) => getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.max === 1),
    objective('ps-violation', 'La violation est en mode restrict sur Fa0/2.', (state) => getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.violation === 'restrict'),
    objective('ps-sticky', "L'apprentissage sticky est activé sur Fa0/2.", (state) => Boolean(getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.sticky)),
    objective(
      'ps-mac',
      "L'adresse MAC de PC-B est apprise sur Fa0/2.",
      (state) => Boolean(getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.macs.includes(macFor('PC-B'))),
    ),
    objective('ping-b', 'PC-B joint toujours SRV-FICHIERS.', (state) => pingWorks(state, 'PC-B', '192.168.10.100')),
    objective('port-a', 'Fa0/1 (PC-A) reste sans port-security.', (state) => !getIface(state, 'SW1', 'Fa0/1')?.portSecurity?.enabled),
  ],
  hints: [
    "Entrez dans le port : enable, configure terminal, interface fa0/2.",
    "Activez d'abord le port-security : switchport port-security. Tant qu'il n'est pas actif, les réglages maximum, violation et sticky sont refusés.",
    "Réglez switchport port-security maximum 1, puis switchport port-security violation restrict, puis switchport port-security mac-address sticky.",
    "Terminez par end, vérifiez avec show port-security interface fa0/2 et testez ping 192.168.10.100 depuis PC-B. La colonne Sticky MAC Addresses doit indiquer 1.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'interface fa0/2',
        'switchport port-security',
        'switchport port-security maximum 1',
        'switchport port-security violation restrict',
        'switchport port-security mac-address sticky',
        'end',
        'show port-security interface fa0/2',
      ],
    },
    {
      device: 'PC-B',
      commands: ['ping 192.168.10.100'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.11/24', '10 — BUREAU'),
    address('PC-B', 'Fa0', '192.168.10.12/24', '10 — BUREAU · port sécurisé'),
    address('SRV-FICHIERS', 'Fa0', '192.168.10.100/24', '10 — BUREAU'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'acl-standard',
};

/* -------------------------------------------------------------------------- */
/*  Lab 8 — ACL standard                                                      */
/* -------------------------------------------------------------------------- */

const labAclStandard: Lab = {
  id: 'acl-standard',
  number: 8,
  title: 'ACL standard : filtrer un poste',
  tagline: 'Un seul poste doit être privé du serveur ERP.',
  description:
    "Créez une ACL standard et appliquez-la sur R1 pour bloquer PC-A vers le VLAN des serveurs, sans bloquer PC-B.",
  difficulty: 'Intermédiaire',
  duration: '22 min',
  topics: ['Sécurité', 'ACL standard', 'Routage', 'Filtrage'],
  brief:
    "Le service informatique isole le poste PC-A (192.168.10.10) : il ne doit plus pouvoir joindre le serveur ERP 192.168.20.10, qui se trouve dans le VLAN des serveurs. PC-B (192.168.10.11) doit continuer à utiliser l'ERP et le serveur web. Le routage entre les deux réseaux fonctionne déjà. Créez l'ACL standard ACL-ERP, refusez PC-A, autorisez le reste, puis appliquez-la en entrée sur l'interface LAN de R1.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 240, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-A' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'PC-B' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter('R1', 410, 149, [
        { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.0', description: 'LAN ADMIN' },
        { name: 'Gi0/1', ip: '192.168.20.1', mask: '255.255.255.0', description: 'LAN SERVEURS' },
      ]),
      makeSwitch('SW2', 580, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'Serveur ERP' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'Serveur web' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      host('PC-A', 'PC-A', 88, 64, '192.168.10.10', '192.168.10.1'),
      host('PC-B', 'PC-B', 88, 234, '192.168.10.11', '192.168.10.1'),
      host('SRV-ERP', 'SRV-ERP', 728, 64, '192.168.20.10', '192.168.20.1', 'server'),
      host('SRV-WEB', 'SRV-WEB', 728, 234, '192.168.20.20', '192.168.20.1', 'server'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-ERP', 'Fa0'],
      ['SW2', 'Fa0/2', 'SRV-WEB', 'Fa0'],
    ],
  ),
  objectives: [
    objective('acl-exists', "L'ACL standard ACL-ERP existe sur R1.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ACL-ERP');
      return Boolean(acl && acl.type === 'standard');
    }),
    objective('acl-deny', 'Elle refuse le poste hôte 192.168.10.10.', (state) => {
      const acl = findAccessList(state.devices.R1, 'ACL-ERP');
      return Boolean(
        acl?.entries.some(
          (entry) =>
            entry.action === 'deny' &&
            entry.protocol === 'ip' &&
            entry.source.kind === 'host' &&
            entry.source.ip === '192.168.10.10',
        ),
      );
    }),
    objective('acl-permit', 'Elle autorise tout le reste (permit any).', (state) => {
      const acl = findAccessList(state.devices.R1, 'ACL-ERP');
      return Boolean(acl?.entries.some((entry) => entry.action === 'permit' && entry.source.kind === 'any'));
    }),
    objective('acl-applied', "L'ACL ACL-ERP est appliquée sur une interface de R1.", (state) => aclApplied(state, 'R1', 'ACL-ERP')),
    objective('pc-a-bloque', "PC-A est bloqué par l'ACL lorsqu'il tente de joindre SRV-ERP.", (state) => {
      const result = testPing(state, 'PC-A', '192.168.20.10');
      return !result.ok && result.reasonCode === 'acl';
    }),
    objective('pc-b-erp', 'PC-B joint toujours SRV-ERP.', (state) => pingWorks(state, 'PC-B', '192.168.20.10')),
    objective('pc-b-web', 'PC-B joint toujours SRV-WEB.', (state) => pingWorks(state, 'PC-B', '192.168.20.20')),
  ],
  hints: [
    "Sur R1 : enable, configure terminal, puis créez l'ACL nommée : ip access-list standard ACL-ERP.",
    "Dans le mode ACL, ajoutez les règles dans cet ordre : deny host 192.168.10.10, puis permit any. Tapez exit pour revenir en configuration globale.",
    "Appliquez-la sur l'interface qui reçoit le trafic des postes : interface gi0/0, puis ip access-group ACL-ERP in, puis end.",
    "Vérifiez avec show access-lists et show running-config. Depuis PC-A, ping 192.168.20.10 doit échouer avec une explication ACL ; depuis PC-B, il doit réussir.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'ip access-list standard ACL-ERP',
        'deny host 192.168.10.10',
        'permit any',
        'exit',
        'interface gi0/0',
        'ip access-group ACL-ERP in',
        'end',
        'show access-lists',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.20.10'],
    },
    {
      device: 'PC-B',
      commands: ['ping 192.168.20.10', 'ping 192.168.20.20'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.10/24', 'À bloquer vers l’ERP'),
    address('PC-B', 'Fa0', '192.168.10.11/24', 'Autorisé'),
    { ...address('R1', 'Gi0/0', '192.168.10.1/24', 'LAN ADMIN'), vlan: 'LAN ADMIN' },
    address('R1', 'Gi0/1', '192.168.20.1/24', 'LAN SERVEURS'),
    address('SRV-ERP', 'Fa0', '192.168.20.10/24', 'Serveur ERP'),
    address('SRV-WEB', 'Fa0', '192.168.20.20/24', 'Serveur web'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 820 300',
  nextLabId: 'acl-etendue',
};

/* -------------------------------------------------------------------------- */
/*  Lab 9 — ACL étendue                                                       */
/* -------------------------------------------------------------------------- */

const labAclExtended: Lab = {
  id: 'acl-etendue',
  number: 9,
  title: 'ACL étendue : protéger une administration',
  tagline: 'Seul l’administrateur doit atteindre le serveur de management.',
  description:
    "Écrivez une ACL étendue qui réserve SRV-MGMT au poste d'administration, tout en laissant les autres postes utiliser le web.",
  difficulty: 'Avancé',
  duration: '25 min',
  topics: ['Sécurité', 'ACL étendue', 'Routage', 'Règles ordonnées'],
  brief:
    "Le serveur de management SRV-MGMT (192.168.30.20) ne doit être joignable que par le poste d'administration PC-ADMIN (192.168.10.5). Tous les autres postes du réseau 192.168.10.0/24 doivent être refusés vers SRV-MGMT, mais ils doivent continuer à joindre le serveur web SRV-WEB (192.168.30.10). Créez l'ACL étendue ACCES-DMZ et appliquez-la sur R1.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 240, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-ADMIN' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'PC-USER' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter('R1', 410, 149, [
        { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.0', description: 'LAN UTILISATEURS' },
        { name: 'Gi0/1', ip: '192.168.30.1', mask: '255.255.255.0', description: 'DMZ' },
      ]),
      makeSwitch('SW2', 580, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'Serveur web' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'Serveur management' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      host('PC-ADMIN', 'PC-ADMIN', 88, 64, '192.168.10.5', '192.168.10.1'),
      host('PC-USER', 'PC-USER', 88, 234, '192.168.10.20', '192.168.10.1'),
      host('SRV-WEB', 'SRV-WEB', 728, 64, '192.168.30.10', '192.168.30.1', 'server'),
      host('SRV-MGMT', 'SRV-MGMT', 728, 234, '192.168.30.20', '192.168.30.1', 'server'),
    ],
    [
      ['PC-ADMIN', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-USER', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-WEB', 'Fa0'],
      ['SW2', 'Fa0/2', 'SRV-MGMT', 'Fa0'],
    ],
  ),
  objectives: [
    objective('acl-exists', "L'ACL étendue ACCES-DMZ existe sur R1.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-DMZ');
      return Boolean(acl && acl.type === 'extended');
    }),
    objective('acl-rule-admin', 'Une règle autorise PC-ADMIN vers SRV-MGMT.', (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-DMZ');
      return Boolean(
        acl?.entries.some(
          (entry) =>
            entry.action === 'permit' &&
            entry.source.kind === 'host' &&
            entry.source.ip === '192.168.10.5' &&
            entry.dest?.kind === 'host' &&
            entry.dest.ip === '192.168.30.20',
        ),
      );
    }),
    objective('acl-rule-deny', 'Une règle refuse le réseau 192.168.10.0/24 vers SRV-MGMT.', (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-DMZ');
      return Boolean(
        acl?.entries.some(
          (entry) =>
            entry.action === 'deny' &&
            entry.source.kind === 'wildcard' &&
            entry.source.ip === '192.168.10.0' &&
            entry.source.wildcard === '0.0.0.255' &&
            entry.dest?.kind === 'host' &&
            entry.dest.ip === '192.168.30.20',
        ),
      );
    }),
    objective('acl-rule-order', "Les règles sont ordonnées : autoriser l'admin, refuser le réseau, puis autoriser le reste.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-DMZ');
      const entries = acl?.entries ?? [];
      const adminIndex = entries.findIndex(
        (entry) => entry.action === 'permit' && entry.source.kind === 'host' && entry.source.ip === '192.168.10.5' && entry.dest?.ip === '192.168.30.20',
      );
      const denyIndex = entries.findIndex(
        (entry) => entry.action === 'deny' && entry.source.kind === 'wildcard' && entry.source.ip === '192.168.10.0' && entry.dest?.ip === '192.168.30.20',
      );
      const anyIndex = entries.findIndex(
        (entry) => entry.action === 'permit' && entry.source.kind === 'any' && entry.dest?.kind === 'any',
      );
      return adminIndex >= 0 && denyIndex > adminIndex && anyIndex > denyIndex;
    }),
    objective('acl-applied', "L'ACL ACCES-DMZ est appliquée sur une interface de R1.", (state) => aclApplied(state, 'R1', 'ACCES-DMZ')),
    objective('admin-mgmt', 'PC-ADMIN joint SRV-MGMT.', (state) => pingWorks(state, 'PC-ADMIN', '192.168.30.20')),
    objective('user-mgmt-bloque', "PC-USER est bloqué vers SRV-MGMT par l'ACL.", (state) => {
      const result = testPing(state, 'PC-USER', '192.168.30.20');
      return !result.ok && result.reasonCode === 'acl';
    }),
    objective('user-web', 'PC-USER joint toujours SRV-WEB.', (state) => pingWorks(state, 'PC-USER', '192.168.30.10')),
    objective('admin-web', 'PC-ADMIN joint toujours SRV-WEB.', (state) => pingWorks(state, 'PC-ADMIN', '192.168.30.10')),
  ],
  hints: [
    "Sur R1 : enable, configure terminal, puis ip access-list extended ACCES-DMZ.",
    "L'ordre compte : 1) permit ip host 192.168.10.5 host 192.168.30.20 ; 2) deny ip 192.168.10.0 0.0.0.255 host 192.168.30.20 ; 3) permit ip any any.",
    "Le quatrième octet 255 dans le joker 0.0.0.255 signifie « peu importe » : la règle couvre tout le réseau 192.168.10.0/24.",
    "Sortez avec exit, puis interface gi0/0, ip access-group ACCES-DMZ in, end. Vérifiez avec show access-lists, puis testez les pings depuis PC-ADMIN et PC-USER.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'ip access-list extended ACCES-DMZ',
        'permit ip host 192.168.10.5 host 192.168.30.20',
        'deny ip 192.168.10.0 0.0.0.255 host 192.168.30.20',
        'permit ip any any',
        'exit',
        'interface gi0/0',
        'ip access-group ACCES-DMZ in',
        'end',
        'show access-lists',
      ],
    },
    {
      device: 'PC-ADMIN',
      commands: ['ping 192.168.30.20'],
    },
    {
      device: 'PC-USER',
      commands: ['ping 192.168.30.20', 'ping 192.168.30.10'],
    },
  ],
  addresses: [
    address('PC-ADMIN', 'Fa0', '192.168.10.5/24', 'Administration'),
    address('PC-USER', 'Fa0', '192.168.10.20/24', 'Utilisateurs'),
    address('R1', 'Gi0/0', '192.168.10.1/24', 'LAN UTILISATEURS'),
    address('R1', 'Gi0/1', '192.168.30.1/24', 'DMZ'),
    address('SRV-WEB', 'Fa0', '192.168.30.10/24', 'Web — accessible à tous'),
    address('SRV-MGMT', 'Fa0', '192.168.30.20/24', 'Management — admin uniquement'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 820 300',
  nextLabId: 'route-defaut',
};

/* -------------------------------------------------------------------------- */
/*  Lab 10 — Route par défaut                                                 */
/* -------------------------------------------------------------------------- */

const labDefaultRoute: Lab = {
  id: 'route-defaut',
  number: 10,
  title: 'Route par défaut vers le fournisseur',
  tagline: 'Une seule route pour sortir vers Internet.',
  description:
    "Ajoutez une route par défaut sur le routeur d'entreprise pour que le LAN atteigne le serveur public du fournisseur.",
  difficulty: 'Intermédiaire',
  duration: '15 min',
  topics: ['Routage IP', 'Route par défaut', 'WAN', 'Internet'],
  brief:
    "L'entreprise vient de recevoir un accès Internet. Le routeur R-FAI connaît déjà le LAN de l'entreprise et sait comment y retourner, mais le routeur d'entreprise R1 n'a aucune route de sortie : PC-A ne joint pas le serveur public 203.0.113.10. Plutôt que de déclarer chaque réseau public un par un, ajoutez une route par défaut sur R1 vers le fournisseur (10.10.10.2).",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 236, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-A' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter('R1', 394, 150, [
        { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.0', description: 'LAN entreprise' },
        { name: 'Gi0/1', ip: '10.10.10.1', mask: '255.255.255.252', description: 'WAN vers R-FAI' },
      ]),
      makeRouter(
        'R-FAI',
        552,
        150,
        [
          { name: 'Gi0/0', ip: '10.10.10.2', mask: '255.255.255.252', description: 'Lien vers le client R1' },
          { name: 'Gi0/1', ip: '203.0.113.1', mask: '255.255.255.0', description: 'Réseau public' },
        ],
        [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.10.10.1' }],
      ),
      host('PC-A', 'PC-A', 78, 150, '192.168.10.10', '192.168.10.1'),
      host('SRV-INTERNET', 'SRV-INTERNET', 688, 80, '203.0.113.10', '203.0.113.1', 'server'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R-FAI', 'Gi0/0'],
      ['R-FAI', 'Gi0/1', 'SRV-INTERNET', 'Fa0'],
    ],
  ),
  objectives: [
    objective('default-route', 'R1 possède une route par défaut 0.0.0.0/0 via 10.10.10.2.', (state) =>
      Boolean(state.devices.R1?.routes?.some((route) => route.network === '0.0.0.0' && route.mask === '0.0.0.0' && route.nextHop === '10.10.10.2')),
    ),
    objective('ping-public', 'PC-A joint SRV-INTERNET (203.0.113.10).', (state) => pingWorks(state, 'PC-A', '203.0.113.10')),
    objective('ping-lan', 'PC-A joint toujours sa passerelle 192.168.10.1.', (state) => pingWorks(state, 'PC-A', '192.168.10.1')),
    objective('retour-intact', 'La route de retour du fournisseur vers 192.168.10.0/24 reste en place.', (state) =>
      Boolean(state.devices['R-FAI']?.routes?.some((route) => route.network === '192.168.10.0' && route.mask === '255.255.255.0' && route.nextHop === '10.10.10.1')),
    ),
  ],
  hints: [
    "Sur R1, tapez enable, configure terminal, puis show ip route : seuls les réseaux connectés apparaissent.",
    "Une route par défaut s'écrit avec le réseau 0.0.0.0 et le masque 0.0.0.0. La passerelle est l'adresse du routeur du fournisseur sur la liaison WAN : 10.10.10.2.",
    "Commande complète : ip route 0.0.0.0 0.0.0.0 10.10.10.2. Terminez par end puis vérifiez avec show ip route : la route doit apparaître avec un astérisque (S*).",
    "Depuis PC-A, testez ping 203.0.113.10.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'ip route 0.0.0.0 0.0.0.0 10.10.10.2',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 203.0.113.10'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.10/24', 'Passerelle 192.168.10.1'),
    address('R1', 'Gi0/0', '192.168.10.1/24', 'LAN entreprise'),
    address('R1', 'Gi0/1', '10.10.10.1/30', 'WAN'),
    address('R-FAI', 'Gi0/0', '10.10.10.2/30', 'WAN'),
    address('R-FAI', 'Gi0/1', '203.0.113.1/24', 'Réseau public'),
    address('SRV-INTERNET', 'Fa0', '203.0.113.10/24', 'Passerelle 203.0.113.1'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 780 280',
  nextLabId: 'trunk-repair',
};

/* -------------------------------------------------------------------------- */
/*  Lab 11 — Dépannage trunk : le VLAN oublié                                 */
/* -------------------------------------------------------------------------- */

const labTrunkRepair: Lab = {
  id: 'trunk-repair',
  number: 11,
  title: 'Dépannage : le VLAN oublié sur le trunk',
  tagline: 'Un service ne passe plus entre les deux étages.',
  description:
    "Le VLAN 20 n'est plus autorisé sur un côté du trunk : diagnostiquez et rétablissez la communication sans toucher au VLAN 10.",
  difficulty: 'Avancé',
  duration: '20 min',
  topics: ['Dépannage', 'Trunk', '802.1Q', 'VLAN'],
  brief:
    "Depuis le déménagement du service Applications au deuxième étage, PC-C (VLAN 20) n'atteint plus le serveur SRV-WEB (VLAN 20) situé au premier. Les postes du VLAN 10 (PC-D et SRV-FICHIERS) fonctionnent normalement. Les deux côtés du trunk sont en mode trunk, alors pourquoi le VLAN 20 ne passe-t-il pas ? Inspectez les VLAN autorisés sur chaque extrémité et corrigez le côté fautif.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 280, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
        { id: 20, name: 'APPLIS' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 20, description: 'Serveur web — VLAN 20' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'Serveur fichiers — VLAN 10' },
        { name: 'Gi0/1', mode: 'trunk', trunkAllowed: [10, 20], nativeVlan: 1, description: 'Trunk vers SW2' },
      ]),
      makeSwitch('SW2', 460, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
        { id: 20, name: 'APPLIS' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 20, description: 'PC-C — VLAN 20' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'PC-D — VLAN 10' },
        { name: 'Gi0/1', mode: 'trunk', trunkAllowed: [10], nativeVlan: 1, description: 'Trunk vers SW1' },
      ]),
      host('SRV-WEB', 'SRV-WEB', 90, 68, '192.168.20.100', undefined, 'server'),
      host('SRV-FICHIERS', 'SRV-FICHIERS', 90, 232, '192.168.10.100', undefined, 'server'),
      host('PC-C', 'PC-C', 652, 68, '192.168.20.12'),
      host('PC-D', 'PC-D', 652, 232, '192.168.10.12'),
    ],
    [
      ['SRV-WEB', 'Fa0', 'SW1', 'Fa0/1'],
      ['SRV-FICHIERS', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'PC-C', 'Fa0'],
      ['SW2', 'Fa0/2', 'PC-D', 'Fa0'],
    ],
  ),
  objectives: [
    objective('trunk-20', 'Le trunk Gi0/1 de SW2 autorise le VLAN 20.', (state) => trunkCarriesVlan(state, 'SW2', 'Gi0/1', 20)),
    objective('trunk-exact', 'SW2 Gi0/1 autorise exactement les VLAN 10 et 20.', (state) => trunkAllowsExactly(state, 'SW2', 'Gi0/1', [10, 20])),
    objective('trunk-sw1', 'Le trunk de SW1 reste en mode trunk avec les VLAN 10 et 20.', (state) =>
      isTrunk(state, 'SW1', 'Gi0/1') && trunkAllowsExactly(state, 'SW1', 'Gi0/1', [10, 20]),
    ),
    objective('ping-vlan20', 'PC-C joint SRV-WEB (VLAN 20).', (state) => pingWorks(state, 'PC-C', '192.168.20.100')),
    objective('ping-vlan10', 'PC-D joint toujours SRV-FICHIERS (VLAN 10).', (state) => pingWorks(state, 'PC-D', '192.168.10.100')),
  ],
  hints: [
    "Comparez les deux extrémités : sur SW1, show interfaces trunk ; puis sur SW2, show interfaces trunk.",
    "Sur SW2, la ligne « Vlans allowed on trunk » de Gi0/1 n'affiche que 10. Le VLAN 20 est absent : les trames du VLAN 20 ne sont pas envoyées vers SW1.",
    "Sur SW2 : enable, configure terminal, interface gi0/1. Ajoutez le VLAN 20 sans écraser la liste existante avec switchport trunk allowed vlan add 20 (ou réécrivez 10,20).",
    "Terminez par end, vérifiez avec show interfaces trunk, puis ping 192.168.20.100 depuis PC-C et ping 192.168.10.100 depuis PC-D.",
  ],
  solution: [
    {
      device: 'SW2',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/1',
        'switchport trunk allowed vlan add 20',
        'end',
        'show interfaces trunk',
      ],
    },
    {
      device: 'PC-C',
      commands: ['ping 192.168.20.100'],
    },
    {
      device: 'PC-D',
      commands: ['ping 192.168.10.100'],
    },
  ],
  addresses: [
    address('PC-C', 'Fa0', '192.168.20.12/24', '20 — APPLIS'),
    address('PC-D', 'Fa0', '192.168.10.12/24', '10 — BUREAU'),
    address('SRV-WEB', 'Fa0', '192.168.20.100/24', '20 — APPLIS'),
    address('SRV-FICHIERS', 'Fa0', '192.168.10.100/24', '10 — BUREAU'),
    address('SW1 ↔ SW2', 'Gi0/1', '—', 'Trunk 10,20 (SW1) / 10 seul (SW2)'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 740 300',
  nextLabId: 'depannage-masque',
};

/* -------------------------------------------------------------------------- */
/*  Lab 12 — Dépannage : le mauvais masque                                    */
/* -------------------------------------------------------------------------- */

const labMaskRepair: Lab = {
  id: 'depannage-masque',
  number: 12,
  title: 'Dépannage : le masque qui coupe le LAN',
  tagline: 'La moitié des postes a disparu du réseau.',
  description:
    "Un routeur annonce un masque /25 au lieu de /24 : les postes au-delà de .127 ne reçoivent plus de réponse. Corrigez le masque.",
  difficulty: 'Avancé',
  duration: '20 min',
  topics: ['Dépannage', 'Masque', 'Routage IP', 'Interfaces'],
  brief:
    "Depuis l'ouverture d'un nouvel atelier, les postes en 192.168.10.200 ne joignent plus le site distant, alors que PC-A (192.168.10.10) fonctionne parfaitement. Le service réseau a touché au routeur R1 la veille. Inspectez les interfaces et leurs adresses, puis corrigez la configuration fautive sans interrompre PC-A.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 236, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-A' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'Atelier (PC-NOUVEAU)' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter(
        'R1',
        396,
        150,
        [
          { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.128', description: 'LAN du siège' },
          { name: 'Gi0/1', ip: '10.0.20.1', mask: '255.255.255.252', description: 'WAN vers R2' },
        ],
        [{ network: '192.168.20.0', mask: '255.255.255.0', nextHop: '10.0.20.2' }],
      ),
      makeRouter(
        'R2',
        556,
        150,
        [
          { name: 'Gi0/0', ip: '192.168.20.1', mask: '255.255.255.0', description: 'LAN du site B' },
          { name: 'Gi0/1', ip: '10.0.20.2', mask: '255.255.255.252', description: 'WAN vers R1' },
        ],
        [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.0.20.1' }],
      ),
      host('PC-A', 'PC-A', 78, 64, '192.168.10.10', '192.168.10.1'),
      host('PC-NOUVEAU', 'PC-NOUVEAU', 78, 234, '192.168.10.200', '192.168.10.1'),
      host('PC-B', 'PC-B', 684, 150, '192.168.20.10', '192.168.20.1'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-NOUVEAU', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'PC-B', 'Fa0'],
    ],
  ),
  objectives: [
    objective('mask-fixed', "Gi0/0 de R1 porte l'adresse 192.168.10.1 avec le masque 255.255.255.0.", (state) => {
      const iface = getIface(state, 'R1', 'Gi0/0');
      return iface?.ip === '192.168.10.1' && iface.mask === '255.255.255.0';
    }),
    objective('ping-nouveau', 'PC-NOUVEAU (192.168.10.200) joint PC-B.', (state) => pingWorks(state, 'PC-NOUVEAU', '192.168.20.10')),
    objective('ping-pc-a', 'PC-A joint toujours PC-B (pas de régression).', (state) => pingWorks(state, 'PC-A', '192.168.20.10')),
    objective('wan-intact', 'Le WAN et la route de R1 vers 192.168.20.0/24 restent en place.', (state) => {
      const wan = getIface(state, 'R1', 'Gi0/1');
      return Boolean(wan?.shutdown !== true && state.devices.R1?.routes?.some((route) => route.network === '192.168.20.0' && route.mask === '255.255.255.0' && route.nextHop === '10.0.20.2'));
    }),
  ],
  hints: [
    "Sur R1, tapez enable, show ip interface brief puis show running-config : regardez le masque de Gi0/0. 255.255.255.128 ne couvre que 192.168.10.0 à 192.168.10.127.",
    "PC-NOUVEAU (192.168.10.200) est hors de ce sous-réseau /25 : quand R1 veut lui répondre, il ne sait pas comment l'atteindre.",
    "Sur R1 : configure terminal, interface gi0/0, puis corrigez avec ip address 192.168.10.1 255.255.255.0. Terminez par end.",
    "Vérifiez avec show ip interface brief, puis depuis PC-NOUVEAU : ping 192.168.20.10. Testez aussi depuis PC-A pour confirmer qu'il n'y a pas de régression.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/0',
        'ip address 192.168.10.1 255.255.255.0',
        'end',
        'show ip interface brief',
      ],
    },
    {
      device: 'PC-NOUVEAU',
      commands: ['ping 192.168.20.10'],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.20.10'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.10/24', 'Passerelle 192.168.10.1'),
    address('PC-NOUVEAU', 'Fa0', '192.168.10.200/24', 'Passerelle 192.168.10.1'),
    address('R1', 'Gi0/0', '192.168.10.1/25 (à corriger)', 'LAN du siège'),
    address('R1', 'Gi0/1', '10.0.20.1/30', 'WAN'),
    address('R2', 'Gi0/1', '10.0.20.2/30', 'WAN'),
    address('R2', 'Gi0/0', '192.168.20.1/24', 'LAN du site B'),
    address('PC-B', 'Fa0', '192.168.20.10/24', 'Passerelle 192.168.20.1'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 760 300',
  nextLabId: 'capstone-switch',
};

/* -------------------------------------------------------------------------- */
/*  Lab 13 — Capstone : nouveau site                                          */
/* -------------------------------------------------------------------------- */

const labCapstone: Lab = {
  id: 'capstone-switch',
  number: 13,
  title: 'Capstone : raccorder un nouveau site',
  tagline: 'VLAN, ports access et trunk : tout ce que vous avez appris.',
  description:
    "Configurez un commutateur de site distant pour que deux services traversent le trunk et joignent leurs serveurs.",
  difficulty: 'Avancé',
  duration: '30 min',
  topics: ['VLAN', 'Trunk', 'Ports access', 'Capstone'],
  brief:
    "L'entreprise ouvre un second site relié au siège par une fibre. Le commutateur SW1 du siège est prêt : ses deux postes sont dans les VLAN 10 (VENTES) et 20 (APPLIS), et son trunk autorise les deux VLAN. Le commutateur SW2 du nouveau site est encore sorti d'usine : aucun VLAN, ports dynamiques, aucun trunk. Configurez SW2 pour que PC-VENTES joigne SRV-WEB (VLAN 10) et PC-APPLIS joigne SRV-APP (VLAN 20), sans mélanger les services.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 240, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'VENTES' },
        { id: 20, name: 'APPLIS' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'PC-VENTES' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 20, description: 'PC-APPLIS' },
        { name: 'Gi0/1', mode: 'trunk', trunkAllowed: [10, 20], nativeVlan: 1, description: 'Trunk vers le nouveau site' },
      ]),
      makeSwitch('SW2', 470, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'dynamic', accessVlan: 1, description: 'Serveur web' },
        { name: 'Fa0/2', mode: 'dynamic', accessVlan: 1, description: 'Serveur applications' },
        { name: 'Gi0/1', mode: 'dynamic', accessVlan: 1, description: 'Lien vers SW1' },
      ]),
      host('PC-VENTES', 'PC-VENTES', 76, 64, '192.168.10.10'),
      host('PC-APPLIS', 'PC-APPLIS', 76, 236, '192.168.20.10'),
      host('SRV-WEB', 'SRV-WEB', 666, 64, '192.168.10.100', undefined, 'server'),
      host('SRV-APP', 'SRV-APP', 666, 236, '192.168.20.100', undefined, 'server'),
    ],
    [
      ['PC-VENTES', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-APPLIS', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-WEB', 'Fa0'],
      ['SW2', 'Fa0/2', 'SRV-APP', 'Fa0'],
    ],
  ),
  objectives: [
    objective('vlan-10', 'SW2 possède le VLAN 10 nommé VENTES.', (state) => hasNamedVlan(state, 'SW2', 10, 'VENTES')),
    objective('vlan-20', 'SW2 possède le VLAN 20 nommé APPLIS.', (state) => hasNamedVlan(state, 'SW2', 20, 'APPLIS')),
    objective('port-web', 'Fa0/1 de SW2 est en mode access dans le VLAN 10.', (state) => isAccessInVlan(state, 'SW2', 'Fa0/1', 10)),
    objective('port-app', 'Fa0/2 de SW2 est en mode access dans le VLAN 20.', (state) => isAccessInVlan(state, 'SW2', 'Fa0/2', 20)),
    objective('trunk-sw2', 'Gi0/1 de SW2 est en mode trunk.', (state) => isTrunk(state, 'SW2', 'Gi0/1')),
    objective('trunk-allowed', 'Le trunk de SW2 autorise exactement les VLAN 10 et 20.', (state) => trunkAllowsExactly(state, 'SW2', 'Gi0/1', [10, 20])),
    objective('ping-ventes', 'PC-VENTES joint SRV-WEB.', (state) => pingWorks(state, 'PC-VENTES', '192.168.10.100')),
    objective('ping-applis', 'PC-APPLIS joint SRV-APP.', (state) => pingWorks(state, 'PC-APPLIS', '192.168.20.100')),
    objective('isolation', 'PC-VENTES ne joint pas SRV-APP (VLAN séparés).', (state) => !pingWorks(state, 'PC-VENTES', '192.168.20.100')),
  ],
  hints: [
    "Commencez par SW2 : enable, configure terminal. Créez les VLAN avec vlan 10 / name VENTES / exit, puis vlan 20 / name APPLIS / exit.",
    "Placez les serveurs : interface fa0/1, switchport mode access, switchport access vlan 10, exit ; puis interface fa0/2, switchport mode access, switchport access vlan 20, exit.",
    "Configurez le lien vers le siège : interface gi0/1, switchport mode trunk, switchport trunk allowed vlan 10,20, end.",
    "Vérifiez sur SW2 avec show vlan brief et show interfaces trunk. Testez ping 192.168.10.100 depuis PC-VENTES et ping 192.168.20.100 depuis PC-APPLIS.",
  ],
  solution: [
    {
      device: 'SW2',
      commands: [
        'enable',
        'configure terminal',
        'vlan 10',
        'name VENTES',
        'exit',
        'vlan 20',
        'name APPLIS',
        'exit',
        'interface fa0/1',
        'switchport mode access',
        'switchport access vlan 10',
        'exit',
        'interface fa0/2',
        'switchport mode access',
        'switchport access vlan 20',
        'exit',
        'interface gi0/1',
        'switchport mode trunk',
        'switchport trunk allowed vlan 10,20',
        'end',
        'show vlan brief',
        'show interfaces trunk',
      ],
    },
    {
      device: 'PC-VENTES',
      commands: ['ping 192.168.10.100'],
    },
    {
      device: 'PC-APPLIS',
      commands: ['ping 192.168.20.100'],
    },
  ],
  addresses: [
    address('PC-VENTES', 'Fa0', '192.168.10.10/24', '10 — VENTES'),
    address('PC-APPLIS', 'Fa0', '192.168.20.10/24', '20 — APPLIS'),
    address('SRV-WEB', 'Fa0', '192.168.10.100/24', '10 — VENTES'),
    address('SRV-APP', 'Fa0', '192.168.20.100/24', '20 — APPLIS'),
    address('SW1 ↔ SW2', 'Gi0/1', '—', 'Trunk 10,20'),
  ],
  defaultDeviceId: 'SW2',
  viewBox: '0 0 740 300',
};

export const moreLabs: Lab[] = [
  labCommissioning,
  labPortSecurity,
  labAclStandard,
  labAclExtended,
  labDefaultRoute,
  labTrunkRepair,
  labMaskRepair,
  labCapstone,
];
