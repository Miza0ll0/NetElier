import type { NetworkState, Ticket } from '../types';
import { findAccessList, macFor, pingWorks, testPing } from '../lib/network';
import {
  address,
  buildNetwork,
  getIface,
  host,
  isAccessInVlan,
  isTrunk,
  makeRouter,
  makeSwitch,
  objective,
  trunkAllowsExactly,
  trunkCarriesVlan,
} from './builders';

function portUp(state: NetworkState, deviceId: string, ifaceName: string): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  return Boolean(iface && !iface.shutdown && !iface.errDisabled);
}

/* -------------------------------------------------------------------------- */
/*  INC-1042 — Le poste de la salle de réunion est muet                       */
/* -------------------------------------------------------------------------- */

const ticketMeetingRoom: Ticket = {
  id: 'inc-1042-poste-muet',
  number: 'INC-1042',
  order: 1,
  title: 'Le poste de la salle de réunion est muet',
  tagline: 'Le port est actif, le câble est bon… et pourtant rien ne passe.',
  description:
    "Le poste de la salle de réunion n'a plus accès au serveur depuis le passage d'un technicien la veille.",
  priority: 'Haute',
  category: 'Accès utilisateur',
  company: 'Groupe Ardent',
  service: 'Salle de réunion · Siège',
  requester: 'Claire Fontaine — Assistante de direction',
  impact:
    "Impossible de projeter le tableau de bord financier ni d'ouvrir les dossiers partagés pendant les comités.",
  difficulty: 'Débutant',
  duration: '10 min',
  topics: ['Dépannage', 'Port access', 'VLAN', 'Méthode'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 330, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
        { id: 30, name: 'REUNION' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste bureau' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 30, shutdown: true, description: 'Poste salle de réunion' },
        { name: 'Fa0/3', mode: 'access', accessVlan: 30, description: 'Serveur de réunion' },
      ]),
      host('PC-BUREAU', 'PC-BUREAU', 88, 64, '192.168.10.11'),
      host('PC-REUNION', 'PC-REUNION', 88, 236, '192.168.30.11'),
      host('SRV-REUNION', 'SRV-REUNION', 620, 150, '192.168.30.100', undefined, 'server'),
    ],
    [
      ['PC-BUREAU', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-REUNION', 'Fa0', 'SW1', 'Fa0/2'],
      ['SRV-REUNION', 'Fa0', 'SW1', 'Fa0/3'],
    ],
  ),
  objectives: [
    objective('port-up', 'Fa0/2 de SW1 est actif (ni shutdown, ni err-disabled).', (state) => portUp(state, 'SW1', 'Fa0/2')),
    objective('vlan-intact', 'Fa0/2 reste en mode access dans le VLAN 30.', (state) => isAccessInVlan(state, 'SW1', 'Fa0/2', 30)),
    objective('ping-reunion', 'PC-REUNION joint SRV-REUNION (192.168.30.100).', (state) => pingWorks(state, 'PC-REUNION', '192.168.30.100')),
    objective('bureau-intact', 'Le port Fa0/1 du bureau reste actif.', (state) => portUp(state, 'SW1', 'Fa0/1')),
  ],
  hints: [
    "Sur SW1, tapez enable puis show interfaces status : comparez l'état de Fa0/2 à celui de Fa0/1 et Fa0/3.",
    "Fa0/2 affiche « disabled » : le port est administativement coupé (shutdown), même si son câble et son VLAN sont corrects.",
    "Tapez configure terminal, interface fa0/2, puis no shutdown (ou no sh). Terminez par end.",
    "Vérifiez avec show interfaces status puis, depuis PC-REUNION, ping 192.168.30.100.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'configure terminal',
        'interface fa0/2',
        'no shutdown',
        'end',
        'show interfaces status',
      ],
    },
    {
      device: 'PC-REUNION',
      commands: ['ping 192.168.30.100'],
    },
  ],
  addresses: [
    address('PC-REUNION', 'Fa0', '192.168.30.11/24', '30 — REUNION'),
    address('SRV-REUNION', 'Fa0', '192.168.30.100/24', '30 — REUNION'),
    address('PC-BUREAU', 'Fa0', '192.168.10.11/24', '10 — BUREAU'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextTicketId: 'inc-1057-vlan-trunk',
};

/* -------------------------------------------------------------------------- */
/*  INC-1057 — Le nouveau service ne voit pas son serveur                     */
/* -------------------------------------------------------------------------- */

const ticketTrunkVlan: Ticket = {
  id: 'inc-1057-vlan-trunk',
  number: 'INC-1057',
  order: 2,
  title: 'Le nouveau service ne voit pas son serveur',
  tagline: 'Un VLAN manque sur un seul côté du trunk.',
  description:
    "Après le déménagement du service Conseils dans le nouveau bâtiment, les postes du VLAN 30 ne joignent plus le serveur ERP resté au siège. Le VLAN 10 continue de fonctionner.",
  priority: 'Critique',
  category: 'Liaison inter-sites',
  company: 'Mutuelle Horizon',
  service: 'Service Conseils · Bâtiment B',
  requester: 'Karim Benali — Responsable support',
  impact: 'Une trentaine de conseillers ne peuvent plus ouvrir l’application métier.',
  difficulty: 'Avancé',
  duration: '18 min',
  topics: ['Dépannage', 'Trunk', 'VLAN', '802.1Q'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 280, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
        { id: 20, name: 'ADMIN' },
        { id: 30, name: 'CONSEILS' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 30, description: 'Serveur ERP — VLAN 30' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'Serveur intranet — VLAN 10' },
        { name: 'Gi0/1', mode: 'trunk', trunkAllowed: [10, 20, 30], nativeVlan: 1, description: 'Trunk vers le bâtiment B' },
      ]),
      makeSwitch('SW2', 460, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'BUREAU' },
        { id: 20, name: 'ADMIN' },
        { id: 30, name: 'CONSEILS' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 30, description: 'PC-CONSEIL — VLAN 30' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 10, description: 'PC-VENTE — VLAN 10' },
        { name: 'Gi0/1', mode: 'trunk', trunkAllowed: [10, 20], nativeVlan: 1, description: 'Trunk vers le siège' },
      ]),
      host('SRV-ERP', 'SRV-ERP', 90, 68, '192.168.30.100', undefined, 'server'),
      host('SRV-INTRANET', 'SRV-INTRANET', 90, 232, '192.168.10.100', undefined, 'server'),
      host('PC-CONSEIL', 'PC-CONSEIL', 652, 68, '192.168.30.11'),
      host('PC-VENTE', 'PC-VENTE', 652, 232, '192.168.10.11'),
    ],
    [
      ['SRV-ERP', 'Fa0', 'SW1', 'Fa0/1'],
      ['SRV-INTRANET', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'PC-CONSEIL', 'Fa0'],
      ['SW2', 'Fa0/2', 'PC-VENTE', 'Fa0'],
    ],
  ),
  objectives: [
    objective('trunk-30', 'Le trunk Gi0/1 de SW2 transporte le VLAN 30.', (state) => trunkCarriesVlan(state, 'SW2', 'Gi0/1', 30)),
    objective('trunk-exact', 'SW2 Gi0/1 autorise exactement les VLAN 10, 20 et 30.', (state) => trunkAllowsExactly(state, 'SW2', 'Gi0/1', [10, 20, 30])),
    objective('ping-erp', 'PC-CONSEIL joint SRV-ERP.', (state) => pingWorks(state, 'PC-CONSEIL', '192.168.30.100')),
    objective('ping-intranet', 'PC-VENTE joint toujours SRV-INTRANET.', (state) => pingWorks(state, 'PC-VENTE', '192.168.10.100')),
    objective('trunk-sw1', 'Le trunk de SW1 reste en mode trunk avec les VLAN 10, 20 et 30.', (state) =>
      isTrunk(state, 'SW1', 'Gi0/1') && trunkAllowsExactly(state, 'SW1', 'Gi0/1', [10, 20, 30]),
    ),
  ],
  hints: [
    "Ouvrez le terminal de SW2 et tapez enable puis show interfaces trunk. Regardez la ligne « Vlans allowed on trunk » de Gi0/1.",
    "Comparez avec SW1 : le siège autorise 10,20,30, mais le bâtiment B n'autorise que 10,20. Le VLAN 30 est filtré à l'entrée du trunk.",
    "Sur SW2 : configure terminal, interface gi0/1, puis switchport trunk allowed vlan add 30. Terminez par end.",
    "Vérifiez avec show interfaces trunk, puis ping 192.168.30.100 depuis PC-CONSEIL et ping 192.168.10.100 depuis PC-VENTE.",
  ],
  solution: [
    {
      device: 'SW2',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/1',
        'switchport trunk allowed vlan add 30',
        'end',
        'show interfaces trunk',
      ],
    },
    {
      device: 'PC-CONSEIL',
      commands: ['ping 192.168.30.100'],
    },
    {
      device: 'PC-VENTE',
      commands: ['ping 192.168.10.100'],
    },
  ],
  addresses: [
    address('PC-CONSEIL', 'Fa0', '192.168.30.11/24', '30 — CONSEILS'),
    address('PC-VENTE', 'Fa0', '192.168.10.11/24', '10 — BUREAU'),
    address('SRV-ERP', 'Fa0', '192.168.30.100/24', '30 — CONSEILS'),
    address('SRV-INTRANET', 'Fa0', '192.168.10.100/24', '10 — BUREAU'),
    address('SW1 ↔ SW2', 'Gi0/1', '—', 'Trunk 10,20,30 (SW1) / 10,20 (SW2)'),
  ],
  defaultDeviceId: 'SW2',
  viewBox: '0 0 740 300',
};

/* -------------------------------------------------------------------------- */
/*  INC-1063 — La sécurité a coupé le port d'un poste                         */
/* -------------------------------------------------------------------------- */

const ticketPortSecurity: Ticket = {
  id: 'inc-1063-port-security',
  number: 'INC-1063',
  order: 3,
  title: "La sécurité a coupé le port d'un poste",
  tagline: 'Une adresse MAC inconnue a déclenché une violation.',
  description:
    "Le port du poste atelier 2 est passé en err-disabled après une alerte de port-security. Un ordinateur inconnu avait été branché sur le port. Le poste légitime est maintenant rebranché, mais le port reste bloqué.",
  priority: 'Haute',
  category: 'Sécurité L2',
  company: 'Atelier Nord',
  service: 'Production · Atelier 2',
  requester: 'Sonia Marchand — Responsable production',
  impact: "Le poste ne peut plus imprimer ni déposer ses bons de fabrication sur le serveur d'impression.",
  difficulty: 'Avancé',
  duration: '20 min',
  topics: ['Dépannage', 'Port security', 'MAC sticky', 'Continuité'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 330, 150, [
        { id: 1, name: 'default' },
        { id: 10, name: 'ATELIER' },
      ], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste atelier 1' },
        {
          name: 'Fa0/2',
          mode: 'access',
          accessVlan: 10,
          description: 'Poste atelier 2',
          errDisabled: true,
          portSecurity: {
            enabled: true,
            max: 1,
            violation: 'shutdown',
            sticky: true,
            macs: [macFor('PC-ATELIER2'), '5254.00DE.AD01'],
            violations: 1,
          },
        },
        { name: 'Fa0/3', mode: 'access', accessVlan: 10, description: "Serveur d'impression" },
      ]),
      host('PC-ATELIER', 'PC-ATELIER', 88, 64, '192.168.10.11'),
      host('PC-ATELIER2', 'PC-ATELIER2', 88, 236, '192.168.10.12'),
      host('SRV-IMPRESSION', 'SRV-IMPRESSION', 620, 150, '192.168.10.100', undefined, 'server'),
    ],
    [
      ['PC-ATELIER', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-ATELIER2', 'Fa0', 'SW1', 'Fa0/2'],
      ['SRV-IMPRESSION', 'Fa0', 'SW1', 'Fa0/3'],
    ],
  ),
  objectives: [
    objective('port-up', "Fa0/2 n'est plus err-disabled et n'est pas shutdown.", (state) => portUp(state, 'SW1', 'Fa0/2')),
    objective('ps-intact', 'Fa0/2 reste protégé : port-security actif, maximum 1, sticky.', (state) => {
      const ps = getIface(state, 'SW1', 'Fa0/2')?.portSecurity;
      return Boolean(ps?.enabled && ps.max === 1 && ps.sticky);
    }),
    objective('mac-propre', "Seule l'adresse MAC de PC-ATELIER2 est apprise sur Fa0/2 (l'intrus a disparu).", (state) => {
      const macs = getIface(state, 'SW1', 'Fa0/2')?.portSecurity?.macs ?? [];
      return macs.length === 1 && macs[0] === macFor('PC-ATELIER2');
    }),
    objective('ping-atelier2', 'PC-ATELIER2 joint SRV-IMPRESSION.', (state) => pingWorks(state, 'PC-ATELIER2', '192.168.10.100')),
    objective('ping-atelier1', 'PC-ATELIER (Fa0/1) joint toujours SRV-IMPRESSION.', (state) => pingWorks(state, 'PC-ATELIER', '192.168.10.100')),
  ],
  hints: [
    "Sur SW1, tapez enable, show interfaces status puis show port-security interface fa0/2 : le port est en Secure-shutdown et deux adresses MAC sont mémorisées, dont celle de l'intrus.",
    "En mode privilégié, effacez les MAC sticky mémorisées : clear port-security sticky interface fa0/2.",
    "Un port err-disabled se réactive en le coupant puis en le rallumant : configure terminal, interface fa0/2, shutdown, puis no shutdown. Grâce au mode sticky, la MAC du poste légitime est réapprise automatiquement.",
    "Terminez par end, vérifiez avec show port-security interface fa0/2, puis ping 192.168.10.100 depuis PC-ATELIER2.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'show port-security interface fa0/2',
        'clear port-security sticky interface fa0/2',
        'configure terminal',
        'interface fa0/2',
        'shutdown',
        'no shutdown',
        'end',
        'show port-security interface fa0/2',
      ],
    },
    {
      device: 'PC-ATELIER2',
      commands: ['ping 192.168.10.100'],
    },
  ],
  addresses: [
    address('PC-ATELIER', 'Fa0', '192.168.10.11/24', '10 — ATELIER'),
    address('PC-ATELIER2', 'Fa0', '192.168.10.12/24', '10 — ATELIER · MAC sticky'),
    address('SRV-IMPRESSION', 'Fa0', '192.168.10.100/24', '10 — ATELIER'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextTicketId: 'inc-1071-acl-erp',
};

/* -------------------------------------------------------------------------- */
/*  INC-1071 — L'ERP est bloqué par une règle trop large                      */
/* -------------------------------------------------------------------------- */

const ticketAclErp: Ticket = {
  id: 'inc-1071-acl-erp',
  number: 'INC-1071',
  order: 4,
  title: "L'ERP est bloqué par une règle trop large",
  tagline: 'Une ACL de pare-feu refuse tout le VLAN Comptabilité.',
  description:
    "Lors d'un changement de politique, une règle a été ajoutée dans l'ACL ERP-GUARD du routeur R1. Depuis, seul le poste administrateur accède au serveur ERP ; les autres postes de comptabilité sont refusés, alors qu'ils accèdent toujours au serveur web.",
  priority: 'Critique',
  category: 'Sécurité / Filtrage',
  company: 'LogiSud',
  service: 'Comptabilité · Siège',
  requester: 'Nadia Roux — DSI adjointe',
  impact: "La clôture comptable est bloquée : onze postes ne peuvent plus ouvrir l'ERP.",
  difficulty: 'Avancé',
  duration: '18 min',
  topics: ['Dépannage', 'ACL étendue', 'Routage', 'Filtrage'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 240, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-ADMIN' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'PC-COMPTA' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter(
        'R1',
        410,
        149,
        [
          { name: 'Gi0/0', ip: '192.168.20.1', mask: '255.255.255.0', description: 'LAN COMPTA' },
          { name: 'Gi0/1', ip: '192.168.30.1', mask: '255.255.255.0', description: 'LAN SERVEURS', aclOut: 'ERP-GUARD' },
        ],
        [],
        'R1',
        [
          {
            name: 'ERP-GUARD',
            type: 'extended',
            entries: [
              {
                seq: 10,
                action: 'permit',
                protocol: 'ip',
                source: { kind: 'host', ip: '192.168.20.5' },
                dest: { kind: 'host', ip: '192.168.30.10' },
              },
              {
                seq: 20,
                action: 'deny',
                protocol: 'ip',
                source: { kind: 'wildcard', ip: '192.168.20.0', wildcard: '0.0.0.255' },
                dest: { kind: 'host', ip: '192.168.30.10' },
              },
              {
                seq: 30,
                action: 'permit',
                protocol: 'ip',
                source: { kind: 'any' },
                dest: { kind: 'any' },
              },
            ],
          },
        ],
      ),
      makeSwitch('SW2', 580, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'Serveur ERP' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'Serveur web' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      host('PC-ADMIN', 'PC-ADMIN', 88, 64, '192.168.20.5', '192.168.20.1'),
      host('PC-COMPTA', 'PC-COMPTA', 88, 234, '192.168.20.20', '192.168.20.1'),
      host('SRV-ERP', 'SRV-ERP', 728, 64, '192.168.30.10', '192.168.30.1', 'server'),
      host('SRV-WEB', 'SRV-WEB', 728, 234, '192.168.30.20', '192.168.30.1', 'server'),
    ],
    [
      ['PC-ADMIN', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-COMPTA', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'SW2', 'Gi0/1'],
      ['SW2', 'Fa0/1', 'SRV-ERP', 'Fa0'],
      ['SW2', 'Fa0/2', 'SRV-WEB', 'Fa0'],
    ],
  ),
  objectives: [
    objective('acl-presente', "L'ACL étendue ERP-GUARD existe toujours sur R1.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ERP-GUARD');
      return Boolean(acl && acl.type === 'extended');
    }),
    objective('regle-retiree', "La règle qui refuse le réseau 192.168.20.0/24 vers l'ERP a été retirée.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ERP-GUARD');
      if (!acl) return false;
      return !acl.entries.some(
        (entry) =>
          entry.action === 'deny' &&
          entry.source.kind === 'wildcard' &&
          entry.source.ip === '192.168.20.0' &&
          entry.dest?.ip === '192.168.30.10',
      );
    }),
    objective('regle-admin', "La règle d'autorisation du poste administrateur vers l'ERP reste présente.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ERP-GUARD');
      return Boolean(
        acl?.entries.some(
          (entry) =>
            entry.action === 'permit' &&
            entry.source.kind === 'host' &&
            entry.source.ip === '192.168.20.5' &&
            entry.dest?.kind === 'host' &&
            entry.dest.ip === '192.168.30.10',
        ),
      );
    }),
    objective('acl-appliquee', "ERP-GUARD reste appliquée en sortie sur Gi0/1.", (state) => getIface(state, 'R1', 'Gi0/1')?.aclOut?.toLowerCase() === 'erp-guard'),
    objective('compta-erp', 'PC-COMPTA joint SRV-ERP.', (state) => pingWorks(state, 'PC-COMPTA', '192.168.30.10')),
    objective('compta-web', 'PC-COMPTA joint toujours SRV-WEB.', (state) => pingWorks(state, 'PC-COMPTA', '192.168.30.20')),
    objective('admin-erp', 'PC-ADMIN joint toujours SRV-ERP.', (state) => pingWorks(state, 'PC-ADMIN', '192.168.30.10')),
  ],
  hints: [
    "Sur R1, tapez enable puis show access-lists : identifiez les trois entrées numérotées 10, 20 et 30 de l'ACL ERP-GUARD.",
    "L'entrée 20 refuse tout le réseau 192.168.20.0/24 vers 192.168.30.10. L'entrée 10 autorise déjà le poste administrateur ; l'entrée 30 autorise le reste du trafic.",
    "Entrez dans l'ACL : configure terminal, ip access-list extended ERP-GUARD, puis supprimez l'entrée fautive par son numéro : no 20. Terminez par end.",
    "Vérifiez avec show access-lists, puis testez ping 192.168.30.10 depuis PC-COMPTA et PC-ADMIN. L'ACL doit rester appliquée sur Gi0/1.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'show access-lists',
        'configure terminal',
        'ip access-list extended ERP-GUARD',
        'no 20',
        'end',
        'show access-lists',
      ],
    },
    {
      device: 'PC-COMPTA',
      commands: ['ping 192.168.30.10', 'ping 192.168.30.20'],
    },
    {
      device: 'PC-ADMIN',
      commands: ['ping 192.168.30.10'],
    },
  ],
  addresses: [
    address('PC-ADMIN', 'Fa0', '192.168.20.5/24', 'Poste administration'),
    address('PC-COMPTA', 'Fa0', '192.168.20.20/24', 'Comptabilité'),
    address('R1', 'Gi0/0', '192.168.20.1/24', 'LAN COMPTA'),
    address('R1', 'Gi0/1', '192.168.30.1/24', 'LAN SERVEURS · ACL ERP-GUARD en sortie'),
    address('SRV-ERP', 'Fa0', '192.168.30.10/24', 'Serveur ERP'),
    address('SRV-WEB', 'Fa0', '192.168.30.20/24', 'Serveur web'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 820 300',
  nextTicketId: 'inc-1078-route-retour',
};

/* -------------------------------------------------------------------------- */
/*  INC-1078 — Le site de Lyon n'a plus de route de retour                    */
/* -------------------------------------------------------------------------- */

const ticketReturnRoute: Ticket = {
  id: 'inc-1078-route-retour',
  number: 'INC-1078',
  order: 5,
  title: "Le site de Lyon n'a plus de route de retour",
  tagline: 'La requête arrive à Lyon. La réponse reste sur place.',
  description:
    "Le nouvel intégrateur a remplacé le routeur du site de Lyon. Le siège joint le serveur de suivi, mais le serveur ne renvoie rien : le ping échoue alors que la requête atteint bien Lyon.",
  priority: 'Haute',
  category: 'Routage inter-sites',
  company: 'Transports Volta',
  service: 'Logistique · Site de Lyon',
  requester: 'Thomas Gérard — Responsable exploitation',
  impact: 'Le suivi des expéditions est indisponible depuis le siège.',
  difficulty: 'Avancé',
  duration: '15 min',
  topics: ['Dépannage', 'Routage IP', 'Route statique', 'Retour'],
  initial: buildNetwork(
    [
      makeRouter(
        'R1',
        270,
        130,
        [
          { name: 'Gi0/0', ip: '10.10.0.1', mask: '255.255.255.0', description: 'LAN du siège' },
          { name: 'Gi0/1', ip: '172.16.0.1', mask: '255.255.255.252', description: 'WAN vers Lyon' },
        ],
        [{ network: '10.20.0.0', mask: '255.255.255.0', nextHop: '172.16.0.2' }],
      ),
      makeRouter(
        'R2',
        470,
        130,
        [
          { name: 'Gi0/0', ip: '10.20.0.1', mask: '255.255.255.0', description: 'LAN de Lyon' },
          { name: 'Gi0/1', ip: '172.16.0.2', mask: '255.255.255.252', description: 'WAN vers le siège' },
        ],
        [],
        'R2-LYON',
      ),
      host('PC-SIEGE', 'PC-SIEGE', 80, 130, '10.10.0.10', '10.10.0.1'),
      host('SRV-LYON', 'SRV-LYON', 640, 130, '10.20.0.10', '10.20.0.1', 'server'),
    ],
    [
      ['PC-SIEGE', 'Fa0', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'SRV-LYON', 'Fa0'],
    ],
  ),
  objectives: [
    objective('route-lyon', 'Le routeur de Lyon possède une route vers 10.10.0.0/24 via 172.16.0.1.', (state) =>
      Boolean(state.devices.R2?.routes?.some((route) => route.network === '10.10.0.0' && route.mask === '255.255.255.0' && route.nextHop === '172.16.0.1')),
    ),
    objective('ping-siege-lyon', 'PC-SIEGE joint SRV-LYON.', (state) => pingWorks(state, 'PC-SIEGE', '10.20.0.10')),
    objective('ping-lyon-siege', 'SRV-LYON joint PC-SIEGE.', (state) => pingWorks(state, 'SRV-LYON', '10.10.0.10')),
    objective('route-siege', 'La route du siège vers 10.20.0.0/24 reste en place.', (state) =>
      Boolean(state.devices.R1?.routes?.some((route) => route.network === '10.20.0.0' && route.mask === '255.255.255.0' && route.nextHop === '172.16.0.2')),
    ),
  ],
  hints: [
    "Depuis PC-SIEGE, ping 10.20.0.10 échoue alors que la requête atteint Lyon : le problème est sur le chemin du retour.",
    "Sur R2-LYON, tapez enable puis show ip route. Le routeur ne connaît que 10.20.0.0/24 et 172.16.0.0/30 : il ne sait pas renvoyer les paquets vers 10.10.0.0/24.",
    "Configurez la route de retour sur R2-LYON : ip route 10.10.0.0 255.255.255.0 172.16.0.1 (172.16.0.1 est l'interface WAN de R1).",
    "Vérifiez avec show ip route sur R2-LYON, puis testez ping 10.20.0.10 depuis PC-SIEGE.",
  ],
  solution: [
    {
      device: 'R2',
      commands: [
        'enable',
        'configure terminal',
        'ip route 10.10.0.0 255.255.255.0 172.16.0.1',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'PC-SIEGE',
      commands: ['ping 10.20.0.10'],
    },
  ],
  addresses: [
    address('PC-SIEGE', 'Fa0', '10.10.0.10/24', 'Passerelle 10.10.0.1'),
    address('R1', 'Gi0/0', '10.10.0.1/24', 'LAN du siège'),
    address('R1', 'Gi0/1', '172.16.0.1/30', 'WAN'),
    address('R2-LYON', 'Gi0/1', '172.16.0.2/30', 'WAN'),
    address('R2-LYON', 'Gi0/0', '10.20.0.1/24', 'LAN de Lyon'),
    address('SRV-LYON', 'Fa0', '10.20.0.10/24', 'Passerelle 10.20.0.1'),
  ],
  defaultDeviceId: 'R2',
  viewBox: '0 0 720 240',
  nextTicketId: 'inc-1084-masque',
};

/* -------------------------------------------------------------------------- */
/*  INC-1084 — Le routeur envoie les réponses dans le vide                    */
/* -------------------------------------------------------------------------- */

const ticketMask: Ticket = {
  id: 'inc-1084-masque',
  number: 'INC-1084',
  order: 6,
  title: 'Le routeur envoie les réponses dans le vide',
  tagline: 'Un masque trop court isole la moitié du plateau.',
  description:
    "Les postes historiques du siège joignent le serveur comptable du site distant, mais les postes du nouveau plateau (192.168.40.180 à .220) n'y arrivent plus. Le firewall n'a rien changé ; le routeur R1 a été reconfiguré hier.",
  priority: 'Moyenne',
  category: 'Routage / Adressage',
  company: 'Cabinet Lumen',
  service: 'Direction · Nouveau plateau',
  requester: 'Élodie Payet — Office manager',
  impact: 'Le nouveau plateau ne peut plus consulter les dossiers comptables hébergés sur le second site.',
  difficulty: 'Avancé',
  duration: '20 min',
  topics: ['Dépannage', 'Masque', 'Routage IP', 'Interfaces'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 236, 150, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-SECRETARIAT' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'PC-PLATEAU' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter(
        'R1',
        396,
        150,
        [
          { name: 'Gi0/0', ip: '192.168.40.1', mask: '255.255.255.128', description: 'LAN siège' },
          { name: 'Gi0/1', ip: '10.40.0.1', mask: '255.255.255.252', description: 'WAN vers R2' },
        ],
        [{ network: '192.168.60.0', mask: '255.255.255.0', nextHop: '10.40.0.2' }],
      ),
      makeRouter(
        'R2',
        556,
        150,
        [
          { name: 'Gi0/0', ip: '192.168.60.1', mask: '255.255.255.0', description: 'LAN serveurs' },
          { name: 'Gi0/1', ip: '10.40.0.2', mask: '255.255.255.252', description: 'WAN vers R1' },
        ],
        [{ network: '192.168.40.0', mask: '255.255.255.0', nextHop: '10.40.0.1' }],
      ),
      host('PC-SECRETARIAT', 'PC-SECRETARIAT', 78, 64, '192.168.40.10', '192.168.40.1'),
      host('PC-PLATEAU', 'PC-PLATEAU', 78, 236, '192.168.40.200', '192.168.40.1'),
      host('SRV-COMPTA', 'SRV-COMPTA', 684, 150, '192.168.60.10', '192.168.60.1', 'server'),
    ],
    [
      ['PC-SECRETARIAT', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-PLATEAU', 'Fa0', 'SW1', 'Fa0/2'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'R2', 'Gi0/1'],
      ['R2', 'Gi0/0', 'SRV-COMPTA', 'Fa0'],
    ],
  ),
  objectives: [
    objective('masque-corrige', "Gi0/0 de R1 porte 192.168.40.1 avec le masque 255.255.255.0.", (state) => {
      const iface = getIface(state, 'R1', 'Gi0/0');
      return iface?.ip === '192.168.40.1' && iface.mask === '255.255.255.0';
    }),
    objective('ping-plateau', 'PC-PLATEAU (192.168.40.200) joint SRV-COMPTA.', (state) => pingWorks(state, 'PC-PLATEAU', '192.168.60.10')),
    objective('ping-secretariat', 'PC-SECRETARIAT joint toujours SRV-COMPTA.', (state) => pingWorks(state, 'PC-SECRETARIAT', '192.168.60.10')),
    objective('route-intacte', 'La route de R1 vers 192.168.60.0/24 et le WAN restent en place.', (state) => {
      const wan = getIface(state, 'R1', 'Gi0/1');
      return Boolean(wan && !wan.shutdown && state.devices.R1?.routes?.some((route) => route.network === '192.168.60.0' && route.mask === '255.255.255.0' && route.nextHop === '10.40.0.2'));
    }),
  ],
  hints: [
    "Sur R1, tapez enable, show ip interface brief puis show running-config : le masque de Gi0/0 est 255.255.255.128, soit un /25.",
    "Un /25 s'arrête à 192.168.40.127. PC-PLATEAU (192.168.40.200) est en dehors : quand R1 veut lui répondre, il ne trouve aucune route connectée.",
    "Sur R1 : configure terminal, interface gi0/0, puis ip address 192.168.40.1 255.255.255.0. Terminez par end.",
    "Vérifiez avec show ip interface brief, testez ping 192.168.60.10 depuis PC-PLATEAU et depuis PC-SECRETARIAT.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'configure terminal',
        'interface gi0/0',
        'ip address 192.168.40.1 255.255.255.0',
        'end',
        'show ip interface brief',
      ],
    },
    {
      device: 'PC-PLATEAU',
      commands: ['ping 192.168.60.10'],
    },
    {
      device: 'PC-SECRETARIAT',
      commands: ['ping 192.168.60.10'],
    },
  ],
  addresses: [
    address('PC-SECRETARIAT', 'Fa0', '192.168.40.10/24', 'Passerelle 192.168.40.1'),
    address('PC-PLATEAU', 'Fa0', '192.168.40.200/24', 'Passerelle 192.168.40.1'),
    address('R1', 'Gi0/0', '192.168.40.1/25 (à corriger)', 'LAN siège'),
    address('R1', 'Gi0/1', '10.40.0.1/30', 'WAN'),
    address('R2', 'Gi0/1', '10.40.0.2/30', 'WAN'),
    address('R2', 'Gi0/0', '192.168.60.1/24', 'LAN serveurs'),
    address('SRV-COMPTA', 'Fa0', '192.168.60.10/24', 'Serveur comptable'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 760 300',
};

/* -------------------------------------------------------------------------- */
/*  INC-1091 — L'imprimante de la scolarité a disparu du réseau               */
/* -------------------------------------------------------------------------- */

const ticketPrinterVlan: Ticket = {
  id: 'inc-1091-imprimante-vlan',
  number: 'INC-1091',
  order: 7,
  title: "L'imprimante de la scolarité a disparu du réseau",
  tagline: "Déplacée pendant les travaux, elle a atterri dans le mauvais VLAN.",
  description:
    "L'imprimante réseau de la scolarité a été débranchée puis rebranchée sur le port Fa0/3 du commutateur SW1 après le déplacement du bureau. Les postes du secrétariat la voient encore dans leur liste, mais impossible d'imprimer : elle n'a plus accès au serveur d'impression. Le technicien qui a rebranché le câble n'a touché ni au serveur ni au VLAN 30.",
  priority: 'Haute',
  category: 'Commutation / VLAN',
  company: 'Lycée Victor-Hugo',
  service: 'Scolarité · Bureau 104',
  requester: 'Sophie Marchand — Secrétariat',
  impact: "Aucun bulletin ne peut être imprimé : les conseils de classe commencent dans deux heures.",
  difficulty: 'Débutant',
  duration: '12 min',
  topics: ['Dépannage', 'VLAN', 'Port access', 'show vlan brief'],
  initial: buildNetwork(
    [
      makeSwitch(
        'SW1',
        330,
        150,
        [
          { id: 1, name: 'default' },
          { id: 10, name: 'BUREAU' },
          { id: 30, name: 'SCOLAIRE' },
        ],
        [
          { name: 'Fa0/1', mode: 'access', accessVlan: 10, description: 'Poste secrétariat' },
          { name: 'Fa0/2', mode: 'access', accessVlan: 30, description: 'Serveur impression' },
          { name: 'Fa0/3', mode: 'access', accessVlan: 1, description: 'Imprimante scolarité' },
        ],
      ),
      host('PC-SECRETARIAT', 'PC-SECRETARIAT', 88, 64, '10.10.10.10'),
      host('SRV-IMPRESSION', 'SRV-IMPRESSION', 600, 64, '10.10.30.30', undefined, 'server'),
      host('IMPRIMANTE', 'IMPRIMANTE', 600, 236, '10.10.30.20', undefined, 'server'),
    ],
    [
      ['PC-SECRETARIAT', 'Fa0', 'SW1', 'Fa0/1'],
      ['SRV-IMPRESSION', 'Fa0', 'SW1', 'Fa0/2'],
      ['IMPRIMANTE', 'Fa0', 'SW1', 'Fa0/3'],
    ],
  ),
  objectives: [
    objective('port-vlan', 'Fa0/3 de SW1 est en mode access dans le VLAN 30.', (state) => isAccessInVlan(state, 'SW1', 'Fa0/3', 30)),
    objective('imprimante-serveur', "L'IMPRIMANTE joint SRV-IMPRESSION (10.10.30.30).", (state) => pingWorks(state, 'IMPRIMANTE', '10.10.30.30')),
    objective('serveur-imprimante', 'SRV-IMPRESSION joint l’IMPRIMANTE (10.10.30.20).', (state) => pingWorks(state, 'SRV-IMPRESSION', '10.10.30.20')),
    objective('bureau-intact', 'Fa0/1 du poste secrétariat reste dans le VLAN 10.', (state) => isAccessInVlan(state, 'SW1', 'Fa0/1', 10)),
  ],
  hints: [
    "Sur SW1 : enable, puis show vlan brief. Regardez à quel VLAN appartient Fa0/3 par rapport à Fa0/2.",
    "Fa0/3 est resté dans le VLAN 1 (default) : l'imprimante est isolée du serveur d'impression qui est dans le VLAN 30.",
    "Passez en configuration : configure terminal, interface fa0/3, puis switchport access vlan 30. Terminez par end.",
    "Vérifiez avec show vlan brief, puis testez ping 10.10.30.30 depuis IMPRIMANTE et ping 10.10.30.20 depuis SRV-IMPRESSION.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'show vlan brief',
        'configure terminal',
        'interface fa0/3',
        'switchport access vlan 30',
        'end',
        'show vlan brief',
      ],
    },
    {
      device: 'IMPRIMANTE',
      commands: ['ping 10.10.30.30'],
    },
    {
      device: 'SRV-IMPRESSION',
      commands: ['ping 10.10.30.20'],
    },
  ],
  addresses: [
    address('PC-SECRETARIAT', 'Fa0', '10.10.10.10/24', 'VLAN 10 — BUREAU'),
    address('SRV-IMPRESSION', 'Fa0', '10.10.30.30/24', 'VLAN 30 — SCOLAIRE'),
    address('IMPRIMANTE', 'Fa0', '10.10.30.20/24', 'VLAN 30 — SCOLAIRE (port Fa0/3 à corriger)'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
  nextTicketId: 'inc-1095-acl-ecole',
};

/* -------------------------------------------------------------------------- */
/*  INC-1095 — L'ACL du portail bloque les élèves                            */
/* -------------------------------------------------------------------------- */

const ticketAclStudents: Ticket = {
  id: 'inc-1095-acl-ecole',
  number: 'INC-1095',
  order: 8,
  title: "L'ACL du portail bloque les élèves",
  tagline: 'Un refus implicite oublié coupe tout le monde sauf l’administration.',
  description:
    "Après l'ajout d'une règle pour bloquer un poste élève qui perturbait le portail, l'ACL ACCES-PORTAIL a été enregistrée telle quelle. Résultat : seul le poste d'administration accède encore au portail, tous les autres élèves sont refusés. Le poste fautif doit rester bloqué, mais les autres doivent retrouver l'accès.",
  priority: 'Critique',
  category: 'Sécurité / Filtrage',
  company: 'Collège Montaigne',
  service: 'Vie scolaire · Salle informatique',
  requester: 'Karim Benali — Professeur de technologie',
  impact: "Deux classes ne peuvent plus accéder au portail de ressources pendant l'heure de cours.",
  difficulty: 'Intermédiaire',
  duration: '15 min',
  topics: ['Dépannage', 'ACL étendue', 'Refus implicite'],
  initial: buildNetwork(
    [
      makeSwitch('SW1', 240, 149, [{ id: 1, name: 'default' }], [
        { name: 'Fa0/1', mode: 'access', accessVlan: 1, description: 'PC-ADMIN' },
        { name: 'Fa0/2', mode: 'access', accessVlan: 1, description: 'PC-ELEVE' },
        { name: 'Fa0/3', mode: 'access', accessVlan: 1, description: 'PC-PIE' },
        { name: 'Gi0/1', mode: 'access', accessVlan: 1, description: 'Lien vers R1' },
      ]),
      makeRouter(
        'R1',
        430,
        149,
        [
          { name: 'Gi0/0', ip: '192.168.30.1', mask: '255.255.255.0', description: 'LAN ÉLÈVES' },
          { name: 'Gi0/1', ip: '172.16.10.1', mask: '255.255.255.0', description: 'LAN PORTAIL', aclOut: 'ACCES-PORTAIL' },
        ],
        [],
        'R1',
        [
          {
            name: 'ACCES-PORTAIL',
            type: 'extended',
            entries: [
              {
                seq: 10,
                action: 'permit',
                protocol: 'ip',
                source: { kind: 'host', ip: '192.168.30.5' },
                dest: { kind: 'host', ip: '172.16.10.10' },
              },
              {
                seq: 20,
                action: 'deny',
                protocol: 'ip',
                source: { kind: 'host', ip: '192.168.30.66' },
                dest: { kind: 'host', ip: '172.16.10.10' },
              },
            ],
          },
        ],
      ),
      host('PC-ADMIN', 'PC-ADMIN', 88, 52, '192.168.30.5', '192.168.30.1'),
      host('PC-ELEVE', 'PC-ELEVE', 88, 149, '192.168.30.20', '192.168.30.1'),
      host('PC-PIE', 'PC-PIE', 88, 246, '192.168.30.66', '192.168.30.1'),
      host('SRV-PORTAIL', 'SRV-PORTAIL', 690, 149, '172.16.10.10', '172.16.10.1', 'server'),
    ],
    [
      ['PC-ADMIN', 'Fa0', 'SW1', 'Fa0/1'],
      ['PC-ELEVE', 'Fa0', 'SW1', 'Fa0/2'],
      ['PC-PIE', 'Fa0', 'SW1', 'Fa0/3'],
      ['SW1', 'Gi0/1', 'R1', 'Gi0/0'],
      ['R1', 'Gi0/1', 'SRV-PORTAIL', 'Fa0'],
    ],
  ),
  objectives: [
    objective('acl-presente', "L'ACL étendue ACCES-PORTAIL existe toujours sur R1.", (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-PORTAIL');
      return Boolean(acl && acl.type === 'extended');
    }),
    objective('pie-bloque-regle', 'Le poste pie 192.168.30.66 reste explicitement refusé vers le portail.', (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-PORTAIL');
      return Boolean(
        acl?.entries.some(
          (entry) =>
            entry.action === 'deny' &&
            entry.source.kind === 'host' &&
            entry.source.ip === '192.168.30.66' &&
            entry.dest?.kind === 'host' &&
            entry.dest.ip === '172.16.10.10',
        ),
      );
    }),
    objective('permit-any', "L'ACL autorise de nouveau le reste du trafic (permit ip any any).", (state) => {
      const acl = findAccessList(state.devices.R1, 'ACCES-PORTAIL');
      const entries = acl?.entries ?? [];
      const denyIndex = entries.findIndex((entry) => entry.action === 'deny' && entry.source.ip === '192.168.30.66');
      const anyIndex = entries.findIndex(
        (entry) => entry.action === 'permit' && entry.protocol === 'ip' && entry.source.kind === 'any' && entry.dest?.kind === 'any',
      );
      return anyIndex >= 0 && (denyIndex < 0 || anyIndex > denyIndex);
    }),
    objective('acl-appliquee', "ACCES-PORTAIL reste appliquée en sortie sur Gi0/1.", (state) => getIface(state, 'R1', 'Gi0/1')?.aclOut?.toLowerCase() === 'acces-portail'),
    objective('eleve-portail', 'PC-ELEVE joint SRV-PORTAIL.', (state) => pingWorks(state, 'PC-ELEVE', '172.16.10.10')),
    objective('admin-portail', 'PC-ADMIN joint toujours SRV-PORTAIL.', (state) => pingWorks(state, 'PC-ADMIN', '172.16.10.10')),
    objective('pie-bloque', 'PC-PIE reste bloqué vers SRV-PORTAIL par l’ACL.', (state) => {
      const result = testPing(state, 'PC-PIE', '172.16.10.10');
      return !result.ok && result.reasonCode === 'acl';
    }),
  ],
  hints: [
    "Sur R1 : enable, puis show access-lists. L'ACL ACCES-PORTAIL contient seulement deux entrées : permit pour 192.168.30.5 et deny pour 192.168.30.66.",
    "Toute ACL se termine par un refus implicite : comme rien n'autorise le reste, PC-ELEVE est refusé lui aussi.",
    "Entrez dans l'ACL : configure terminal, ip access-list extended ACCES-PORTAIL, puis ajoutez permit ip any any. Terminez par end.",
    "Vérifiez avec show access-lists, puis testez ping 172.16.10.10 depuis PC-ELEVE, PC-ADMIN et PC-PIE.",
  ],
  solution: [
    {
      device: 'R1',
      commands: [
        'enable',
        'show access-lists',
        'configure terminal',
        'ip access-list extended ACCES-PORTAIL',
        'permit ip any any',
        'end',
        'show access-lists',
      ],
    },
    {
      device: 'PC-ELEVE',
      commands: ['ping 172.16.10.10'],
    },
    {
      device: 'PC-PIE',
      commands: ['ping 172.16.10.10'],
    },
  ],
  addresses: [
    address('PC-ADMIN', 'Fa0', '192.168.30.5/24', 'Administration'),
    address('PC-ELEVE', 'Fa0', '192.168.30.20/24', 'Élèves'),
    address('PC-PIE', 'Fa0', '192.168.30.66/24', 'Poste à bloquer'),
    address('R1', 'Gi0/0', '192.168.30.1/24', 'Passerelle LAN ÉLÈVES'),
    address('R1', 'Gi0/1', '172.16.10.1/24', 'Passerelle LAN PORTAIL'),
    address('SRV-PORTAIL', 'Fa0', '172.16.10.10/24', 'Serveur du portail'),
  ],
  defaultDeviceId: 'R1',
  viewBox: '0 0 780 300',
  nextTicketId: 'inc-1102-route-defaut',
};

/* -------------------------------------------------------------------------- */
/*  INC-1102 — Le nouveau site n'a plus Internet                              */
/* -------------------------------------------------------------------------- */

const ticketBranchInternet: Ticket = {
  id: 'inc-1102-route-defaut',
  number: 'INC-1102',
  order: 9,
  title: "Le nouveau site n'a plus Internet",
  tagline: 'Le routeur de l’annexe connaît son LAN, mais pas la route de sortie.',
  description:
    "La nouvelle annexe de la mairie vient d'être raccordée au siège par une liaison WAN dédiée. Les postes de l'annexe joignent le routeur local et le siège, mais impossible d'atteindre le portail hébergé chez le fournisseur (203.0.113.10). Le routeur du siège est prêt et connaît déjà le retour vers l'annexe ; le routeur de l'annexe, lui, n'a jamais reçu de route par défaut.",
  priority: 'Haute',
  category: 'Routage / Accès Internet',
  company: 'Mairie de Saint-Rémy',
  service: 'Annexe · Service urbanisme',
  requester: 'Paul Ferrand — Responsable des services techniques',
  impact: "Les demandes de permis ne peuvent plus être déposées en ligne depuis l'annexe.",
  difficulty: 'Intermédiaire',
  duration: '15 min',
  topics: ['Dépannage', 'Route par défaut', 'Routage statique'],
  initial: buildNetwork(
    [
      makeRouter(
        'R1',
        400,
        150,
        [
          { name: 'Gi0/0', ip: '203.0.113.1', mask: '255.255.255.0', description: 'LAN fournisseur' },
          { name: 'Gi0/1', ip: '10.20.0.1', mask: '255.255.255.252', description: 'WAN vers annexe' },
        ],
        [{ network: '192.168.50.0', mask: '255.255.255.0', nextHop: '10.20.0.2' }],
      ),
      makeRouter('R2', 220, 150, [
        { name: 'Gi0/0', ip: '192.168.50.1', mask: '255.255.255.0', description: 'LAN annexe' },
        { name: 'Gi0/1', ip: '10.20.0.2', mask: '255.255.255.252', description: 'WAN vers siège' },
      ]),
      host('PC-ANNEXE', 'PC-ANNEXE', 70, 150, '192.168.50.10', '192.168.50.1'),
      host('SRV-PORTAIL', 'SRV-PORTAIL', 66, 280, '203.0.113.10', '203.0.113.1', 'server'),
    ],
    [
      ['PC-ANNEXE', 'Fa0', 'R2', 'Gi0/0'],
      ['R2', 'Gi0/1', 'R1', 'Gi0/1'],
      ['R1', 'Gi0/0', 'SRV-PORTAIL', 'Fa0'],
    ],
  ),
  objectives: [
    objective('route-defaut', 'R2 possède une route par défaut vers 10.20.0.1.', (state) =>
      Boolean(
        state.devices.R2?.routes?.some((route) => route.network === '0.0.0.0' && route.mask === '0.0.0.0' && route.nextHop === '10.20.0.1'),
      ),
    ),
    objective('annexe-portail', 'PC-ANNEXE joint SRV-PORTAIL (203.0.113.10).', (state) => pingWorks(state, 'PC-ANNEXE', '203.0.113.10')),
    objective('portail-annexe', 'SRV-PORTAIL joint PC-ANNEXE (192.168.50.10).', (state) => pingWorks(state, 'SRV-PORTAIL', '192.168.50.10')),
    objective('wan-intact', 'Le WAN de R2 (Gi0/1, 10.20.0.2/30) reste actif.', (state) => {
      const iface = getIface(state, 'R2', 'Gi0/1');
      return Boolean(iface && !iface.shutdown && iface.ip === '10.20.0.2' && iface.mask === '255.255.255.252');
    }),
    objective('retour-intact', 'R1 garde sa route de retour vers 192.168.50.0/24.', (state) =>
      Boolean(
        state.devices.R1?.routes?.some((route) => route.network === '192.168.50.0' && route.mask === '255.255.255.0' && route.nextHop === '10.20.0.2'),
      ),
    ),
  ],
  hints: [
    "Sur R2 : enable, show ip route. Seul le réseau 192.168.50.0/24 apparaît en C (connecté) : aucune route ne mène vers Internet.",
    "Vérifiez aussi show ip interface brief : le WAN Gi0/1 (10.20.0.2/30) est bien actif. Le problème est uniquement la route.",
    "Ajoutez la route par défaut : configure terminal, ip route 0.0.0.0 0.0.0.0 10.20.0.1, puis end.",
    "Vérifiez avec show ip route (une route S* 0.0.0.0/0 doit apparaître), puis testez ping 203.0.113.10 depuis PC-ANNEXE et ping 192.168.50.10 depuis SRV-PORTAIL.",
  ],
  solution: [
    {
      device: 'R2',
      commands: [
        'enable',
        'show ip route',
        'configure terminal',
        'ip route 0.0.0.0 0.0.0.0 10.20.0.1',
        'end',
        'show ip route',
      ],
    },
    {
      device: 'PC-ANNEXE',
      commands: ['ping 203.0.113.10'],
    },
    {
      device: 'SRV-PORTAIL',
      commands: ['ping 192.168.50.10'],
    },
  ],
  addresses: [
    address('PC-ANNEXE', 'Fa0', '192.168.50.10/24', 'Passerelle 192.168.50.1'),
    address('R2', 'Gi0/0', '192.168.50.1/24', 'LAN annexe'),
    address('R2', 'Gi0/1', '10.20.0.2/30', 'WAN vers siège'),
    address('R1', 'Gi0/1', '10.20.0.1/30', 'WAN vers annexe'),
    address('R1', 'Gi0/0', '203.0.113.1/24', 'LAN fournisseur'),
    address('SRV-PORTAIL', 'Fa0', '203.0.113.10/24', 'Passerelle 203.0.113.1'),
  ],
  defaultDeviceId: 'R2',
  viewBox: '0 0 720 360',
  nextTicketId: 'inc-1108-err-disabled',
};

/* -------------------------------------------------------------------------- */
/*  INC-1108 — Le poste de direction est bloqué après son remplacement       */
/* -------------------------------------------------------------------------- */

const ticketErrDisabled: Ticket = {
  id: 'inc-1108-err-disabled',
  number: 'INC-1108',
  order: 10,
  title: 'Le poste de la direction est bloqué depuis son remplacement',
  tagline: "Le port-security a appris l'ancienne MAC et coupé le port.",
  description:
    "Le poste de la direction a été remplacé hier soir par un modèle neuf. Ce matin, impossible d'accéder au serveur de direction ni d'imprimer. Le port Fa0/1 du commutateur SW1 affiche un état étrange dans show interfaces status. La protection des ports est active sur ce port : elle a été configurée pour l'ancien poste.",
  priority: 'Haute',
  category: 'Sécurité / Port-security',
  company: 'École Sainte-Claire',
  service: 'Direction',
  requester: 'Hélène Dubreuil — Directrice',
  impact: "La direction ne peut plus accéder au serveur administratif ni à la comptabilité.",
  difficulty: 'Intermédiaire',
  duration: '15 min',
  topics: ['Dépannage', 'Port-security', 'err-disabled'],
  initial: buildNetwork(
    [
      makeSwitch(
        'SW1',
        330,
        150,
        [
          { id: 1, name: 'default' },
          { id: 20, name: 'DIRECTION' },
        ],
        [
          {
            name: 'Fa0/1',
            mode: 'access',
            accessVlan: 20,
            description: 'Poste direction (remplacé)',
            errDisabled: true,
            portSecurity: {
              enabled: true,
              max: 1,
              violation: 'shutdown',
              sticky: true,
              macs: ['0000.1111.2222'],
              violations: 1,
            },
          },
          { name: 'Fa0/2', mode: 'access', accessVlan: 20, description: 'Serveur direction' },
        ],
      ),
      host('PC-DIRECTION', 'PC-DIRECTION', 88, 150, '192.168.20.10'),
      host('SRV-DIRECTION', 'SRV-DIRECTION', 600, 150, '192.168.20.20', undefined, 'server'),
    ],
    [
      ['PC-DIRECTION', 'Fa0', 'SW1', 'Fa0/1'],
      ['SRV-DIRECTION', 'Fa0', 'SW1', 'Fa0/2'],
    ],
  ),
  objectives: [
    objective('port-up', 'Fa0/1 de SW1 est de nouveau actif (ni shutdown, ni err-disabled).', (state) => portUp(state, 'SW1', 'Fa0/1')),
    objective('port-security-garde', 'Le port-security reste actif sur Fa0/1 (maximum 1, violation shutdown).', (state) => {
      const ps = getIface(state, 'SW1', 'Fa0/1')?.portSecurity;
      return Boolean(ps?.enabled && ps.max === 1 && ps.violation === 'shutdown');
    }),
    objective('mac-apprise', 'Le port a appris une seule MAC (celle du nouveau poste).', (state) => {
      const ps = getIface(state, 'SW1', 'Fa0/1')?.portSecurity;
      return Boolean(ps && ps.macs.length === 1 && ps.macs[0] !== '0000.1111.2222');
    }),
    objective('poste-serveur', 'PC-DIRECTION joint SRV-DIRECTION (192.168.20.20).', (state) => pingWorks(state, 'PC-DIRECTION', '192.168.20.20')),
    objective('serveur-poste', 'SRV-DIRECTION joint PC-DIRECTION (192.168.20.10).', (state) => pingWorks(state, 'SRV-DIRECTION', '192.168.20.10')),
  ],
  hints: [
    "Sur SW1 : enable, puis show interfaces status (Fa0/1 est « err-disabled ») et show port-security interface fa0/1.",
    "Le port a appris l'ancienne MAC 0000.1111.2222 du poste remplacé. La violation « shutdown » a coupé le port : il faut effacer la MAC sticky.",
    "En mode privilégié : clear port-security sticky interface fa0/1. Puis configure terminal, interface fa0/1, shutdown, no shutdown, end.",
    "Vérifiez avec show port-security interface fa0/1 (une nouvelle MAC, Secure-up), puis ping 192.168.20.20 depuis PC-DIRECTION et ping 192.168.20.10 depuis SRV-DIRECTION.",
  ],
  solution: [
    {
      device: 'SW1',
      commands: [
        'enable',
        'show interfaces status',
        'show port-security interface fa0/1',
        'clear port-security sticky interface fa0/1',
        'configure terminal',
        'interface fa0/1',
        'shutdown',
        'no shutdown',
        'end',
        'show port-security interface fa0/1',
      ],
    },
    {
      device: 'PC-DIRECTION',
      commands: ['ping 192.168.20.20'],
    },
    {
      device: 'SRV-DIRECTION',
      commands: ['ping 192.168.20.10'],
    },
  ],
  addresses: [
    address('PC-DIRECTION', 'Fa0', '192.168.20.10/24', 'VLAN 20 — DIRECTION'),
    address('SRV-DIRECTION', 'Fa0', '192.168.20.20/24', 'VLAN 20 — DIRECTION'),
    address('SW1', 'Fa0/1', '—', 'Port-security : ancienne MAC sticky à effacer'),
  ],
  defaultDeviceId: 'SW1',
  viewBox: '0 0 720 300',
};

export const tickets: Ticket[] = [
  ticketMeetingRoom,
  ticketTrunkVlan,
  ticketPortSecurity,
  ticketAclErp,
  ticketReturnRoute,
  ticketMask,
  ticketPrinterVlan,
  ticketAclStudents,
  ticketBranchInternet,
  ticketErrDisabled,
];

export function getTicketById(id: string | undefined): Ticket | undefined {
  return tickets.find((ticket) => ticket.id === id);
}
