import type {
  Device,
  InterfaceConfig,
  Lab,
  LabAddress,
  NetworkState,
  Objective,
  VlanConfig,
} from '../types';
import { getVlans, hasStaticRoute, pingWorks } from '../lib/network';
import { moreLabs } from './moreLabs';

type LinkSpec = [string, string, string, string];

function buildNetwork(devices: Device[], links: LinkSpec[]): NetworkState {
  for (const [deviceA, ifaceA, deviceB, ifaceB] of links) {
    const a = devices.find((device) => device.id === deviceA);
    const b = devices.find((device) => device.id === deviceB);
    const portA = a?.interfaces.find((iface) => iface.name === ifaceA);
    const portB = b?.interfaces.find((iface) => iface.name === ifaceB);
    if (!a || !b || !portA || !portB) {
      throw new Error(`Lien invalide : ${deviceA}:${ifaceA} <-> ${deviceB}:${ifaceB}`);
    }
    portA.link = { device: deviceB, iface: ifaceB };
    portB.link = { device: deviceA, iface: ifaceA };
  }
  return { devices: Object.fromEntries(devices.map((device) => [device.id, device])) };
}

function host(
  id: string,
  name: string,
  x: number,
  y: number,
  ip: string,
  gateway?: string,
  kind: 'pc' | 'server' = 'pc',
): Device {
  return {
    id,
    name,
    hostname: name,
    kind,
    x,
    y,
    gateway,
    interfaces: [
      {
        name: 'Fa0',
        ip,
        mask: '255.255.255.0',
        description: kind === 'server' ? 'Carte réseau serveur' : 'Carte réseau',
      },
    ],
  };
}

function objective(id: string, label: string, check: (state: NetworkState) => boolean): Objective {
  return { id, label, check };
}

function getIface(state: NetworkState, deviceId: string, ifaceName: string): InterfaceConfig | undefined {
  return state.devices[deviceId]?.interfaces.find((iface) => iface.name === ifaceName);
}

function isAccessInVlan(state: NetworkState, deviceId: string, ifaceName: string, vlanId: number): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  return Boolean(iface && iface.mode === 'access' && (iface.accessVlan ?? 1) === vlanId);
}

function hasNamedVlan(state: NetworkState, deviceId: string, vlanId: number, name: string): boolean {
  const device = state.devices[deviceId];
  if (!device) return false;
  const vlan = getVlans(device).find((item) => item.id === vlanId);
  return Boolean(vlan && vlan.name.toUpperCase() === name.toUpperCase());
}

function isTrunk(state: NetworkState, deviceId: string, ifaceName: string): boolean {
  return getIface(state, deviceId, ifaceName)?.mode === 'trunk';
}

function trunkAllowsExactly(state: NetworkState, deviceId: string, ifaceName: string, vlans: number[]): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  if (!iface?.trunkAllowed || !Array.isArray(iface.trunkAllowed)) return false;
  const sorted = [...iface.trunkAllowed].sort((a, b) => a - b);
  const expected = [...vlans].sort((a, b) => a - b);
  return sorted.length === expected.length && sorted.every((value, index) => value === expected[index]);
}

function trunkCarriesVlan(state: NetworkState, deviceId: string, ifaceName: string, vlanId: number): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  if (!iface || iface.mode !== 'trunk') return false;
  return iface.trunkAllowed == null || iface.trunkAllowed.includes(vlanId);
}

/* -------------------------------------------------------------------------- */
/*  Lab 1 — Isolation par VLAN                                                */
/* -------------------------------------------------------------------------- */

const labVlan: Lab = {
  id: 'isolation-vlan',
  number: 1,
  title: 'Isolation par VLAN',
  tagline: 'Séparez les services sans multiplier les câbles.',
  description:
    "Créez deux VLAN sur un commutateur et déplacez trois ports pour isoler le poste Ventes.",
  difficulty: 'Débutant',
  duration: '12 min',
  topics: ['VLAN', 'Ports access', 'Adressage IP'],
  brief:
    "Trois postes partagent le même commutateur et le même sous-réseau : tout le monde voit le trafic de tout le monde. Votre mission : créer deux VLAN, isoler le poste Ventes, et garder Comptabilité et Direction ensemble.",
  initial: buildNetwork(
    [
      {
        id: 'SW1',
        name: 'SW1',
        hostname: 'SW1',
        kind: 'switch',
        x: 330,
        y: 150,
        vlans: [{ id: 1, name: 'default' }],
        interfaces: [
          { name: 'Fa0/1', mode: 'dynamic', accessVlan: 1, description: 'Poste Ventes' },
          { name: 'Fa0/2', mode: 'dynamic', accessVlan: 1, description: 'Poste Comptabilité' },
          { name: 'Fa0/3', mode: 'dynamic', accessVlan: 1, description: 'Poste Direction' },
        ],
      },
      host('PC-VENTES', 'PC-VENTES', 88, 150, '192.168.10.11', '192.168.10.1'),
      host('PC-COMPTA', 'PC-COMPTA', 620, 64, '192.168.10.12', '192.168.10.1'),
      host('PC-DIRECTION', 'PC-DIRECTION', 620, 236, '192.168.10.13', '192.168.10.1'),
    ],
    [
      ['PC-VENTES', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-COMPTA', 'Fa0', 'SW1', 'Fa0/2'],
      ['PC-DIRECTION', 'Fa0', 'SW1', 'Fa0/3'],
    ],
  ),
  objectives: [
    objective('vlan-10', 'Le VLAN 10 existe et porte le nom VENTES.', (state) =>
      hasNamedVlan(state, 'SW1', 10, 'VENTES'),
    ),
    objective('vlan-20', 'Le VLAN 20 existe et porte le nom COMPTA.', (state) =>
      hasNamedVlan(state, 'SW1', 20, 'COMPTA'),
    ),
    objective('port-ventes', 'Fa0/1 est en mode access dans le VLAN 10.', (state) =>
      isAccessInVlan(state, 'SW1', 'Fa0/1', 10),
    ),
    objective('port-compta', 'Fa0/2 est en mode access dans le VLAN 20.', (state) =>
      isAccessInVlan(state, 'SW1', 'Fa0/2', 20),
    ),
    objective('port-direction', 'Fa0/3 est en mode access dans le VLAN 20.', (state) =>
      isAccessInVlan(state, 'SW1', 'Fa0/3', 20),
    ),
    objective('isolation', 'PC-VENTES ne peut plus joindre PC-COMPTA (ping en échec).', (state) =>
      !pingWorks(state, 'PC-VENTES', '192.168.10.12'),
    ),
    objective('compta-direction', 'PC-COMPTA joint toujours PC-DIRECTION.', (state) =>
      pingWorks(state, 'PC-COMPTA', '192.168.10.13'),
    ),
  ],
  hints: [
    "Passez en mode privilégié puis en configuration globale : tapez enable, puis configure terminal.",
    "Créez les VLAN un par un : vlan 10, name VENTES, exit ; puis vlan 20, name COMPTA, exit.",
    "Pour chaque port : interface fa0/1, switchport mode access, switchport access vlan 10, exit. Utilisez le VLAN 20 pour Fa0/2 et Fa0/3.",
    "Vérifiez avec show vlan brief. Depuis PC-VENTES, ping 192.168.10.12 doit maintenant échouer : c'est le but.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'vlan 10',
        'name VENTES',
        'exit',
        'vlan 20',
        'name COMPTA',
        'exit',
        'interface fa0/1',
        'switchport mode access',
        'switchport access vlan 10',
        'exit',
        'interface fa0/2',
        'switchport mode access',
        'switchport access vlan 20',
        'exit',
        'interface fa0/3',
        'switchport mode access',
        'switchport access vlan 20',
        'end',
        'show vlan brief',
      ],
    },
    {
      device: 'PC-VENTES',
      commands: ['ping 192.168.10.12'],
    },
    {
      device: 'PC-COMPTA',
      commands: ['ping 192.168.10.13'],
    },
  ],
  addresses: [
    { device: 'PC-VENTES', iface: 'Fa0', ip: '192.168.10.11/24', vlan: '10 — VENTES' },
    { device: 'PC-COMPTA', iface: 'Fa0', ip: '192.168.10.12/24', vlan: '20 — COMPTA' },
    { device: 'PC-DIRECTION', iface: 'Fa0', ip: '192.168.10.13/24', vlan: '20 — COMPTA' },
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'trunk-8021q',
};

/* -------------------------------------------------------------------------- */
/*  Lab 2 — Trunk 802.1Q                                                      */
/* -------------------------------------------------------------------------- */

const labTrunk: Lab = {
  id: 'trunk-8021q',
  number: 2,
  title: 'Trunk 802.1Q entre commutateurs',
  tagline: 'Faites traverser deux VLAN sur un seul lien.',
  description:
    "Configurez un trunk entre deux commutateurs et limitez-le aux VLAN 10 et 20 pour rétablir la communication.",
  difficulty: 'Intermédiaire',
  duration: '18 min',
  topics: ['802.1Q', 'Trunk', 'VLAN', 'Vérification'],
  brief:
    "Deux commutateurs relient quatre postes répartis dans deux VLAN : le VLAN 10 (Ventes) et le VLAN 20 (Comptabilité). Le lien Gi0/1 entre les commutateurs n'est pas configuré : chaque service reste bloqué de son côté. Transformez ce lien en trunk 802.1Q et limitez-le aux seuls VLAN 10 et 20.",
  initial: buildNetwork(
    [
      {
        id: 'SW1',
        name: 'SW1',
        hostname: 'SW1',
        kind: 'switch',
        x: 258,
        y: 150,
        vlans: [
          { id: 1, name: 'default' },
          { id: 10, name: 'VENTES' },
          { id: 20, name: 'COMPTA' },
        ],
        interfaces: [
          { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste A — VLAN 10' },
          { name: 'Fa0/2', mode: 'access', accessVlan: 20, description: 'Poste B — VLAN 20' },
          { name: 'Gi0/1', mode: 'dynamic', accessVlan: 1, description: 'Lien vers SW2' },
        ],
      },
      {
        id: 'SW2',
        name: 'SW2',
        hostname: 'SW2',
        kind: 'switch',
        x: 462,
        y: 150,
        vlans: [
          { id: 1, name: 'default' },
          { id: 10, name: 'VENTES' },
          { id: 20, name: 'COMPTA' },
        ],
        interfaces: [
          { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste C — VLAN 10' },
          { name: 'Fa0/2', mode: 'access', accessVlan: 20, description: 'Poste D — VLAN 20' },
          { name: 'Gi0/1', mode: 'dynamic', accessVlan: 1, description: 'Lien vers SW1' },
        ],
      },
      host('PC-A', 'PC-A', 82, 62, '192.168.10.11'),
      host('PC-B', 'PC-B', 82, 238, '192.168.20.11'),
      host('PC-C', 'PC-C', 638, 62, '192.168.10.12'),
      host('PC-D', 'PC-D', 638, 238, '192.168.20.12'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
      ['PC-C', 'Fa0', 'SW2', 'Fa0/1'],
      ['PC-D', 'Fa0', 'SW2', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'SW2', 'Gi0/1'],
    ],
  ),
  objectives: [
    objective('trunk-sw1', 'Gi0/1 de SW1 est en mode trunk.', (state) => isTrunk(state, 'SW1', 'Gi0/1')),
    objective('trunk-sw2', 'Gi0/1 de SW2 est en mode trunk.', (state) => isTrunk(state, 'SW2', 'Gi0/1')),
    objective('allowed-sw1', 'Le trunk de SW1 autorise uniquement les VLAN 10 et 20.', (state) =>
      trunkAllowsExactly(state, 'SW1', 'Gi0/1', [10, 20]),
    ),
    objective('allowed-sw2', 'Le trunk de SW2 autorise uniquement les VLAN 10 et 20.', (state) =>
      trunkAllowsExactly(state, 'SW2', 'Gi0/1', [10, 20]),
    ),
    objective('ping-10', 'PC-A (VLAN 10) joint PC-C (VLAN 10).', (state) =>
      pingWorks(state, 'PC-A', '192.168.10.12'),
    ),
    objective('ping-20', 'PC-B (VLAN 20) joint PC-D (VLAN 20).', (state) =>
      pingWorks(state, 'PC-B', '192.168.20.12'),
    ),
  ],
  hints: [
    "Sur SW1 : enable, configure terminal, puis interface gi0/1. Activez le trunk avec switchport mode trunk.",
    "Restreignez les VLAN autorisés sur ce trunk : switchport trunk allowed vlan 10,20.",
    "Faites exactement la même chose sur Gi0/1 de SW2 (changez de périphérique dans la barre du terminal).",
    "Vérifiez sur les deux commutateurs avec show interfaces trunk. Testez ensuite ping 192.168.10.12 depuis PC-A et ping 192.168.20.12 depuis PC-B.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/1',
        'switchport mode trunk',
        'switchport trunk allowed vlan 10,20',
        'end',
        'show interfaces trunk',
      ],
    },
    {
      device: 'SW2',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/1',
        'switchport mode trunk',
        'switchport trunk allowed vlan 10,20',
        'end',
        'show interfaces trunk',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.10.12'],
    },
    {
      device: 'PC-B',
      commands: ['ping 192.168.20.12'],
    },
  ],
  addresses: [
    { device: 'PC-A', iface: 'Fa0', ip: '192.168.10.11/24', vlan: '10 — VENTES' },
    { device: 'PC-B', iface: 'Fa0', ip: '192.168.20.11/24', vlan: '20 — COMPTA' },
    { device: 'PC-C', iface: 'Fa0', ip: '192.168.10.12/24', vlan: '10 — VENTES' },
    { device: 'PC-D', iface: 'Fa0', ip: '192.168.20.12/24', vlan: '20 — COMPTA' },
    { device: 'SW1 ↔ SW2', iface: 'Gi0/1', ip: '—', vlan: '10, 20 (trunk)' },
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'routage-statique',
};

/* -------------------------------------------------------------------------- */
/*  Lab 3 — Routage statique                                                  */
/* -------------------------------------------------------------------------- */

const labStatic: Lab = {
  id: 'routage-statique',
  number: 3,
  title: 'Routage statique entre deux sites',
  tagline: 'Reliez deux LAN distants en écrivant les bonnes routes.',
  description:
    "Ajoutez une route statique sur chaque routeur pour faire circuler les paquets entre les deux sites.",
  difficulty: 'Intermédiaire',
  duration: '15 min',
  topics: ['Routage IP', 'Routes statiques', 'ICMP'],
  brief:
    "Deux sites distants sont reliés par une liaison WAN. Les interfaces sont déjà configurées et chaque routeur connaît ses réseaux directement connectés. Il manque les routes pour traverser d'un site à l'autre : PC-A ne joint pas PC-B. Ajoutez les routes statiques nécessaires dans les deux sens.",
  initial: buildNetwork(
    [
      {
        id: 'R1',
        name: 'R1',
        hostname: 'R1',
        kind: 'router',
        x: 268,
        y: 120,
        routes: [],
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.1.1', mask: '255.255.255.0', description: 'LAN du site A' },
          { name: 'Gi0/1', ip: '10.0.0.1', mask: '255.255.255.252', description: 'WAN vers R2' },
        ],
      },
      {
        id: 'R2',
        name: 'R2',
        hostname: 'R2',
        kind: 'router',
        x: 452,
        y: 120,
        routes: [],
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.2.1', mask: '255.255.255.0', description: 'LAN du site B' },
          { name: 'Gi0/1', ip: '10.0.0.2', mask: '255.255.255.252', description: 'WAN vers R1' },
        ],
      },
      host('PC-A', 'PC-A', 82, 120, '192.168.1.10', '192.168.1.1'),
      host('PC-B', 'PC-B', 638, 120, '192.168.2.10', '192.168.2.1'),
    ],
    [
      ['PC-A', 'Fa0', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'PC-B', 'Fa0'],
    ],
  ),
  objectives: [
    objective('route-r1', 'R1 possède une route vers 192.168.2.0/24 via 10.0.0.2.', (state) =>
      hasStaticRoute(state, 'R1', '192.168.2.0', '255.255.255.0', '10.0.0.2'),
    ),
    objective('route-r2', 'R2 possède une route vers 192.168.1.0/24 via 10.0.0.1.', (state) =>
      hasStaticRoute(state, 'R2', '192.168.1.0', '255.255.255.0', '10.0.0.1'),
    ),
    objective('ping-ab', 'PC-A joint PC-B.', (state) => pingWorks(state, 'PC-A', '192.168.2.10')),
    objective('ping-ba', 'PC-B joint PC-A.', (state) => pingWorks(state, 'PC-B', '192.168.1.10')),
  ],
  hints: [
    'Sur R1, affichez la table de routage avec show ip route. R1 connaît 192.168.1.0/24 et 10.0.0.0/30, mais pas le LAN distant 192.168.2.0/24.',
    "Route à ajouter sur R1 : réseau 192.168.2.0, masque 255.255.255.0, passerelle 10.0.0.2 (l'interface WAN de R2).",
    "Passez sur R2 et ajoutez la route de retour vers 192.168.1.0/24 via 10.0.0.1 (l'interface WAN de R1).",
    'Vérifiez avec show ip route sur les deux routeurs, puis testez ping 192.168.2.10 depuis PC-A.',
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'ip route 192.168.2.0 255.255.255.0 10.0.0.2',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'R2',
      commands: [
        'enable',
        'configure terminal',
        'ip route 192.168.1.0 255.255.255.0 10.0.0.1',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.2.10'],
    },
  ],
  addresses: [
    { device: 'PC-A', iface: 'Fa0', ip: '192.168.1.10/24', vlan: 'Passerelle 192.168.1.1' },
    { device: 'R1', iface: 'Gi0/0', ip: '192.168.1.1/24', vlan: 'LAN A' },
    { device: 'R1', iface: 'Gi0/1', ip: '10.0.0.1/30', vlan: 'WAN' },
    { device: 'R2', iface: 'Gi0/1', ip: '10.0.0.2/30', vlan: 'WAN' },
    { device: 'R2', iface: 'Gi0/0', ip: '192.168.2.1/24', vlan: 'LAN B' },
    { device: 'PC-B', iface: 'Fa0', ip: '192.168.2.10/24', vlan: 'Passerelle 192.168.2.1' },
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 720 240',
  nextLabId: 'depannage-vlan',
};

/* -------------------------------------------------------------------------- */
/*  Lab 4 — Dépannage VLAN                                                    */
/* -------------------------------------------------------------------------- */

const sharedVlans: VlanConfig[] = [
  { id: 1, name: 'default' },
  { id: 10, name: 'ADMIN' },
  { id: 20, name: 'WIFI' },
  { id: 30, name: 'SERVEURS' },
];

const labTroubleshoot: Lab = {
  id: 'depannage-vlan',
  number: 4,
  title: 'Dépannage : le port égaré',
  tagline: 'Un poste ne joint plus le serveur. Trouvez pourquoi.',
  description:
    "Diagnostiquez une panne VLAN sur un réseau à deux commutateurs et corrigez le port fautif sans interrompre le service.",
  difficulty: 'Avancé',
  duration: '20 min',
  topics: ['Dépannage', 'VLAN', 'Trunk', 'Méthode'],
  brief:
    "Le poste PC-B n'arrive pas à joindre le serveur web SRV-WEB. Son adresse IP est correcte et le poste voisin PC-A fonctionne parfaitement. Le trunk entre les deux commutateurs est sain. À vous de diagnostiquer le port fautif et de le corriger sans casser le reste du réseau.",
  initial: buildNetwork(
    [
      {
        id: 'SW1',
        name: 'SW1',
        hostname: 'SW1',
        kind: 'switch',
        x: 255,
        y: 150,
        vlans: sharedVlans.map((vlan) => ({ ...vlan })),
        interfaces: [
          { name: 'Fa0/1', mode: 'access', accessVlan: 30, description: 'Poste A — VLAN 30' },
          { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'Poste B — VLAN 30' },
          {
            name: 'Gi0/1',
            mode: 'trunk',
            trunkAllowed: [10, 20, 30],
            nativeVlan: 1,
            description: 'Trunk vers SW2',
          },
        ],
      },
      {
        id: 'SW2',
        name: 'SW2',
        hostname: 'SW2',
        kind: 'switch',
        x: 450,
        y: 150,
        vlans: sharedVlans.map((vlan) => ({ ...vlan })),
        interfaces: [
          {
            name: 'Gi0/1',
            mode: 'trunk',
            trunkAllowed: [10, 20, 30],
            nativeVlan: 1,
            description: 'Trunk vers SW1',
          },
          { name: 'Fa0/1', mode: 'access', accessVlan: 30, description: 'Serveur web' },
        ],
      },
      host('PC-A', 'PC-A', 82, 62, '192.168.30.11', '192.168.30.1'),
      host('PC-B', 'PC-B', 82, 238, '192.168.30.12', '192.168.30.1'),
      host('SRV-WEB', 'SRV-WEB', 632, 150, '192.168.30.100', '192.168.30.1', 'server'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-WEB', 'Fa0'],
    ],
  ),
  objectives: [
    objective('fix-port', 'Fa0/2 de SW1 est en mode access dans le VLAN 30.', (state) =>
      isAccessInVlan(state, 'SW1', 'Fa0/2', 30),
    ),
    objective('ping-b', 'PC-B joint SRV-WEB.', (state) => pingWorks(state, 'PC-B', '192.168.30.100')),
    objective('ping-a', 'PC-A joint toujours SRV-WEB.', (state) =>
      pingWorks(state, 'PC-A', '192.168.30.100'),
    ),
    objective('trunk-intact', 'Le trunk SW1 ↔ SW2 reste actif et transporte le VLAN 30.', (state) =>
      trunkCarriesVlan(state, 'SW1', 'Gi0/1', 30) && trunkCarriesVlan(state, 'SW2', 'Gi0/1', 30),
    ),
  ],
  hints: [
    "Commencez par SW1 : tapez show vlan brief et comparez les ports Fa0/1 et Fa0/2. L'un des deux postes n'est pas dans le VLAN attendu.",
    "Le plan d'adressage place PC-A et PC-B dans 192.168.30.0/24 : les deux ports doivent être dans le VLAN 30 (SERVEURS).",
    "Sur SW1 : interface fa0/2, puis switchport access vlan 30. Le port est déjà en mode access : pas besoin de le changer.",
    "Vérifiez avec show vlan brief, puis depuis PC-B : ping 192.168.30.100.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'interface fa0/2',
        'switchport access vlan 30',
        'end',
        'show vlan brief',
      ],
    },
    {
      device: 'PC-B',
      commands: ['ping 192.168.30.100'],
    },
  ],
  addresses: [
    { device: 'PC-A', iface: 'Fa0', ip: '192.168.30.11/24', vlan: '30 — SERVEURS' },
    { device: 'PC-B', iface: 'Fa0', ip: '192.168.30.12/24', vlan: '30 — SERVEURS' },
    { device: 'SRV-WEB', iface: 'Fa0', ip: '192.168.30.100/24', vlan: '30 — SERVEURS' },
    { device: 'SW1 ↔ SW2', iface: 'Gi0/1', ip: '—', vlan: '10, 20, 30 (trunk)' },
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'route-retour',
};

/* -------------------------------------------------------------------------- */
/*  Lab 5 — Route de retour manquante                                         */
/* -------------------------------------------------------------------------- */

const labReturnRoute: Lab = {
  id: 'route-retour',
  number: 5,
  title: 'Dépannage : la route de retour',
  tagline: 'La requête arrive. La réponse se perd.',
  description:
    "Analysez les tables de routage de deux routeurs et ajoutez la route manquante pour rétablir le ping.",
  difficulty: 'Avancé',
  duration: '15 min',
  topics: ['Dépannage', 'Routage IP', 'Routes statiques'],
  brief:
    "Un utilisateur se plaint : depuis PC-A, impossible d'atteindre PC-B. Pourtant, la liaison WAN fonctionne et R1 possède bien une route vers le site distant. Le ping échoue pour une autre raison. Inspectez les deux routeurs et trouvez la route manquante.",
  initial: buildNetwork(
    [
      {
        id: 'R1',
        name: 'R1',
        hostname: 'R1',
        kind: 'router',
        x: 268,
        y: 120,
        routes: [{ network: '192.168.22.0', mask: '255.255.255.0', nextHop: '10.0.1.2' }],
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.11.1', mask: '255.255.255.0', description: 'LAN du site A' },
          { name: 'Gi0/1', ip: '10.0.1.1', mask: '255.255.255.252', description: 'WAN vers R2' },
        ],
      },
      {
        id: 'R2',
        name: 'R2',
        hostname: 'R2',
        kind: 'router',
        x: 452,
        y: 120,
        routes: [],
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.22.1', mask: '255.255.255.0', description: 'LAN du site B' },
          { name: 'Gi0/1', ip: '10.0.1.2', mask: '255.255.255.252', description: 'WAN vers R1' },
        ],
      },
      host('PC-A', 'PC-A', 82, 120, '192.168.11.10', '192.168.11.1'),
      host('PC-B', 'PC-B', 638, 120, '192.168.22.10', '192.168.22.1'),
    ],
    [
      ['PC-A', 'Fa0', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'PC-B', 'Fa0'],
    ],
  ),
  objectives: [
    objective('route-r1', 'La route de R1 vers 192.168.22.0/24 via 10.0.1.2 est toujours présente.', (state) =>
      hasStaticRoute(state, 'R1', '192.168.22.0', '255.255.255.0', '10.0.1.2'),
    ),
    objective('route-r2', 'R2 possède une route vers 192.168.11.0/24 via 10.0.1.1.', (state) =>
      hasStaticRoute(state, 'R2', '192.168.11.0', '255.255.255.0', '10.0.1.1'),
    ),
    objective('ping-ab', 'PC-A joint PC-B.', (state) => pingWorks(state, 'PC-A', '192.168.22.10')),
    objective('ping-ba', 'PC-B joint PC-A.', (state) => pingWorks(state, 'PC-B', '192.168.11.10')),
  ],
  hints: [
    "Un ping a besoin d'un aller ET d'un retour. Depuis PC-A, testez ping 192.168.22.10 : la requête peut atteindre PC-B même si le ping échoue.",
    "Sur R1, show ip route montre bien la route vers 192.168.22.0/24. Faites la même vérification sur R2.",
    "R2 sait joindre 192.168.22.0/24 et 10.0.1.0/30, mais pas le réseau 192.168.11.0/24 d'où vient la requête. La réponse ne peut pas revenir.",
    'Sur R2, ajoutez : ip route 192.168.11.0 255.255.255.0 10.0.1.1.',
  ],
  solution: [
    {
      device: 'R2',
      commands: [
        'enable',
        'configure terminal',
        'ip route 192.168.11.0 255.255.255.0 10.0.1.1',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.22.10'],
    },
  ],
  addresses: [
    { device: 'PC-A', iface: 'Fa0', ip: '192.168.11.10/24', vlan: 'Passerelle 192.168.11.1' },
    { device: 'R1', iface: 'Gi0/0', ip: '192.168.11.1/24', vlan: 'LAN A' },
    { device: 'R1', iface: 'Gi0/1', ip: '10.0.1.1/30', vlan: 'WAN' },
    { device: 'R2', iface: 'Gi0/1', ip: '10.0.1.2/30', vlan: 'WAN' },
    { device: 'R2', iface: 'Gi0/0', ip: '192.168.22.1/24', vlan: 'LAN B' },
    { device: 'PC-B', iface: 'Fa0', ip: '192.168.22.10/24', vlan: 'Passerelle 192.168.22.1' },
  ],
  defaultDeviceId: 'PC-A',
  viewBox: '0 0 720 240',
  nextLabId: 'mise-en-service',
};

import { starterLabs } from './starterLabs';

export const labs: Lab[] = [
  ...starterLabs,
  labVlan,
  labTrunk,
  labStatic,
  labTroubleshoot,
  labReturnRoute,
  ...moreLabs,
].map((lab, index) => ({ ...lab, number: index + 1 }));

export function getLabById(id: string | undefined): Lab | undefined {
  return labs.find((lab) => lab.id === id);
}

/* -------------------------------------------------------------------------- */
/*  Bac à sable                                                               */
/* -------------------------------------------------------------------------- */

export const SANDBOX_VIEWBOX = '0 0 760 310';

export const SANDBOX_ADDRESSES: LabAddress[] = [
  { device: 'PC-A', iface: 'Fa0', ip: '192.168.10.11/24', vlan: '10 — BUREAUX' },
  { device: 'PC-B', iface: 'Fa0', ip: '192.168.10.12/24', vlan: '10 — BUREAUX' },
  { device: 'SW1', iface: 'Gi0/1', ip: '—', vlan: '10 — BUREAUX (vers R1)' },
  { device: 'R1', iface: 'Gi0/0', ip: '192.168.10.1/24', vlan: 'LAN A' },
  { device: 'R1', iface: 'Gi0/1', ip: '10.10.0.1/30', vlan: 'WAN' },
  { device: 'R2', iface: 'Gi0/1', ip: '10.10.0.2/30', vlan: 'WAN' },
  { device: 'R2', iface: 'Gi0/0', ip: '192.168.20.1/24', vlan: 'LAN B' },
  { device: 'PC-C', iface: 'Fa0', ip: '192.168.20.10/24', vlan: 'LAN B' },
];

export const sandboxInitial: NetworkState = buildNetwork(
  [
    {
      id: 'PC-A',
      name: 'PC-A',
      hostname: 'PC-A',
      kind: 'pc',
      x: 76,
      y: 60,
      gateway: '192.168.10.1',
      interfaces: [{ name: 'Fa0', ip: '192.168.10.11', mask: '255.255.255.0', description: 'Carte réseau' }],
    },
    {
      id: 'PC-B',
      name: 'PC-B',
      hostname: 'PC-B',
      kind: 'pc',
      x: 76,
      y: 242,
      gateway: '192.168.10.1',
      interfaces: [{ name: 'Fa0', ip: '192.168.10.12', mask: '255.255.255.0', description: 'Carte réseau' }],
    },
    {
      id: 'SW1',
      name: 'SW1',
      hostname: 'SW1',
      kind: 'switch',
      x: 248,
      y: 151,
      vlans: [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAUX' },
        { id: 20, name: 'SERVEURS' },
      ],
      interfaces: [
        { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste A' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'Poste B' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 10, description: 'Lien vers R1' },
      ],
    },
    {
      id: 'R1',
      name: 'R1',
      hostname: 'R1',
      kind: 'router',
      x: 430,
      y: 151,
      routes: [{ network: '192.168.20.0', mask: '255.255.255.0', nextHop: '10.10.0.2' }],
      interfaces: [
        { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.0', description: 'LAN vers SW1' },
        { name: 'Gi0/1', ip: '10.10.0.1', mask: '255.255.255.252', description: 'WAN vers R2' },
      ],
    },
    {
      id: 'R2',
      name: 'R2',
      hostname: 'R2',
      kind: 'router',
      x: 610,
      y: 66,
      routes: [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.10.0.1' }],
      interfaces: [
        { name: 'Gi0/0', ip: '192.168.20.1', mask: '255.255.255.0', description: 'LAN du site B' },
        { name: 'Gi0/1', ip: '10.10.0.2', mask: '255.255.255.252', description: 'WAN vers R1' },
      ],
    },
    {
      id: 'PC-C',
      name: 'PC-C',
      hostname: 'PC-C',
      kind: 'pc',
      x: 610,
      y: 245,
      gateway: '192.168.20.1',
      interfaces: [{ name: 'Fa0', ip: '192.168.20.10', mask: '255.255.255.0', description: 'Carte réseau' }],
    },
  ],
  [
    ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
    ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
    ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
    ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
    ['R2', 'Gi0/0', 'PC-C', 'Fa0'],
  ],
);
