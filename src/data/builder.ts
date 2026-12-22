import type { Device, DeviceKind, InterfaceConfig, NetworkState, Objective } from '../types';
import { cloneState, hasStaticRoute, pingWorks } from '../lib/network';
import { getIface, hasNamedVlan, objective } from './builders';

export const BUILDER_VIEWBOX = '0 0 900 460';
export const BUILDER_STORAGE_KEY = 'netelier:builder:v1';

const KIND_PREFIX: Record<DeviceKind, string> = {
  pc: 'PC',
  server: 'SRV',
  switch: 'SW',
  router: 'R',
};

function defaultInterfaces(kind: DeviceKind): InterfaceConfig[] {
  if (kind === 'pc' || kind === 'server') {
    return [{ name: 'Fa0', mask: '255.255.255.0', description: kind === 'server' ? 'Carte réseau serveur' : 'Carte réseau' }];
  }
  if (kind === 'switch') {
    const ports: InterfaceConfig[] = [];
    for (let index = 1; index <= 8; index += 1) {
      ports.push({ name: `Fa0/${index}`, mode: 'access', accessVlan: 1, description: '' });
    }
    ports.push({ name: 'Gi0/1', mode: 'access', accessVlan: 1, description: '' });
    ports.push({ name: 'Gi0/2', mode: 'access', accessVlan: 1, description: '' });
    return ports;
  }
  return [
    { name: 'Gi0/0', shutdown: true, description: 'Interface 1' },
    { name: 'Gi0/1', shutdown: true, description: 'Interface 2' },
  ];
}

export function nextDeviceId(state: NetworkState, kind: DeviceKind): string {
  const prefix = KIND_PREFIX[kind];
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const id of Object.keys(state.devices)) {
    const match = id.match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}${max + 1}`;
}

function nextPosition(state: NetworkState): { x: number; y: number } {
  const index = Object.keys(state.devices).length;
  const columns = 4;
  const col = index % columns;
  const row = Math.floor(index / columns);
  return { x: 130 + col * 213, y: 96 + row * 131 };
}

export function addBuilderDevice(
  state: NetworkState,
  kind: DeviceKind,
): { state: NetworkState; device: Device } {
  const next = cloneState(state);
  const id = nextDeviceId(next, kind);
  const position = nextPosition(next);
  const device: Device = {
    id,
    name: id,
    hostname: id,
    kind,
    x: position.x,
    y: position.y,
    interfaces: defaultInterfaces(kind),
  };
  if (kind === 'switch') device.vlans = [{ id: 1, name: 'default' }];
  if (kind === 'router') device.routes = [];
  if (kind === 'pc' || kind === 'server') device.gateway = undefined;
  next.devices[id] = device;
  return { state: next, device };
}

export function removeBuilderDevice(state: NetworkState, deviceId: string): NetworkState {
  const next = cloneState(state);
  if (!next.devices[deviceId]) return next;
  for (const device of Object.values(next.devices)) {
    for (const iface of device.interfaces) {
      if (iface.link?.device === deviceId) delete iface.link;
    }
  }
  delete next.devices[deviceId];
  return next;
}

export function connectBuilderDevices(
  state: NetworkState,
  deviceA: string,
  ifaceA: string,
  deviceB: string,
  ifaceB: string,
): NetworkState {
  const next = cloneState(state);
  if (deviceA === deviceB) return next;
  const a = next.devices[deviceA];
  const b = next.devices[deviceB];
  const portA = a?.interfaces.find((iface) => iface.name === ifaceA);
  const portB = b?.interfaces.find((iface) => iface.name === ifaceB);
  if (!a || !b || !portA || !portB) return next;
  // Un port ne porte qu'un seul câble : on retire les anciens liens des deux ports choisis.
  for (const [device, iface] of [
    [a, portA],
    [b, portB],
  ] as const) {
    if (iface.link) {
      const peer = next.devices[iface.link.device];
      const peerIface = peer?.interfaces.find((item) => item.name === iface.link?.iface);
      if (peerIface) delete peerIface.link;
      delete iface.link;
    }
    void device;
  }
  portA.link = { device: deviceB, iface: ifaceB };
  portB.link = { device: deviceA, iface: ifaceA };
  return next;
}

export function disconnectBuilderIface(state: NetworkState, deviceId: string, ifaceName: string): NetworkState {
  const next = cloneState(state);
  const device = next.devices[deviceId];
  const iface = device?.interfaces.find((item) => item.name === ifaceName);
  if (!iface?.link) return next;
  const peer = next.devices[iface.link.device];
  const peerIface = peer?.interfaces.find((item) => item.name === iface.link?.iface);
  if (peerIface) delete peerIface.link;
  delete iface.link;
  return next;
}

export function builderLinks(state: NetworkState): { key: string; deviceA: string; ifaceA: string; deviceB: string; ifaceB: string }[] {
  const links: { key: string; deviceA: string; ifaceA: string; deviceB: string; ifaceB: string }[] = [];
  const seen = new Set<string>();
  for (const device of Object.values(state.devices)) {
    for (const iface of device.interfaces) {
      if (!iface.link) continue;
      const key = [`${device.id}:${iface.name}`, `${iface.link.device}:${iface.link.iface}`].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({
        key,
        deviceA: device.id,
        ifaceA: iface.name,
        deviceB: iface.link.device,
        ifaceB: iface.link.iface,
      });
    }
  }
  return links;
}

export interface BuilderScenario {
  id: string;
  title: string;
  tagline: string;
  brief: string;
  plan: { label: string; value: string }[];
  steps: string[];
  objectives: Objective[];
}

function hasHostAddress(
  state: NetworkState,
  deviceId: string,
  ip: string,
  mask: string,
  gateway?: string,
): boolean {
  const device = state.devices[deviceId];
  const iface = device?.interfaces[0];
  if (!device || !iface) return false;
  if (iface.ip !== ip || iface.mask !== mask) return false;
  if (gateway !== undefined && device.gateway !== gateway) return false;
  return true;
}

function routerUp(state: NetworkState, deviceId: string, ifaceName: string, ip: string, mask: string): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  return Boolean(iface && !iface.shutdown && iface.ip === ip && iface.mask === mask);
}

/* -------------------------------------------------------------------------- */
/*  Défi 1 — Réseau d'école (deux VLAN, un routeur)                           */
/* -------------------------------------------------------------------------- */

const scenarioSchool: BuilderScenario = {
  id: 'ecole',
  title: "Réseau d'école",
  tagline: 'Deux services (Administration et Élèves) sur un commutateur et un routeur, à construire de zéro.',
  brief:
    "Une école veut séparer son réseau en deux : l'administration (VLAN 10, 192.168.10.0/24) et les élèves (VLAN 20, 192.168.20.0/24). Vous partez d'un réseau vide. Ajoutez les équipements, câblez-les, créez les VLAN, adressez le routeur et les postes, puis vérifiez que tout le monde peut communiquer.",
  plan: [
    { label: 'VLAN 10 — ADMIN', value: '192.168.10.0/24 · passerelle 192.168.10.1 · PC1 192.168.10.10' },
    { label: 'VLAN 20 — ELEVES', value: '192.168.20.0/24 · passerelle 192.168.20.1 · PC2 192.168.20.10' },
    { label: 'R1 Gi0/0', value: '192.168.10.1/24 (vers SW1 Gi0/1)' },
    { label: 'R1 Gi0/1', value: '192.168.20.1/24 (vers SW1 Gi0/2)' },
  ],
  steps: [
    "Ajoutez dans l'ordre : 1 routeur (R1), 1 commutateur (SW1), puis 2 postes (PC1 et PC2).",
    "Câblez : PC1 Fa0 ↔ SW1 Fa0/1 ; PC2 Fa0 ↔ SW1 Fa0/2 ; SW1 Gi0/1 ↔ R1 Gi0/0 ; SW1 Gi0/2 ↔ R1 Gi0/1.",
    "Sur SW1 : enable, conf t ; créez vlan 10 (name ADMIN) et vlan 20 (name ELEVES).",
    "Toujours sur SW1 : interface fa0/1 → switchport access vlan 10 ; interface fa0/2 → switchport access vlan 20 ; interface gi0/1 → switchport access vlan 10 ; interface gi0/2 → switchport access vlan 20.",
    "Sur R1 : interface gi0/0 → ip address 192.168.10.1 255.255.255.0 puis no shutdown ; interface gi0/1 → ip address 192.168.20.1 255.255.255.0 puis no shutdown.",
    "Dans ce panneau, sélectionnez PC1 et donnez-lui 192.168.10.10 / 255.255.255.0 / passerelle 192.168.10.1. Faites de même pour PC2 : 192.168.20.10 / 255.255.255.0 / passerelle 192.168.20.1.",
    "Testez : depuis PC1, ping 192.168.20.10 ; depuis PC2, ping 192.168.10.10.",
  ],
  objectives: [
    objective('devices', 'Le réseau contient R1 (routeur), SW1 (commutateur), PC1 et PC2.', (state) =>
      state.devices.R1?.kind === 'router' &&
      state.devices.SW1?.kind === 'switch' &&
      state.devices.PC1?.kind === 'pc' &&
      state.devices.PC2?.kind === 'pc',
    ),
    objective('vlans', 'SW1 a les VLAN 10 ADMIN et 20 ELEVES.', (state) =>
      hasNamedVlan(state, 'SW1', 10, 'ADMIN') && hasNamedVlan(state, 'SW1', 20, 'ELEVES'),
    ),
    objective('ports-vlan', 'Les ports de SW1 sont dans le bon VLAN (Fa0/1 et Gi0/1 → 10, Fa0/2 et Gi0/2 → 20).', (state) => {
      const inVlan = (name: string, vlan: number) => {
        const iface = getIface(state, 'SW1', name);
        return Boolean(iface && iface.mode === 'access' && (iface.accessVlan ?? 1) === vlan);
      };
      return inVlan('Fa0/1', 10) && inVlan('Gi0/1', 10) && inVlan('Fa0/2', 20) && inVlan('Gi0/2', 20);
    }),
    objective('router', 'R1 a Gi0/0 = 192.168.10.1/24 et Gi0/1 = 192.168.20.1/24, actives.', (state) =>
      routerUp(state, 'R1', 'Gi0/0', '192.168.10.1', '255.255.255.0') &&
      routerUp(state, 'R1', 'Gi0/1', '192.168.20.1', '255.255.255.0'),
    ),
    objective('hosts', 'PC1 est en 192.168.10.10/24 et PC2 en 192.168.20.10/24, avec leurs passerelles.', (state) =>
      hasHostAddress(state, 'PC1', '192.168.10.10', '255.255.255.0', '192.168.10.1') &&
      hasHostAddress(state, 'PC2', '192.168.20.10', '255.255.255.0', '192.168.20.1'),
    ),
    objective('ping', 'PC1 joint PC2 et PC2 joint PC1.', (state) =>
      pingWorks(state, 'PC1', '192.168.20.10') && pingWorks(state, 'PC2', '192.168.10.10'),
    ),
  ],
};

/* -------------------------------------------------------------------------- */
/*  Défi 2 — PME : deux services isolés (VLAN sans routeur)                   */
/* -------------------------------------------------------------------------- */

const scenarioSme: BuilderScenario = {
  id: 'pme',
  title: 'PME : deux services isolés',
  tagline: "Un switch, deux VLAN, aucune communication entre le bureau et les serveurs.",
  brief:
    "Une PME veut isoler ses serveurs des postes de bureau. Tout passe par un seul commutateur, sans routeur : les deux postes du bureau doivent se joindre, mais ne doivent jamais atteindre le serveur. Construisez ce réseau de zéro.",
  plan: [
    { label: 'VLAN 10 — BUREAU', value: '192.168.10.0/24 · PC1 192.168.10.10 · PC2 192.168.10.11' },
    { label: 'VLAN 20 — SERVEURS', value: '192.168.20.0/24 · SRV1 192.168.20.10' },
    { label: 'Ports SW1', value: 'Fa0/1 et Fa0/2 → VLAN 10 · Fa0/3 → VLAN 20' },
  ],
  steps: [
    "Ajoutez dans l'ordre : 1 commutateur (SW1), 2 postes (PC1, PC2), puis 1 serveur (SRV1).",
    "Câblez : PC1 Fa0 ↔ SW1 Fa0/1 ; PC2 Fa0 ↔ SW1 Fa0/2 ; SRV1 Fa0 ↔ SW1 Fa0/3.",
    "Sur SW1 : créez vlan 10 (name BUREAU) et vlan 20 (name SERVEURS).",
    "Placez les ports : interface fa0/1 et fa0/2 → switchport access vlan 10 ; interface fa0/3 → switchport access vlan 20.",
    "Adressez les postes dans le panneau : PC1 192.168.10.10/24, PC2 192.168.10.11/24, SRV1 192.168.20.10/24 (pas de passerelle nécessaire).",
    "Testez : PC1 doit joindre PC2 (ping 192.168.10.11) mais pas SRV1 (ping 192.168.20.10 doit échouer).",
  ],
  objectives: [
    objective('devices', 'Le réseau contient SW1 (commutateur), PC1, PC2 et SRV1 (serveur).', (state) =>
      state.devices.SW1?.kind === 'switch' &&
      state.devices.PC1?.kind === 'pc' &&
      state.devices.PC2?.kind === 'pc' &&
      state.devices.SRV1?.kind === 'server',
    ),
    objective('vlans', 'SW1 a les VLAN 10 BUREAU et 20 SERVEURS.', (state) =>
      hasNamedVlan(state, 'SW1', 10, 'BUREAU') && hasNamedVlan(state, 'SW1', 20, 'SERVEURS'),
    ),
    objective('ports-vlan', 'Fa0/1 et Fa0/2 sont dans le VLAN 10 ; Fa0/3 est dans le VLAN 20.', (state) => {
      const inVlan = (name: string, vlan: number) => {
        const iface = getIface(state, 'SW1', name);
        return Boolean(iface && iface.mode === 'access' && (iface.accessVlan ?? 1) === vlan);
      };
      return inVlan('Fa0/1', 10) && inVlan('Fa0/2', 10) && inVlan('Fa0/3', 20);
    }),
    objective('hosts', 'PC1 = 192.168.10.10/24, PC2 = 192.168.10.11/24, SRV1 = 192.168.20.10/24.', (state) =>
      hasHostAddress(state, 'PC1', '192.168.10.10', '255.255.255.0') &&
      hasHostAddress(state, 'PC2', '192.168.10.11', '255.255.255.0') &&
      hasHostAddress(state, 'SRV1', '192.168.20.10', '255.255.255.0'),
    ),
    objective('bureau-ok', 'PC1 joint PC2 (192.168.10.11).', (state) => pingWorks(state, 'PC1', '192.168.10.11')),
    objective('serveurs-isoles', 'PC1 ne peut pas joindre SRV1 (192.168.20.10) : les VLAN sont isolés.', (state) =>
      !pingWorks(state, 'PC1', '192.168.20.10'),
    ),
  ],
};

/* -------------------------------------------------------------------------- */
/*  Défi 3 — Agence multi-sites (deux routeurs, WAN /30, routes statiques)    */
/* -------------------------------------------------------------------------- */

const scenarioAgency: BuilderScenario = {
  id: 'agence',
  title: 'Agence multi-sites',
  tagline: 'Deux sites, deux routeurs, un lien WAN en /30 et deux routes statiques.',
  brief:
    "Une agence a deux sites distants : le siège (192.168.10.0/24) et l'antenne (192.168.20.0/24), reliés par une liaison WAN 10.0.0.0/30. Construisez le réseau de zéro : ajoutez les routeurs et les postes, câblez, adressez, ajoutez les routes de retour, puis testez le ping dans les deux sens.",
  plan: [
    { label: 'Siège', value: '192.168.10.0/24 · R1 Gi0/0 192.168.10.1 · PC1 192.168.10.10 (passerelle .1)' },
    { label: 'Antenne', value: '192.168.20.0/24 · R2 Gi0/0 192.168.20.1 · PC2 192.168.20.10 (passerelle .1)' },
    { label: 'WAN', value: '10.0.0.0/30 · R1 Gi0/1 10.0.0.1 · R2 Gi0/1 10.0.0.2' },
    { label: 'Routes', value: 'R1 → 192.168.20.0/24 via 10.0.0.2 · R2 → 192.168.10.0/24 via 10.0.0.1' },
  ],
  steps: [
    "Ajoutez dans l'ordre : 2 routeurs (R1 puis R2), puis 2 postes (PC1 puis PC2).",
    "Câblez : PC1 Fa0 ↔ R1 Gi0/0 ; R1 Gi0/1 ↔ R2 Gi0/1 ; R2 Gi0/0 ↔ PC2 Fa0.",
    "Sur R1 : Gi0/0 → ip address 192.168.10.1 255.255.255.0 ; Gi0/1 → ip address 10.0.0.1 255.255.255.252 ; no shutdown sur les deux.",
    "Sur R2 : Gi0/0 → ip address 192.168.20.1 255.255.255.0 ; Gi0/1 → ip address 10.0.0.2 255.255.255.252 ; no shutdown sur les deux.",
    "Sur R1 : ip route 192.168.20.0 255.255.255.0 10.0.0.2. Sur R2 : ip route 192.168.10.0 255.255.255.0 10.0.0.1.",
    "Dans le panneau : PC1 192.168.10.10/24 passerelle 192.168.10.1 ; PC2 192.168.20.10/24 passerelle 192.168.20.1.",
    "Testez : PC1 → ping 192.168.20.10, puis PC2 → ping 192.168.10.10.",
  ],
  objectives: [
    objective('devices', 'Le réseau contient R1, R2 (routeurs), PC1 et PC2 (postes).', (state) =>
      state.devices.R1?.kind === 'router' &&
      state.devices.R2?.kind === 'router' &&
      state.devices.PC1?.kind === 'pc' &&
      state.devices.PC2?.kind === 'pc',
    ),
    objective('r1', 'R1 : Gi0/0 = 192.168.10.1/24 et Gi0/1 = 10.0.0.1/30, actives.', (state) =>
      routerUp(state, 'R1', 'Gi0/0', '192.168.10.1', '255.255.255.0') &&
      routerUp(state, 'R1', 'Gi0/1', '10.0.0.1', '255.255.255.252'),
    ),
    objective('r2', 'R2 : Gi0/0 = 192.168.20.1/24 et Gi0/1 = 10.0.0.2/30, actives.', (state) =>
      routerUp(state, 'R2', 'Gi0/0', '192.168.20.1', '255.255.255.0') &&
      routerUp(state, 'R2', 'Gi0/1', '10.0.0.2', '255.255.255.252'),
    ),
    objective('routes', 'R1 et R2 connaissent chacun la route vers le réseau de l’autre.', (state) =>
      hasStaticRoute(state, 'R1', '192.168.20.0', '255.255.255.0', '10.0.0.2') &&
      hasStaticRoute(state, 'R2', '192.168.10.0', '255.255.255.0', '10.0.0.1'),
    ),
    objective('hosts', 'PC1 est en 192.168.10.10/24 et PC2 en 192.168.20.10/24, avec leurs passerelles.', (state) =>
      hasHostAddress(state, 'PC1', '192.168.10.10', '255.255.255.0', '192.168.10.1') &&
      hasHostAddress(state, 'PC2', '192.168.20.10', '255.255.255.0', '192.168.20.1'),
    ),
    objective('ping', 'PC1 joint PC2 et PC2 joint PC1 (aller-retour complet).', (state) =>
      pingWorks(state, 'PC1', '192.168.20.10') && pingWorks(state, 'PC2', '192.168.10.10'),
    ),
  ],
};

export const builderScenarios: BuilderScenario[] = [scenarioSchool, scenarioSme, scenarioAgency];

export function getBuilderScenario(id: string | undefined): BuilderScenario | undefined {
  return builderScenarios.find((scenario) => scenario.id === id);
}

export function totalBuilderScenarios(): number {
  return builderScenarios.length;
}
