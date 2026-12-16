import type {
  AccessList,
  Device,
  InterfaceConfig,
  LabAddress,
  NetworkState,
  Objective,
  StaticRoute,
  VlanConfig,
} from '../types';
import { getVlans } from '../lib/network';

type LinkSpec = [string, string, string, string];

export function buildNetwork(devices: Device[], links: LinkSpec[]): NetworkState {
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

export function host(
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

export function makeSwitch(
  id: string,
  x: number,
  y: number,
  vlans: VlanConfig[],
  interfaces: InterfaceConfig[],
  hostname = id,
): Device {
  return { id, name: id, hostname, kind: 'switch', x, y, vlans, interfaces };
}

export function makeRouter(
  id: string,
  x: number,
  y: number,
  interfaces: InterfaceConfig[],
  routes: StaticRoute[] = [],
  hostname = id,
  accessLists?: AccessList[],
): Device {
  return { id, name: id, hostname, kind: 'router', x, y, routes, interfaces, accessLists };
}

export function objective(id: string, label: string, check: (state: NetworkState) => boolean): Objective {
  return { id, label, check };
}

export function getIface(state: NetworkState, deviceId: string, ifaceName: string): InterfaceConfig | undefined {
  return state.devices[deviceId]?.interfaces.find((iface) => iface.name === ifaceName);
}

export function isAccessInVlan(state: NetworkState, deviceId: string, ifaceName: string, vlanId: number): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  return Boolean(iface && iface.mode === 'access' && (iface.accessVlan ?? 1) === vlanId);
}

export function hasNamedVlan(state: NetworkState, deviceId: string, vlanId: number, name: string): boolean {
  const device = state.devices[deviceId];
  if (!device) return false;
  const vlan = getVlans(device).find((item) => item.id === vlanId);
  return Boolean(vlan && vlan.name.toUpperCase() === name.toUpperCase());
}

export function isTrunk(state: NetworkState, deviceId: string, ifaceName: string): boolean {
  return getIface(state, deviceId, ifaceName)?.mode === 'trunk';
}

export function trunkAllowsExactly(state: NetworkState, deviceId: string, ifaceName: string, vlans: number[]): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  if (!iface?.trunkAllowed || !Array.isArray(iface.trunkAllowed)) return false;
  const sorted = [...iface.trunkAllowed].sort((a, b) => a - b);
  const expected = [...vlans].sort((a, b) => a - b);
  return sorted.length === expected.length && sorted.every((value, index) => value === expected[index]);
}

export function trunkCarriesVlan(state: NetworkState, deviceId: string, ifaceName: string, vlanId: number): boolean {
  const iface = getIface(state, deviceId, ifaceName);
  if (!iface || iface.mode !== 'trunk') return false;
  return iface.trunkAllowed == null || iface.trunkAllowed.includes(vlanId);
}

export function address(
  device: string,
  iface: string,
  ip: string,
  vlan?: string,
): LabAddress {
  return { device, iface, ip, vlan };
}
