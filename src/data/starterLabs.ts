import type { Lab } from '../types';
import { pingWorks } from '../lib/network';
import {
  address,
  buildNetwork,
  getIface,
  host,
  makeRouter,
  makeSwitch,
  objective,
} from './builders';

/* -------------------------------------------------------------------------- */
/*  Lab débutant 1 — Bienvenue sur le CLI                                     */
/* -------------------------------------------------------------------------- */

const labFirstCli: Lab = {
  id: 'bienvenue-cli',
  number: 1,
  title: 'Bienvenue sur le CLI',
  tagline: 'Vos premières commandes sur un commutateur, sans rien casser.',
  description:
    "Passez en mode privilégié, renommez le commutateur, protégez l'accès, décrivez les ports et enregistrez la configuration.",
  difficulty: 'Débutant',
  duration: '10 min',
  topics: ['CLI', 'Configuration de base', 'Sécurité', 'Sauvegarde'],
  brief:
    "Vous arrivez dans une agence. Le commutateur SW1 est encore à son nom d'usine. Votre première mission : devenir SW-AGENCE, protéger le mode privilégié avec le secret Netelier2026, afficher un message d'accueil, décrire les deux ports (Fa0/1 = Poste accueil, Fa0/2 = Poste direction) et enregistrer la configuration pour qu'elle survive à un redémarrage.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 330, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'dynamic', accessVlan: 1, description: '' },
        { name: 'Fa0/2', mode: 'dynamic', accessVlan: 1, description: '' },
      ]),
      host('PC-A', 'PC-A', 88, 64, '192.168.10.11', '192.168.10.254'),
      host('PC-B', 'PC-B', 88, 236, '192.168.10.12', '192.168.10.254'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-B', 'Fa0', 'SW1', 'Fa0/2'],
    ],
  ),
  objectives: [
    objective('hostname', 'Le commutateur se nomme SW-AGENCE.', (state) => state.devices.SW1?.hostname === 'SW-AGENCE'),
    objective('secret', 'Le secret enable est Netelier2026.', (state) => state.devices.SW1?.enableSecret === 'Netelier2026'),
    objective('banner', "Un message d'accueil (banner motd) est défini.", (state) => Boolean(state.devices.SW1?.banner?.trim())),
    objective('desc-1', 'Fa0/1 porte la description « Poste accueil ».', (state) => getIface(state, 'SW1', 'Fa0/1')?.description === 'Poste accueil'),
    objective('desc-2', 'Fa0/2 porte la description « Poste direction ».', (state) => getIface(state, 'SW1', 'Fa0/2')?.description === 'Poste direction'),
    objective('saved', 'La configuration est enregistrée avec write memory.', (state) => {
      const saved = state.devices.SW1?.startupConfig ?? '';
      return saved.includes('hostname SW-AGENCE') && saved.includes('enable secret');
    }),
  ],
  hints: [
    "Tapez enable (ou simplement en) pour passer en mode privilégié : le prompt devient SW1#.",
    "Entre en configuration avec configure terminal (ou conf t). Renommez avec hostname SW-AGENCE.",
    "Protégez l'accès : enable secret Netelier2026. Puis banner motd #Acces reserve au personnel autorise# (les # délimitent le message).",
    "Décrivez les ports : interface fa0/1, description Poste accueil, exit, puis interface fa0/2, description Poste direction, exit.",
    "Terminez par end, puis enregistrez avec write memory (ou wr). Vérifiez avec show running-config et show startup-config.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'hostname SW-AGENCE',
        'enable secret Netelier2026',
        'banner motd #Acces reserve au personnel autorise#',
        'interface fa0/1',
        'description Poste accueil',
        'exit',
        'interface fa0/2',
        'description Poste direction',
        'exit',
        'end',
        'write memory',
        'show startup-config',
      ],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.11/24', 'Poste accueil — Fa0/1'),
    address('PC-B', 'Fa0', '192.168.10.12/24', 'Poste direction — Fa0/2'),
    address('SW1', 'Vlan1 (gestion)', '—', 'Pas encore configuré'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextLabId: 'adresser-routeur',
};

/* -------------------------------------------------------------------------- */
/*  Lab débutant 2 — Adresser un routeur                                      */
/* -------------------------------------------------------------------------- */

const labRouterAddressing: Lab = {
  id: 'adresser-routeur',
  number: 2,
  title: 'Adresser un routeur et router entre deux LAN',
  tagline: 'Deux interfaces, une route : reliez les deux sites.',
  description:
    "Activez les interfaces de R1, donnez-leur leurs adresses IP, ajoutez la route vers le site B et testez le ping de bout en bout.",
  difficulty: 'Débutant',
  duration: '15 min',
  topics: ['Adressage IP', 'Interfaces', 'Routage statique', 'Ping'],
  brief:
    "Le site A (192.168.10.0/24) et le site B (192.168.20.0/24) sont reliés par une liaison WAN 10.0.0.0/30. Le routeur R2 est prêt et connaît déjà le retour vers le site A. Le routeur R1, lui, sort d'usine : ses interfaces sont éteintes et sans adresse. Configurez Gi0/0 en 192.168.10.1/24, Gi0/1 en 10.0.0.1/30, activez-les avec no shutdown, puis ajoutez la route vers 192.168.20.0/24 via 10.0.0.2. PC-A doit joindre PC-B.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 220, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-A' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter('R1', 390, 150, [
        { name: 'Gi0/0', shutdown: true, description: 'LAN site A' },
        { name: 'Gi0/1', shutdown: true, description: 'WAN vers R2' },
      ]),
      makeRouter(
        'R2',
        566,
        150,
        [
          { name: 'Gi0/0', ip: '192.168.20.1', mask: '255.255.255.0', description: 'LAN site B' },
          { name: 'Gi0/1', ip: '10.0.0.2', mask: '255.255.255.252', description: 'WAN vers R1' },
        ],
        [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.0.0.1' }],
      ),
      host('PC-A', 'PC-A', 70, 150, '192.168.10.10', '192.168.10.1'),
      host('PC-B', 'PC-B', 704, 150, '192.168.20.10', '192.168.20.1'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'PC-B', 'Fa0'],
    ],
  ),
  objectives: [
    objective('gi0-0', "Gi0/0 porte 192.168.10.1/24 et elle est active.", (state) => {
      const iface = getIface(state, 'R1', 'Gi0/0');
      return iface?.ip === '192.168.10.1' && iface.mask === '255.255.255.0' && iface.shutdown !== true;
    }),
    objective('gi0-1', "Gi0/1 porte 10.0.0.1/30 et elle est active.", (state) => {
      const iface = getIface(state, 'R1', 'Gi0/1');
      return iface?.ip === '10.0.0.1' && iface.mask === '255.255.255.252' && iface.shutdown !== true;
    }),
    objective('route-b', 'R1 possède une route vers 192.168.20.0/24 via 10.0.0.2.', (state) =>
      Boolean(
        state.devices.R1?.routes?.some(
          (route) => route.network === '192.168.20.0' && route.mask === '255.255.255.0' && route.nextHop === '10.0.0.2',
        ),
      ),
    ),
    objective('ping-ab', 'PC-A joint PC-B (192.168.20.10).', (state) => pingWorks(state, 'PC-A', '192.168.20.10')),
    objective('ping-ba', 'PC-B joint PC-A (192.168.10.10).', (state) => pingWorks(state, 'PC-B', '192.168.10.10')),
  ],
  hints: [
    "Sur R1 : enable, configure terminal, interface gi0/0, puis ip address 192.168.10.1 255.255.255.0 et no shutdown.",
    "Passez à l'autre interface : interface gi0/1, ip address 10.0.0.1 255.255.255.252, no shutdown, exit.",
    "Le 10.0.0.0/30 ne contient que deux hôtes : .1 pour R1 et .2 pour R2. Le masque /30 s'écrit 255.255.255.252.",
    "Ajoutez la route : ip route 192.168.20.0 255.255.255.0 10.0.0.2, puis end. Vérifiez avec show ip interface brief et show ip route.",
    "Testez depuis PC-A : ping 192.168.20.10. Puis depuis PC-B : ping 192.168.10.10.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/0',
        'ip address 192.168.10.1 255.255.255.0',
        'no shutdown',
        'exit',
        'interface gi0/1',
        'ip address 10.0.0.1 255.255.255.252',
        'no shutdown',
        'exit',
        'ip route 192.168.20.0 255.255.255.0 10.0.0.2',
        'end',
        'show ip interface brief',
        'show ip route',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 192.168.20.10'],
    },
    {
      device: 'PC-B',
      commands: ['ping 192.168.10.10'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.10/24', 'Passerelle 192.168.10.1'),
    address('R1', 'Gi0/0', '192.168.10.1/24', 'LAN site A'),
    address('R1', 'Gi0/1', '10.0.0.1/30', 'WAN vers R2'),
    address('R2', 'Gi0/1', '10.0.0.2/30', 'WAN vers R1'),
    address('R2', 'Gi0/0', '192.168.20.1/24', 'LAN site B'),
    address('PC-B', 'Fa0', '192.168.20.10/24', 'Passerelle 192.168.20.1'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 780 280',
  nextLabId: 'premier-diagnostic',
};

/* -------------------------------------------------------------------------- */
/*  Lab débutant 3 — Premier diagnostic                                       */
/* -------------------------------------------------------------------------- */

const labFirstTroubleshoot: Lab = {
  id: 'premier-diagnostic',
  number: 3,
  title: 'Dépannage : le port est coupé',
  tagline: 'Un poste ne joint plus le serveur : trouvez pourquoi.',
  description:
    "Lisez l'état des interfaces, repérez celle qui est éteinte administrativement et rallumez-la.",
  difficulty: 'Débutant',
  duration: '10 min',
  topics: ['Dépannage', 'Interfaces', 'show ip interface brief', 'Ping'],
  brief:
    "Le poste PC-A (192.168.10.10) ne joint plus le serveur de fichiers 172.16.20.10, qui se trouve derrière le routeur R1. Rien n'a été débranché. Prenez le réflexe du technicien : entrez sur R1, affichez l'état des interfaces avec show ip interface brief, trouvez celle qui est « administratively down » et rallumez-la. Puis vérifiez que PC-A joint de nouveau le serveur.",
  initial: buildNetwork(
    [
      makeSwitch('SW1', 210, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-A' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter('R1', 390, 150, [
        { name: 'Gi0/0', ip: '192.168.10.1', mask: '255.255.255.0', shutdown: true, description: 'LAN accueil' },
        { name: 'Gi0/1', ip: '172.16.20.1', mask: '255.255.255.0', description: 'LAN serveurs' },
      ]),
      makeSwitch('SW2', 570, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'SRV-FICHIERS' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      host('PC-A', 'PC-A', 66, 150, '192.168.10.10', '192.168.10.1'),
      host('SRV-FICHIERS', 'SRV-FICHIERS', 714, 150, '172.16.20.10', '172.16.20.1', 'server'),
    ],
    [
      ['PC-A', 'Fa0', 'SW1', 'Fa0/1'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-FICHIERS', 'Fa0'],
    ],
  ),
  objectives: [
    objective('gi0-0-up', "Gi0/0 de R1 est rallumée (plus de « administratively down »).", (state) =>
      getIface(state, 'R1', 'Gi0/0')?.shutdown !== true,
    ),
    objective('gi0-0-ip', "Gi0/0 garde son adresse 192.168.10.1/24.", (state) => {
      const iface = getIface(state, 'R1', 'Gi0/0');
      return iface?.ip === '192.168.10.1' && iface.mask === '255.255.255.0';
    }),
    objective('gi0-1-up', 'Gi0/1 reste active avec son adresse 172.16.20.1/24.', (state) => {
      const iface = getIface(state, 'R1', 'Gi0/1');
      return iface?.shutdown !== true && iface?.ip === '172.16.20.1' && iface?.mask === '255.255.255.0';
    }),
    objective('ping', 'PC-A joint SRV-FICHIERS (172.16.20.10).', (state) => pingWorks(state, 'PC-A', '172.16.20.10')),
  ],
  hints: [
    "Entrez sur R1 : enable, puis show ip interface brief. La colonne Status affiche « administratively down » sur Gi0/0.",
    "« Administratively down » signifie que l'interface a été éteinte par une commande shutdown : le câble est bon, c'est la configuration qui la coupe.",
    "Passez en configuration : configure terminal, interface gi0/0, puis rallumez avec no shutdown.",
    "Terminez par end, vérifiez avec show ip interface brief (Status doit être « up »), puis depuis PC-A : ping 172.16.20.10.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'show ip interface brief',
        'configure terminal',
        'interface gi0/0',
        'no shutdown',
        'end',
        'show ip interface brief',
      ],
    },
    {
      device: 'PC-A',
      commands: ['ping 172.16.20.10'],
    },
  ],
  addresses: [
    address('PC-A', 'Fa0', '192.168.10.10/24', 'Passerelle 192.168.10.1'),
    address('R1', 'Gi0/0', '192.168.10.1/24', 'LAN accueil — à rallumer'),
    address('R1', 'Gi0/1', '172.16.20.1/24', 'LAN serveurs'),
    address('SRV-FICHIERS', 'Fa0', '172.16.20.10/24', 'Passerelle 172.16.20.1'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 780 280',
  nextLabId: 'isolation-vlan',
};

export const starterLabs: Lab[] = [labFirstCli, labRouterAddressing, labFirstTroubleshoot];
