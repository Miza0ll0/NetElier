import { isHost } from '../types';
import type {
  AccessList,
  AclEndpoint,
  AclEntry,
  CliSession,
  Device,
  InterfaceConfig,
  NetworkState,
  PingFailCode,
  PingResult,
  TerminalLine,
} from '../types';
import { intToIp, ipToInt, prefixFromMask, sameSubnet } from './subnet';

/* -------------------------------------------------------------------------- */
/*  Utilitaires d'état                                                        */
/* -------------------------------------------------------------------------- */

export function cloneState(state: NetworkState): NetworkState {
  return JSON.parse(JSON.stringify(state)) as NetworkState;
}

/** Adresse MAC stable et lisible, dérivée d'un identifiant d'équipement. */
export function macFor(seed: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, '0').toUpperCase();
  return `5254.${hex.slice(0, 4)}.${hex.slice(4, 8)}`;
}

export function getVlans(device: Device): { id: number; name: string }[] {
  if (device.vlans && device.vlans.length > 0) {
    return device.vlans.some((vlan) => vlan.id === 1)
      ? device.vlans
      : [{ id: 1, name: 'default' }, ...device.vlans];
  }
  return [{ id: 1, name: 'default' }];
}

export function primaryIp(device: Device): string | undefined {
  const active = device.interfaces.find((iface) => iface.ip && !iface.shutdown);
  return active?.ip ?? device.interfaces.find((iface) => iface.ip)?.ip;
}

export function getLinkedPeer(
  state: NetworkState,
  device: Device,
  iface: InterfaceConfig,
): { device: Device; iface: InterfaceConfig } | null {
  if (!iface.link) return null;
  const peer = state.devices[iface.link.device];
  if (!peer) return null;
  const peerIface = peer.interfaces.find((item) => item.name === iface.link?.iface);
  if (!peerIface) return null;
  if (peerIface.link?.device !== device.id || peerIface.link?.iface !== iface.name) return null;
  return { device: peer, iface: peerIface };
}

export function physicalUp(state: NetworkState, device: Device, iface: InterfaceConfig): boolean {
  if (iface.shutdown || iface.errDisabled) return false;
  const peer = getLinkedPeer(state, device, iface);
  if (!peer) return false;
  return !peer.iface.shutdown;
}

export function hasStaticRoute(
  state: NetworkState,
  deviceId: string,
  network: string,
  mask: string,
  nextHop: string,
): boolean {
  const device = state.devices[deviceId];
  if (!device?.routes) return false;
  return device.routes.some(
    (route) => route.network === network && route.mask === mask && route.nextHop === nextHop,
  );
}

/* -------------------------------------------------------------------------- */
/*  Moteur de commutation et de routage                                       */
/* -------------------------------------------------------------------------- */

type RouteChoice = {
  egressIface: InterfaceConfig;
  nextHopIp: string;
  kind: 'connected' | 'gateway' | 'static';
};

type Delivery = {
  ok: boolean;
  dstDeviceId?: string;
  path: string[];
  code?: 'no-route' | 'l2' | 'ttl' | 'loop' | 'acl';
  failedAt?: string;
};

export function findAccessList(device: Device, name: string): AccessList | undefined {
  return device.accessLists?.find((acl) => acl.name.toLowerCase() === name.toLowerCase());
}

function endpointMatches(endpoint: AclEndpoint, ip: string): boolean {
  if (endpoint.kind === 'any') return true;
  if (endpoint.kind === 'host') return endpoint.ip === ip;
  const value = ipToInt(ip);
  const base = endpoint.ip ? ipToInt(endpoint.ip) : null;
  const wildcard = endpoint.wildcard ? ipToInt(endpoint.wildcard) : null;
  if (value === null || base === null || wildcard === null) return false;
  return ((value & ~wildcard) >>> 0) === ((base & ~wildcard) >>> 0);
}

/** Le simulateur ne transporte que de l'ICMP echo : seules les règles ip et icmp s'appliquent. */
function aclEntryMatches(entry: AclEntry, srcIp: string, dstIp: string): boolean {
  if (entry.protocol !== 'ip' && entry.protocol !== 'icmp') return false;
  if (!endpointMatches(entry.source, srcIp)) return false;
  if (entry.dest && !endpointMatches(entry.dest, dstIp)) return false;
  return true;
}

export function aclAllows(device: Device, aclName: string, srcIp: string, dstIp: string): boolean {
  const acl = findAccessList(device, aclName);
  if (!acl) return true;
  for (const entry of acl.entries) {
    if (aclEntryMatches(entry, srcIp, dstIp)) return entry.action === 'permit';
  }
  return false;
}

function findRoute(device: Device, dstIp: string): RouteChoice | null {
  const active = device.interfaces.filter((iface) => iface.ip && iface.mask && !iface.shutdown);

  if (isHost(device)) {
    const connected = active.find((iface) => sameSubnet(iface.ip!, iface.mask!, dstIp));
    if (connected) return { egressIface: connected, nextHopIp: dstIp, kind: 'connected' };

    if (device.gateway && ipToInt(device.gateway) !== null) {
      const egress = active.find((iface) => sameSubnet(iface.ip!, iface.mask!, device.gateway!));
      if (egress) return { egressIface: egress, nextHopIp: device.gateway, kind: 'gateway' };
    }
    return null;
  }

  if (device.kind !== 'router') return null;

  let best: { prefix: number; choice: RouteChoice } | null = null;

  for (const iface of active) {
    if (sameSubnet(iface.ip!, iface.mask!, dstIp)) {
      const prefix = prefixFromMask(iface.mask!) ?? 0;
      if (!best || prefix > best.prefix) {
        best = {
          prefix,
          choice: { egressIface: iface, nextHopIp: dstIp, kind: 'connected' },
        };
      }
    }
  }

  for (const route of device.routes ?? []) {
    if (!sameSubnet(route.network, route.mask, dstIp)) continue;
    const prefix = prefixFromMask(route.mask);
    if (prefix === null) continue;
    if (best && prefix <= best.prefix) continue;
    if (device.interfaces.some((iface) => iface.ip === route.nextHop)) continue;

    const egress = active.find((iface) => sameSubnet(iface.ip!, iface.mask!, route.nextHop));
    if (!egress) continue;

    best = {
      prefix,
      choice: { egressIface: egress, nextHopIp: route.nextHop, kind: 'static' },
    };
  }

  return best?.choice ?? null;
}

function trunkPermits(iface: InterfaceConfig, vlan: number): boolean {
  if (iface.trunkAllowed === undefined || iface.trunkAllowed === null) return true;
  return iface.trunkAllowed.includes(vlan);
}

/** Dépose une trame sur le port voisin, puis traverse les commutateurs. */
function deliverFrameTo(
  state: NetworkState,
  fromDevice: Device,
  fromIface: InterfaceConfig,
  vlanTag: number | null,
  targetIp: string,
): { device: Device; iface: InterfaceConfig } | null {
  if (fromIface.shutdown) return null;
  const peer = getLinkedPeer(state, fromDevice, fromIface);
  if (!peer || peer.iface.shutdown) return null;

  return acceptFrame(state, peer.device, peer.iface, vlanTag, targetIp);
}

function acceptFrame(
  state: NetworkState,
  receiver: Device,
  receiverIface: InterfaceConfig,
  vlanTag: number | null,
  targetIp: string,
  visited?: Set<string>,
): { device: Device; iface: InterfaceConfig } | null {
  if (receiverIface.shutdown) return null;

  if (receiver.kind !== 'switch') {
    if (vlanTag !== null) return null;
    if (receiverIface.ip === targetIp) return { device: receiver, iface: receiverIface };
    return null;
  }

  const seen = visited ?? new Set<string>();
  let ingressVlan: number;

  if (receiverIface.mode === 'trunk') {
    const candidate = vlanTag ?? receiverIface.nativeVlan ?? 1;
    if (!trunkPermits(receiverIface, candidate)) return null;
    ingressVlan = candidate;
  } else {
    if (vlanTag !== null) return null;
    ingressVlan = receiverIface.accessVlan ?? 1;
    if (!getVlans(receiver).some((vlan) => vlan.id === ingressVlan)) return null;
  }

  const queue: { sw: Device; ingress: string; vlan: number }[] = [
    { sw: receiver, ingress: receiverIface.name, vlan: ingressVlan },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const key = `${current.sw.id}|${current.vlan}`;
    if (seen.has(key)) continue;
    seen.add(key);

    for (const port of current.sw.interfaces) {
      if (port.name === current.ingress || port.shutdown || !port.link) continue;

      let outTag: number | null;

      if (port.mode === 'trunk') {
        if (!trunkPermits(port, current.vlan)) continue;
        outTag = current.vlan;
      } else {
        if ((port.accessVlan ?? 1) !== current.vlan) continue;
        if (!getVlans(current.sw).some((vlan) => vlan.id === current.vlan)) continue;
        outTag = null;
      }

      const peer = getLinkedPeer(state, current.sw, port);
      if (!peer || peer.iface.shutdown) continue;

      if (peer.device.kind === 'switch') {
        let nextVlan: number;
        if (peer.iface.mode === 'trunk') {
          nextVlan = outTag ?? peer.iface.nativeVlan ?? 1;
          if (!trunkPermits(peer.iface, nextVlan)) continue;
        } else {
          if (outTag !== null) continue;
          nextVlan = peer.iface.accessVlan ?? 1;
          if (!getVlans(peer.device).some((vlan) => vlan.id === nextVlan)) continue;
        }
        const nextKey = `${peer.device.id}|${nextVlan}`;
        if (!seen.has(nextKey)) {
          queue.push({ sw: peer.device, ingress: peer.iface.name, vlan: nextVlan });
        }
      } else {
        if (outTag !== null) continue;
        if (peer.iface.ip === targetIp) return { device: peer.device, iface: peer.iface };
      }
    }
  }

  return null;
}

function routePacket(
  state: NetworkState,
  deviceId: string,
  dstIp: string,
  ttl: number,
  visited: Set<string>,
  srcIp: string,
  ingressIfaceName?: string,
): Delivery {
  const device = state.devices[deviceId];
  if (!device) return { ok: false, path: [deviceId], code: 'l2', failedAt: deviceId };

  if (device.kind === 'router' && ingressIfaceName) {
    const ingress = device.interfaces.find((iface) => iface.name === ingressIfaceName);
    if (ingress?.aclIn && !aclAllows(device, ingress.aclIn, srcIp, dstIp)) {
      return { ok: false, path: [deviceId], code: 'acl', failedAt: deviceId };
    }
  }

  if (device.interfaces.some((iface) => iface.ip === dstIp && !iface.shutdown)) {
    return { ok: true, dstDeviceId: deviceId, path: [deviceId] };
  }

  if (ttl <= 0) return { ok: false, path: [deviceId], code: 'ttl', failedAt: deviceId };

  const key = `${deviceId}|${dstIp}`;
  if (visited.has(key)) return { ok: false, path: [deviceId], code: 'loop', failedAt: deviceId };
  visited.add(key);

  if (device.kind === 'switch') {
    return { ok: false, path: [deviceId], code: 'no-route', failedAt: deviceId };
  }

  const route = findRoute(device, dstIp);
  if (!route) return { ok: false, path: [deviceId], code: 'no-route', failedAt: deviceId };

  if (route.egressIface.aclOut && !aclAllows(device, route.egressIface.aclOut, srcIp, dstIp)) {
    return { ok: false, path: [deviceId], code: 'acl', failedAt: deviceId };
  }

  const hit = deliverFrameTo(state, device, route.egressIface, null, route.nextHopIp);
  if (!hit) return { ok: false, path: [deviceId], code: 'l2', failedAt: deviceId };

  const nextDevice = hit.device;
  if (nextDevice.interfaces.some((iface) => iface.ip === dstIp && !iface.shutdown)) {
    if (nextDevice.kind === 'router') {
      if (hit.iface.aclIn && !aclAllows(nextDevice, hit.iface.aclIn, srcIp, dstIp)) {
        return { ok: false, path: [deviceId, nextDevice.id], code: 'acl', failedAt: nextDevice.id };
      }
    }
    return { ok: true, dstDeviceId: nextDevice.id, path: [deviceId, nextDevice.id] };
  }

  if (nextDevice.kind !== 'router') {
    return { ok: false, path: [deviceId, nextDevice.id], code: 'l2', failedAt: nextDevice.id };
  }

  const rest = routePacket(state, nextDevice.id, dstIp, ttl - 1, visited, srcIp, hit.iface.name);
  return { ...rest, path: [deviceId, ...rest.path] };
}

function explainFailure(
  state: NetworkState,
  code: 'no-route' | 'l2' | 'ttl' | 'loop' | 'acl',
  failedAt: string | undefined,
  dstIp: string,
): string {
  const device = failedAt ? state.devices[failedAt] : undefined;
  const name = device?.name ?? 'le périphérique';

  switch (code) {
    case 'no-route':
      if (device && isHost(device)) {
        return `Aucune route ni passerelle par défaut sur ${name} pour joindre ${dstIp}.`;
      }
      if (device && device.kind === 'switch') {
        return `Le commutateur ${name} n'achemine pas le trafic entre VLAN : il faut un routeur.`;
      }
      return `Aucune route vers ${dstIp} sur ${name}.`;
    case 'l2':
      return `La trame n'atteint pas ${dstIp} depuis ${name}. Vérifiez les VLAN, les ports access et les trunks.`;
    case 'ttl':
      return 'Le TTL expire : une boucle de routage est probable.';
    case 'loop':
      return 'Boucle de routage détectée : paquet abandonné.';
    case 'acl':
      return `Une ACL bloque le trafic sur ${name} : le paquet est filtré avant sa destination.`;
  }
}

export function resolvePingTarget(
  state: NetworkState,
  raw: string,
): { ip?: string; deviceId?: string; error?: string } {
  const value = ipToInt(raw);
  if (value !== null) {
    const ip = intToIp(value);
    const owner = Object.values(state.devices).find((device) =>
      device.interfaces.some((iface) => iface.ip === ip && !iface.shutdown),
    );
    return { ip, deviceId: owner?.id };
  }

  const needle = raw.trim().toLowerCase();
  const device = Object.values(state.devices).find(
    (item) =>
      item.hostname.toLowerCase() === needle ||
      item.name.toLowerCase() === needle ||
      item.id.toLowerCase() === needle,
  );
  if (!device) return { error: `Hôte introuvable : ${raw}` };

  const ip = primaryIp(device);
  if (!ip) return { error: `Aucune adresse IP active sur ${device.name}.` };
  return { ip, deviceId: device.id };
}

export function testPing(state: NetworkState, sourceDeviceId: string, dstIpInput: string): PingResult {
  const source = state.devices[sourceDeviceId];
  if (!source) {
    return {
      ok: false,
      received: false,
      replyOk: false,
      path: [],
      pathNames: [],
      reasonCode: 'no-route',
      reason: 'Source introuvable.',
    };
  }

  const dstValue = ipToInt(dstIpInput);
  if (dstValue === null) {
    return {
      ok: false,
      received: false,
      replyOk: false,
      path: [source.id],
      pathNames: [source.name],
      reasonCode: 'no-route',
      reason: `Adresse de destination invalide : ${dstIpInput}.`,
    };
  }
  const dstIp = intToIp(dstValue);

  let srcIp: string;
  if (isHost(source)) {
    const activeIface = source.interfaces.find((iface) => iface.ip && !iface.shutdown);
    if (!activeIface?.ip) {
      return {
        ok: false,
        received: false,
        replyOk: false,
        path: [source.id],
        pathNames: [source.name],
        reasonCode: 'no-ip',
        reason: `${source.name} n'a pas d'adresse IP active.`,
      };
    }
    srcIp = activeIface.ip;
  } else if (source.kind === 'router') {
    const route = findRoute(source, dstIp);
    if (!route) {
      return {
        ok: false,
        received: false,
        replyOk: false,
        path: [source.id],
        pathNames: [source.name],
        reasonCode: 'no-route',
        reason: `Aucune route vers ${dstIp} depuis ${source.name}.`,
      };
    }
    srcIp = route.egressIface.ip ?? '';
    if (!srcIp) {
      return {
        ok: false,
        received: false,
        replyOk: false,
        path: [source.id],
        pathNames: [source.name],
        reasonCode: 'no-ip',
        reason: `Aucune adresse IP de sortie sur ${source.name}.`,
      };
    }
  } else {
    return {
      ok: false,
      received: false,
      replyOk: false,
      path: [source.id],
      pathNames: [source.name],
      reasonCode: 'no-route',
      reason: `${source.name} est un commutateur de niveau 2 et n'émet pas de ping.`,
    };
  }

  const names = (ids: string[]) => ids.map((id) => state.devices[id]?.name ?? id);

  const request = routePacket(state, source.id, dstIp, 16, new Set<string>(), srcIp);
  if (!request.ok) {
    const code = request.code ?? 'no-route';
    return {
      ok: false,
      received: false,
      replyOk: false,
      srcIp,
      path: request.path,
      pathNames: names(request.path),
      reasonCode: code as PingFailCode,
      reason: explainFailure(state, code, request.failedAt, dstIp),
    };
  }

  const destination = state.devices[request.dstDeviceId!];
  const reply = routePacket(state, destination.id, srcIp, 16, new Set<string>(), dstIp);
  const combinedPath = [...request.path, ...reply.path];

  if (!reply.ok) {
    const code = reply.code ?? 'no-route';
    const reasonCode: PingFailCode =
      code === 'no-route'
        ? 'reply-no-route'
        : code === 'l2'
          ? 'reply-l2'
          : code === 'ttl'
            ? 'reply-ttl'
            : code === 'acl'
              ? 'reply-acl'
              : 'reply-loop';
    let reason: string;
    if (code === 'no-route') {
      reason = `La requête atteint ${destination.name}, mais la réponse ne trouve pas de route de retour vers ${srcIp}.`;
    } else if (code === 'l2') {
      reason = `La requête atteint ${destination.name}, mais la réponse ne revient pas (VLAN, trunk ou passerelle).`;
    } else if (code === 'acl') {
      reason = `La requête atteint ${destination.name}, mais une ACL bloque la réponse vers ${srcIp}.`;
    } else {
      reason = `La requête atteint ${destination.name}, mais la réponse se perd : ${explainFailure(state, code, reply.failedAt, srcIp)}`;
    }
    return {
      ok: false,
      received: true,
      replyOk: false,
      srcIp,
      dstDeviceId: destination.id,
      path: combinedPath,
      pathNames: names(combinedPath),
      reasonCode,
      reason,
    };
  }

  return {
    ok: true,
    received: true,
    replyOk: true,
    srcIp,
    dstDeviceId: destination.id,
    path: combinedPath,
    pathNames: names(combinedPath),
  };
}

export function pingWorks(state: NetworkState, sourceDeviceId: string, dstIp: string): boolean {
  return testPing(state, sourceDeviceId, dstIp).ok;
}

/* -------------------------------------------------------------------------- */
/*  Sessions et invites                                                       */
/* -------------------------------------------------------------------------- */

export function getPrompt(device: Device, session: CliSession): string {
  if (isHost(device)) return `${device.hostname}>`;
  switch (session.mode) {
    case 'user':
      return `${device.hostname}>`;
    case 'priv':
      return `${device.hostname}#`;
    case 'config':
      return `${device.hostname}(config)#`;
    case 'interface':
      return `${device.hostname}(config-if)#`;
    case 'if-range':
      return `${device.hostname}(config-if-range)#`;
    case 'vlan':
      return `${device.hostname}(config-vlan)#`;
    case 'acl':
      return `${device.hostname}(config-${session.ctx?.startsWith('ext:') ? 'ext' : 'std'}-nacl)#`;
    case 'line':
      return `${device.hostname}(config-line)#`;
  }
}

export function createSessions(state: NetworkState): Record<string, CliSession> {
  const sessions: Record<string, CliSession> = {};
  for (const device of Object.values(state.devices)) {
    let lines: TerminalLine[];
    if (isHost(device)) {
      const ip = primaryIp(device) ?? 'aucune IP';
      lines = [
        {
          text: `Console ${device.kind === 'server' ? 'serveur' : 'poste'} ${device.hostname} — ${ip}`,
          tone: 'info',
        },
        {
          text: "Tapez 'help' pour l'aide, 'ipconfig' pour l'adressage, 'ping <ip>' pour tester.",
          tone: 'muted',
        },
      ];
    } else {
      lines = [
        { text: `Netelier IOS simulé · ${device.hostname}`, tone: 'info' },
        {
          text: `Tapez 'en' puis 'conf t' pour configurer ${device.kind === 'switch' ? 'le commutateur' : 'le routeur'} (abréviations acceptées).`,
          tone: 'muted',
        },
        {
          text: "'help' ou '?' affichent l'aide · 'show running-config' (ou 'sh run') affiche la configuration.",
          tone: 'muted',
        },
      ];
    }
    sessions[device.id] = { mode: 'user', lines, history: [] };
  }
  return sessions;
}

export function formatPingLines(result: PingResult, targetIp: string): TerminalLine[] {
  const lines: TerminalLine[] = [
    { text: 'Type escape sequence to abort.' },
    { text: `Sending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:` },
    result.ok ? { text: '!!!!!', tone: 'ok' } : { text: '.....', tone: 'error' },
    result.ok
      ? { text: 'Success rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms', tone: 'ok' }
      : { text: 'Success rate is 0 percent (0/5)', tone: 'error' },
  ];
  if (!result.ok && result.reason) {
    lines.push({ text: `→ ${result.reason}`, tone: 'muted' });
  }
  return lines;
}

/* -------------------------------------------------------------------------- */
/*  Affichage des commandes show                                              */
/* -------------------------------------------------------------------------- */

function portStatus(state: NetworkState, device: Device, iface: InterfaceConfig): string {
  if (iface.errDisabled) return 'err-disabled';
  if (iface.shutdown) return 'disabled';
  return physicalUp(state, device, iface) ? 'connected' : 'notconnect';
}

export function showVlanBrief(device: Device): TerminalLine[] {
  if (device.kind !== 'switch') {
    return [{ text: "% Ce périphérique n'est pas un commutateur : aucune table VLAN.", tone: 'error' }];
  }
  const vlans = [...getVlans(device)].sort((a, b) => a.id - b.id);
  const nameWidth = Math.max(8, ...vlans.map((vlan) => vlan.name.length));
  const rows = vlans.map((vlan) => {
    const ports = device.interfaces
      .filter((iface) => iface.mode !== 'trunk' && (iface.accessVlan ?? 1) === vlan.id)
      .map((iface) => iface.name)
      .join(', ');
    return {
      id: String(vlan.id),
      name: vlan.name,
      status: 'active',
      ports,
    };
  });

  const lines: TerminalLine[] = [
    {
      text: `${'VLAN'.padEnd(5)}${'Name'.padEnd(nameWidth + 2)}${'Status'.padEnd(10)}Ports`,
    },
    {
      text: `${'----'.padEnd(5)}${'-'.repeat(nameWidth).padEnd(nameWidth + 2)}${'--------'.padEnd(10)}------------------------------`,
    },
  ];
  for (const row of rows) {
    lines.push({
      text: `${row.id.padEnd(5)}${row.name.padEnd(nameWidth + 2)}${row.status.padEnd(10)}${row.ports}`,
    });
  }
  return lines;
}

export function showInterfacesStatus(state: NetworkState, device: Device): TerminalLine[] {
  const lines: TerminalLine[] = [
    { text: `${'Port'.padEnd(10)}${'Status'.padEnd(13)}${'Vlan'.padEnd(8)}${'Mode'.padEnd(14)}Description` },
  ];
  for (const iface of device.interfaces) {
    const vlan = iface.mode === 'trunk' ? 'trunk' : String(iface.accessVlan ?? 1);
    const mode = iface.mode === 'trunk' ? 'trunk' : iface.mode === 'access' ? 'access' : 'dynamic auto';
    lines.push({
      text: `${iface.name.padEnd(10)}${portStatus(state, device, iface).padEnd(13)}${vlan.padEnd(8)}${mode.padEnd(14)}${iface.description ?? ''}`,
    });
  }
  return lines;
}

function compressVlanRanges(ids: number[]): string {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  if (sorted.length === 0) return 'none';
  const parts: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  const flush = () => {
    parts.push(start === previous ? String(start) : `${start}-${previous}`);
  };
  for (let i = 1; i < sorted.length; i += 1) {
    const value = sorted[i];
    if (value === previous + 1) {
      previous = value;
    } else {
      flush();
      start = value;
      previous = value;
    }
  }
  flush();
  return parts.join(',');
}

function allVlanIds(): number[] {
  return Array.from({ length: 4094 }, (_, index) => index + 1);
}

export function showInterfacesTrunk(state: NetworkState, device: Device): TerminalLine[] {
  if (device.kind !== 'switch') {
    return [{ text: "% Ce périphérique n'est pas un commutateur : aucun trunk.", tone: 'error' }];
  }
  const trunks = device.interfaces.filter((iface) => iface.mode === 'trunk');
  if (trunks.length === 0) {
    return [{ text: 'Aucun port trunk configuré.', tone: 'muted' }];
  }

  const vlanIds = new Set(getVlans(device).map((vlan) => vlan.id));
  const lines: TerminalLine[] = [
    { text: `${'Port'.padEnd(10)}${'Mode'.padEnd(13)}${'Encapsulation'.padEnd(15)}${'Status'.padEnd(14)}Native vlan` },
  ];
  for (const iface of trunks) {
    lines.push({
      text: `${iface.name.padEnd(10)}${'on'.padEnd(13)}${'802.1q'.padEnd(15)}${(physicalUp(state, device, iface) ? 'trunking' : 'not-trunking').padEnd(14)}${iface.nativeVlan ?? 1}`,
    });
  }
  lines.push({ text: '' });
  lines.push({ text: `${'Port'.padEnd(10)}Vlans allowed on trunk` });
  for (const iface of trunks) {
    const allowed = iface.trunkAllowed == null ? allVlanIds() : iface.trunkAllowed;
    lines.push({ text: `${iface.name.padEnd(10)}${compressVlanRanges(allowed)}` });
  }
  lines.push({ text: '' });
  lines.push({ text: `${'Port'.padEnd(10)}Vlans allowed and active in management domain` });
  for (const iface of trunks) {
    const allowed = iface.trunkAllowed == null ? allVlanIds() : iface.trunkAllowed;
    const active = allowed.filter((id) => vlanIds.has(id));
    lines.push({ text: `${iface.name.padEnd(10)}${compressVlanRanges(active)}` });
  }
  return lines;
}

export function showIpInterfaceBrief(state: NetworkState, device: Device): TerminalLine[] {
  const lines: TerminalLine[] = [
    {
      text: `${'Interface'.padEnd(17)}${'IP-Address'.padEnd(16)}${'OK?'.padEnd(5)}${'Method'.padEnd(8)}${'Status'.padEnd(22)}Protocol`,
    },
  ];
  if (device.kind === 'switch' && !device.interfaces.some((iface) => iface.ip)) {
    lines.push({
      text: `${'Vlan1'.padEnd(17)}${'unassigned'.padEnd(16)}${'YES'.padEnd(5)}${'unset'.padEnd(8)}${'administratively down'.padEnd(22)}down`,
    });
    return lines;
  }
  for (const iface of device.interfaces) {
    const hasIp = Boolean(iface.ip);
    let status: string;
    if (iface.shutdown || iface.errDisabled) status = 'administratively down';
    else if (physicalUp(state, device, iface)) status = 'up';
    else status = 'down';
    const protocol = status === 'up' ? 'up' : 'down';
    lines.push({
      text: `${iface.name.padEnd(17)}${(iface.ip ?? 'unassigned').padEnd(16)}${(hasIp ? 'YES' : 'NO').padEnd(5)}${(hasIp ? 'manual' : 'unset').padEnd(8)}${status.padEnd(22)}${protocol}`,
    });
  }
  return lines;
}

export function showIpRoute(device: Device): TerminalLine[] {
  if (device.kind !== 'router') {
    return [{ text: "% Ce périphérique n'est pas un routeur : aucune table de routage IP.", tone: 'error' }];
  }
  const active = device.interfaces.filter((iface) => iface.ip && iface.mask && !iface.shutdown);
  const routes = device.routes ?? [];
  const defaultRoute = routes.find((route) => route.network === '0.0.0.0' && route.mask === '0.0.0.0');
  const defaultReachable =
    defaultRoute &&
    active.some((iface) => sameSubnet(iface.ip!, iface.mask!, defaultRoute.nextHop));

  const lines: TerminalLine[] = [
    { text: 'Codes: C - connected, S - static, S* - default' },
    { text: '' },
    {
      text:
        defaultRoute && defaultReachable
          ? `Gateway of last resort is ${defaultRoute.nextHop} to network 0.0.0.0`
          : 'Gateway of last resort is not set',
    },
    { text: '' },
  ];

  for (const iface of active) {
    const prefix = prefixFromMask(iface.mask!) ?? 0;
    const network = intToIp((ipToInt(iface.ip!)! & ipToInt(iface.mask!)!) >>> 0);
    lines.push({
      text: `C    ${network}/${prefix} is directly connected, ${iface.name}`,
    });
  }

  for (const route of routes) {
    const prefix = prefixFromMask(route.mask);
    if (prefix === null) continue;
    const isDefault = route.network === '0.0.0.0' && route.mask === '0.0.0.0';
    lines.push({
      text: `${isDefault ? 'S*  ' : 'S   '} ${route.network}/${prefix} [1/0] via ${route.nextHop}`,
    });
  }

  if (lines.length === 4) {
    lines.push({ text: 'Aucune route active.', tone: 'muted' });
  }
  return lines;
}

function secretDisplay(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash * 33) ^ value.charCodeAt(index)) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, '0');
  return `5 $1$N3tL$${hex}${hex}${hex.slice(0, 6)}`;
}

function passwordDisplay(value: string, encrypted: boolean): string {
  if (!encrypted) return value;
  return `7 ${secretDisplay(value).slice(2, 18)}`;
}

function aclEndpointText(endpoint: AclEndpoint): string {
  let text: string;
  if (endpoint.kind === 'any') text = 'any';
  else if (endpoint.kind === 'host') text = `host ${endpoint.ip}`;
  else text = `${endpoint.ip} ${endpoint.wildcard}`;
  if (endpoint.port) text += ` eq ${endpoint.port}`;
  return text;
}

export function formatAclEntry(entry: AclEntry, prefix = ' '): string {
  const destination = entry.dest ? ` ${aclEndpointText(entry.dest)}` : '';
  return `${prefix}${entry.seq} ${entry.action} ${entry.protocol} ${aclEndpointText(entry.source)}${destination}`;
}

export function serializeRunningConfig(device: Device): string[] {
  const lines: string[] = [`hostname ${device.hostname}`];

  if (device.enableSecret) {
    lines.push('!', `enable secret ${secretDisplay(device.enableSecret)}`);
  }
  if (device.passwordEncryption) lines.push('service password-encryption');
  if (device.domainName) lines.push(`ip domain-name ${device.domainName}`);
  if (device.defaultGateway) lines.push(`ip default-gateway ${device.defaultGateway}`);
  if (device.banner) {
    lines.push('!', 'banner motd ^C', device.banner, '^C');
  }
  if (device.users && device.users.length > 0) {
    lines.push('!');
    for (const user of device.users) {
      lines.push(`username ${user.name} secret 5 ${secretDisplay(user.secret).slice(2)}`);
    }
  }

  const vlans = getVlans(device)
    .filter((vlan) => vlan.id !== 1)
    .sort((a, b) => a.id - b.id);
  if (device.kind === 'switch' && vlans.length > 0) {
    lines.push('!');
    for (const vlan of vlans) {
      lines.push(`vlan ${vlan.id}`, ` name ${vlan.name}`, '!');
    }
    if (lines[lines.length - 1] === '!') lines.pop();
  }

  for (const iface of device.interfaces) {
    lines.push('!', `interface ${iface.name}`);
    if (iface.description) lines.push(` description ${iface.description}`);

    if (device.kind === 'router') {
      if (iface.ip && iface.mask) lines.push(` ip address ${iface.ip} ${iface.mask}`);
    } else {
      if (iface.mode === 'trunk') {
        lines.push(' switchport mode trunk');
        if (iface.trunkAllowed != null) {
          lines.push(` switchport trunk allowed vlan ${compressVlanRanges(iface.trunkAllowed)}`);
        }
        if (iface.nativeVlan != null && iface.nativeVlan !== 1) {
          lines.push(` switchport trunk native vlan ${iface.nativeVlan}`);
        }
      } else {
        if (iface.mode === 'access') lines.push(' switchport mode access');
        if (iface.mode === 'access' || (iface.accessVlan ?? 1) !== 1) {
          lines.push(` switchport access vlan ${iface.accessVlan ?? 1}`);
        }
      }
      if (iface.portSecurity?.enabled) {
        const ps = iface.portSecurity;
        lines.push(' switchport port-security');
        if (ps.max !== 1) lines.push(` switchport port-security maximum ${ps.max}`);
        if (ps.violation !== 'shutdown') lines.push(` switchport port-security violation ${ps.violation}`);
        if (ps.sticky) lines.push(' switchport port-security mac-address sticky');
      }
      if (iface.portfast) lines.push(' spanning-tree portfast');
    }

    if (iface.aclIn) lines.push(` ip access-group ${iface.aclIn} in`);
    if (iface.aclOut) lines.push(` ip access-group ${iface.aclOut} out`);
    if (iface.duplex && iface.duplex !== 'auto') lines.push(` duplex ${iface.duplex}`);
    if (iface.speed && iface.speed !== 'auto') lines.push(` speed ${iface.speed}`);
    if (iface.shutdown) lines.push(' shutdown');
  }

  const routes = device.routes ?? [];
  if (routes.length > 0) {
    lines.push('!');
    for (const route of routes) {
      lines.push(`ip route ${route.network} ${route.mask} ${route.nextHop}`);
    }
  }

  const acls = device.accessLists ?? [];
  if (acls.length > 0) {
    for (const acl of acls) {
      lines.push('!', `ip access-list ${acl.type} ${acl.name}`);
      for (const entry of acl.entries) lines.push(formatAclEntry(entry));
    }
  }

  if (device.console?.password || device.console?.login) {
    lines.push('!', 'line console 0');
    if (device.console.password) lines.push(` password ${passwordDisplay(device.console.password, Boolean(device.passwordEncryption))}`);
    if (device.console.login) lines.push(' login');
  }
  if (device.vty?.password || device.vty?.login) {
    lines.push('!', 'line vty 0 15');
    if (device.vty.password) lines.push(` password ${passwordDisplay(device.vty.password, Boolean(device.passwordEncryption))}`);
    if (device.vty.login) lines.push(' login');
  }

  lines.push('!', 'end');
  return lines;
}

export function showRunningConfig(device: Device): TerminalLine[] {
  return serializeRunningConfig(device).map((text) => ({ text }));
}

export function showStartupConfig(device: Device): TerminalLine[] {
  if (!device.startupConfig) {
    return [{ text: 'startup-config is not present', tone: 'warn' }];
  }
  return device.startupConfig.split('\n').map((text) => ({ text }));
}

export function showInterfacesDetailed(state: NetworkState, device: Device, ifaceName?: string): TerminalLine[] {
  const list = ifaceName ? device.interfaces.filter((iface) => iface.name === ifaceName) : device.interfaces;
  if (list.length === 0) {
    return [{ text: `% Interface introuvable. Essayez : ${device.interfaces.map((iface) => iface.name).join(', ')}.`, tone: 'error' }];
  }
  const lines: TerminalLine[] = [];
  list.forEach((iface, index) => {
    if (index > 0) lines.push({ text: '' });
    const adminUp = !iface.shutdown && !iface.errDisabled;
    const linkUp = physicalUp(state, device, iface);
    const status = iface.errDisabled ? 'err-disabled' : adminUp ? (linkUp ? 'up' : 'down') : 'administratively down';
    lines.push({
      text: `${iface.name} is ${status}, line protocol is ${linkUp ? 'up' : 'down'}${iface.errDisabled ? ' (err-disabled)' : ''}`,
      tone: linkUp ? 'ok' : 'warn',
    });
    lines.push({ text: `  Hardware is ${device.kind === 'switch' ? 'C2960-24TT' : 'ISR4331'}, address is ${macFor(device.id)} (bia ${macFor(device.id)})` });
    if (iface.description) lines.push({ text: `  Description: ${iface.description}` });
    if (iface.ip && iface.mask) {
      lines.push({ text: `  Internet address is ${iface.ip}/${prefixFromMask(iface.mask) ?? 0}` });
    }
    lines.push({ text: '  MTU 1500 bytes, BW 100000 Kbit/sec, DLY 10 usec,' });
    if (device.kind === 'switch') {
      lines.push({
        text: `  ${iface.duplex && iface.duplex !== 'auto' ? iface.duplex : 'Auto-duplex'}, ${iface.speed && iface.speed !== 'auto' ? `${iface.speed}Mb/s` : 'Auto-speed'}, media type is 10/100BaseTX`,
      });
      if (iface.mode === 'trunk') {
        lines.push({ text: `  Trunking Native Mode VLAN: ${iface.nativeVlan ?? 1} (default)` });
        lines.push({ text: `  Trunking VLANs Enabled: ${iface.trunkAllowed == null ? 'ALL' : compressVlanRanges(iface.trunkAllowed)}` });
      } else {
        lines.push({ text: `  Access Mode VLAN: ${iface.accessVlan ?? 1} (${getVlans(device).find((vlan) => vlan.id === (iface.accessVlan ?? 1))?.name ?? 'default'})` });
      }
      if (iface.portSecurity?.enabled) {
        lines.push({ text: `  Port Security: Enabled, Max MAC: ${iface.portSecurity.max}, Violation: ${iface.portSecurity.violation}` });
      }
    } else {
      lines.push({ text: `  ${iface.duplex && iface.duplex !== 'auto' ? iface.duplex : 'Auto-duplex'}, ${iface.speed && iface.speed !== 'auto' ? `${iface.speed}Mb/s` : 'Auto-speed'}, media type is RJ45` });
    }
    if (iface.aclIn) lines.push({ text: `  Inbound access list: ${iface.aclIn}` });
    if (iface.aclOut) lines.push({ text: `  Outgoing access list: ${iface.aclOut}` });
  });
  return lines;
}

export function showMacAddressTable(state: NetworkState, device: Device): TerminalLine[] {
  if (device.kind !== 'switch') {
    return [{ text: "% Ce périphérique n'est pas un commutateur : aucune table d'adresses MAC.", tone: 'error' }];
  }
  const entries: { vlan: number; mac: string; port: string }[] = [];
  for (const vlan of getVlans(device).map((item) => item.id)) {
    const visited = new Set<string>([device.id]);
    const queue: { sw: Device; firstPort: string }[] = [{ sw: device, firstPort: '' }];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const port of current.sw.interfaces) {
        if (port.shutdown || port.errDisabled || !port.link) continue;
        const peer = getLinkedPeer(state, current.sw, port);
        if (!peer || peer.iface.shutdown || peer.iface.errDisabled) continue;
        if (port.mode !== 'trunk') {
          if ((port.accessVlan ?? 1) !== vlan || !getVlans(current.sw).some((item) => item.id === vlan)) continue;
          if (isHost(peer.device)) {
            const mac = macFor(peer.device.id);
            const firstPort = current.sw.id === device.id ? port.name : current.firstPort;
            if (!entries.some((entry) => entry.vlan === vlan && entry.mac === mac && entry.port === firstPort)) {
              entries.push({ vlan, mac, port: firstPort });
            }
          }
          continue;
        }
        if (peer.device.kind !== 'switch') continue;
        if (!trunkPermits(port, vlan) || !trunkPermits(peer.iface, vlan)) continue;
        if (!getVlans(peer.device).some((item) => item.id === vlan)) continue;
        if (visited.has(peer.device.id)) continue;
        visited.add(peer.device.id);
        queue.push({ sw: peer.device, firstPort: current.sw.id === device.id ? port.name : current.firstPort });
      }
    }
  }
  entries.sort((a, b) => a.vlan - b.vlan || a.mac.localeCompare(b.mac));
  const lines: TerminalLine[] = [
    { text: '          Mac Address Table' },
    { text: '-------------------------------------------' },
    { text: '' },
    { text: `${'Vlan'.padEnd(8)}${'Mac Address'.padEnd(20)}${'Type'.padEnd(12)}Ports` },
    { text: `${'----'.padEnd(8)}${'-----------'.padEnd(20)}${'--------'.padEnd(12)}-----` },
  ];
  if (entries.length === 0) lines.push({ text: 'Aucune adresse MAC apprise.', tone: 'muted' });
  for (const entry of entries) {
    lines.push({ text: `${String(entry.vlan).padEnd(8)}${entry.mac.padEnd(20)}${'DYNAMIC'.padEnd(12)}${entry.port}` });
  }
  lines.push({ text: '' }, { text: `Total Mac Addresses for this criterion: ${entries.length}` });
  return lines;
}

export function showSpanningTree(state: NetworkState, device: Device, brief: boolean): TerminalLine[] {
  if (device.kind !== 'switch') {
    return [{ text: "% Ce périphérique n'est pas un commutateur : pas de spanning-tree.", tone: 'error' }];
  }
  const lines: TerminalLine[] = [];
  const vlans = getVlans(device).map((item) => item.id).sort((a, b) => a - b);
  vlans.forEach((vlan, vlanIndex) => {
    if (vlanIndex > 0) lines.push({ text: '' });
    const priority = 32768 + vlan;
    if (!brief) {
      lines.push({ text: `VLAN${String(vlan).padStart(4, '0')}` });
      lines.push({ text: '  Spanning tree enabled protocol ieee' });
      lines.push({ text: `  Root ID    Priority    ${priority}` });
      lines.push({ text: `             Address     ${macFor(device.id)}` });
      lines.push({ text: '             This bridge is the root' });
      lines.push({ text: '             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec' });
      lines.push({ text: '' });
      lines.push({ text: `  Bridge ID  Priority    ${priority}  (priority 32768 sys-id-ext ${vlan})` });
      lines.push({ text: `             Address     ${macFor(device.id)}` });
      lines.push({ text: '             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec' });
      lines.push({ text: '             Aging Time  20' });
      lines.push({ text: '' });
    } else {
      lines.push({ text: `VLAN${String(vlan).padStart(4, '0')}` });
    }
    lines.push({ text: 'Interface        Role Sts Cost      Prio.Nbr Type' });
    lines.push({ text: '---------------- ---- --- --------- -------- --------------------------------' });
    const ports = device.interfaces.filter((iface) => iface.mode !== 'trunk' ? (iface.accessVlan ?? 1) === vlan : true);
    for (const port of ports) {
      const up = physicalUp(state, device, port);
      const sts = !up ? 'BLK' : port.portfast ? 'FWD' : 'FWD';
      const type = port.mode === 'trunk' ? 'P2p' : port.portfast ? 'P2p Edge' : 'P2p';
      lines.push({ text: `${port.name.padEnd(17)}${'Desg'.padEnd(5)}${sts.padEnd(4)}${'19'.padEnd(10)}${`128.${device.interfaces.indexOf(port) + 1}`.padEnd(9)}${type}` });
    }
  });
  return lines;
}

function effectivePortMacs(state: NetworkState, device: Device, iface: InterfaceConfig): string[] {
  const ps = iface.portSecurity;
  if (!ps?.enabled) return [];
  if (ps.macs.length > 0) return ps.macs;
  const peer = getLinkedPeer(state, device, iface);
  return peer && peer.device.kind !== 'switch' && peer.device.kind !== 'router' ? [macFor(peer.device.id)] : [];
}

export function showPortSecuritySummary(state: NetworkState, device: Device): TerminalLine[] {
  if (device.kind !== 'switch') {
    return [{ text: "% Ce périphérique n'est pas un commutateur.", tone: 'error' }];
  }
  const secured = device.interfaces.filter((iface) => iface.portSecurity?.enabled);
  const lines: TerminalLine[] = [
    { text: `${'Secure Port'.padEnd(15)}${'MaxSecureAddr'.padEnd(16)}${'CurrentAddr'.padEnd(14)}${'SecurityViolation'.padEnd(20)}Security Action` },
    { text: `${''.padEnd(15)}${'(Count)'.padEnd(16)}${'(Count)'.padEnd(14)}${'(Count)'.padEnd(20)}` },
    { text: `${'-'.repeat(14)}${'-'.repeat(15)}${'-'.repeat(13)}${'-'.repeat(18)}${'-'.repeat(16)}` },
  ];
  if (secured.length === 0) {
    lines.push({ text: 'Aucun port sécurisé.', tone: 'muted' });
    return lines;
  }
  for (const iface of secured) {
    const ps = iface.portSecurity!;
    const count = effectivePortMacs(state, device, iface).length;
    lines.push({
      text: `${iface.name.padEnd(15)}${String(ps.max).padEnd(16)}${String(count).padEnd(14)}${String(ps.violations).padEnd(20)}${ps.violation}`,
    });
  }
  lines.push({ text: '-' });
  return lines;
}

export function showPortSecurityInterface(state: NetworkState, device: Device, ifaceName: string): TerminalLine[] {
  const iface = device.interfaces.find((item) => item.name === ifaceName);
  if (!iface) return [{ text: `% Interface ${ifaceName} introuvable.`, tone: 'error' }];
  const ps = iface.portSecurity;
  const macs = effectivePortMacs(state, device, iface);
  const status = !ps?.enabled ? 'Disabled' : iface.errDisabled ? 'Secure-shutdown' : 'Secure-up';
  return [
    { text: `Port Security              : ${ps?.enabled ? 'Enabled' : 'Disabled'}` },
    { text: `Port Status                : ${status}` },
    { text: `Violation Mode             : ${(ps?.violation ?? 'shutdown').replace(/^./, (char) => char.toUpperCase())}` },
    { text: `Aging Time                 : 0 mins` },
    { text: `Aging Type                 : Absolute` },
    { text: `SecureStatic Address Aging : Disabled` },
    { text: `Maximum MAC Addresses      : ${ps?.max ?? 1}` },
    { text: `Total MAC Addresses        : ${macs.length}` },
    { text: `Configured MAC Addresses   : 0` },
    { text: `Sticky MAC Addresses       : ${ps?.sticky ? macs.length : 0}` },
    { text: `Last Source Address:Vlan   : ${macs[macs.length - 1] ?? '0000.0000.0000'}:${iface.accessVlan ?? 1}` },
    { text: `Security Violation Count   : ${ps?.violations ?? 0}` },
  ];
}

export function showAccessLists(device: Device, name?: string): TerminalLine[] {
  const acls = (device.accessLists ?? []).filter((acl) => !name || acl.name.toLowerCase() === name.toLowerCase());
  if (acls.length === 0) return [{ text: name ? `% ACL ${name} introuvable.` : 'Aucune ACL configurée.', tone: name ? 'error' : 'muted' }];
  const lines: TerminalLine[] = [];
  acls.forEach((acl, index) => {
    if (index > 0) lines.push({ text: '' });
    lines.push({ text: `${acl.type === 'standard' ? 'Standard' : 'Extended'} IP access list ${acl.name}` });
    if (acl.entries.length === 0) lines.push({ text: '    (aucune entrée : tout le trafic est refusé)', tone: 'muted' });
    for (const entry of acl.entries) lines.push({ text: formatAclEntry(entry, '    ') });
  });
  return lines;
}

function shortIface(name: string): string {
  if (/^Gi/i.test(name)) return `Gig ${name.slice(2)}`;
  if (/^Fa/i.test(name)) return `Fas ${name.slice(2)}`;
  return name;
}

export function showCdpNeighbors(state: NetworkState, device: Device): TerminalLine[] {
  if (device.kind === 'pc' || device.kind === 'server') {
    return [{ text: "% CDP n'est pas disponible sur ce poste.", tone: 'error' }];
  }
  const lines: TerminalLine[] = [
    { text: 'Capability Codes: R - Router, T - Trans Bridge, B - Source Bridge, S - Switch, I - IGMP, r - Repeater' },
    { text: '' },
    { text: `${'Device ID'.padEnd(17)}${'Local Intrfce'.padEnd(18)}${'Holdtme'.padEnd(11)}${'Capability'.padEnd(12)}${'Platform'.padEnd(14)}Port ID` },
  ];
  let count = 0;
  for (const iface of device.interfaces) {
    const peer = getLinkedPeer(state, device, iface);
    if (!peer || (peer.device.kind !== 'switch' && peer.device.kind !== 'router')) continue;
    count += 1;
    const capability = peer.device.kind === 'router' ? 'R S' : 'S I';
    const platform = peer.device.kind === 'router' ? 'ISR4331' : 'WS-C2960-';
    lines.push({
      text: `${peer.device.hostname.padEnd(17)}${shortIface(iface.name).padEnd(18)}${'170'.padEnd(11)}${capability.padEnd(12)}${platform.padEnd(14)}${shortIface(peer.iface.name)}`,
    });
  }
  if (count === 0) lines.push({ text: 'Aucun voisin CDP détecté.', tone: 'muted' });
  return lines;
}

export function showVersion(device: Device): TerminalLine[] {
  const model = device.kind === 'switch' ? 'C2960-24TT' : 'ISR4331';
  return [
    { text: 'Netelier IOS simulé, version 15.2(4)E10, RELEASE SOFTWARE (fc1)' },
    { text: `Matériel simulé : ${device.kind === 'switch' ? 'commutateur' : 'routeur'} ${model} (${device.name})` },
    { text: `Adresse MAC : ${macFor(device.id)}` },
    { text: '' },
    { text: 'Configuration register is 0x2102' },
  ];
}

export function showHistory(session: CliSession): TerminalLine[] {
  if (session.history.length === 0) return [{ text: 'Aucune commande dans l’historique.', tone: 'muted' }];
  return session.history.map((command, index) => ({ text: `${String(index + 1).padStart(3)}  ${command}` }));
}
