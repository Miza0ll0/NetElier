import { isHost } from '../types';
import type {
  CliSession,
  CommandEffect,
  CommandResult,
  Device,
  InterfaceConfig,
  NetworkState,
  PingFailCode,
  PingResult,
  StaticRoute,
  TerminalLine,
  Tone,
} from '../types';
import { intToIp, ipToInt, maskFromPrefix, prefixFromMask, sameSubnet } from './subnet';

/* -------------------------------------------------------------------------- */
/*  Utilitaires d'état                                                        */
/* -------------------------------------------------------------------------- */

export function cloneState(state: NetworkState): NetworkState {
  return JSON.parse(JSON.stringify(state)) as NetworkState;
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
  if (iface.shutdown) return false;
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
  code?: 'no-route' | 'l2' | 'ttl' | 'loop';
  failedAt?: string;
};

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
): Delivery {
  const device = state.devices[deviceId];
  if (!device) return { ok: false, path: [deviceId], code: 'l2', failedAt: deviceId };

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

  const hit = deliverFrameTo(state, device, route.egressIface, null, route.nextHopIp);
  if (!hit) return { ok: false, path: [deviceId], code: 'l2', failedAt: deviceId };

  const nextDevice = hit.device;
  if (nextDevice.interfaces.some((iface) => iface.ip === dstIp && !iface.shutdown)) {
    return { ok: true, dstDeviceId: nextDevice.id, path: [deviceId, nextDevice.id] };
  }

  if (nextDevice.kind !== 'router') {
    return { ok: false, path: [deviceId, nextDevice.id], code: 'l2', failedAt: nextDevice.id };
  }

  const rest = routePacket(state, nextDevice.id, dstIp, ttl - 1, visited);
  return { ...rest, path: [deviceId, ...rest.path] };
}

function explainFailure(
  state: NetworkState,
  code: 'no-route' | 'l2' | 'ttl' | 'loop',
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

  const request = routePacket(state, source.id, dstIp, 16, new Set<string>());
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
  const reply = routePacket(state, destination.id, srcIp, 16, new Set<string>());
  const combinedPath = [...request.path, ...reply.path];

  if (!reply.ok) {
    const code = reply.code ?? 'no-route';
    const reasonCode: PingFailCode =
      code === 'no-route' ? 'reply-no-route' : code === 'l2' ? 'reply-l2' : code === 'ttl' ? 'reply-ttl' : 'reply-loop';
    let reason: string;
    if (code === 'no-route') {
      reason = `La requête atteint ${destination.name}, mais la réponse ne trouve pas de route de retour vers ${srcIp}.`;
    } else if (code === 'l2') {
      reason = `La requête atteint ${destination.name}, mais la réponse ne revient pas (VLAN, trunk ou passerelle).`;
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
    case 'vlan':
      return `${device.hostname}(config-vlan)#`;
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
          text: `Tapez 'enable' puis 'configure terminal' pour configurer ${device.kind === 'switch' ? 'le commutateur' : 'le routeur'}.`,
          tone: 'muted',
        },
        {
          text: "'help' affiche l'aide · 'show running-config' affiche la configuration.",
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
  if (iface.shutdown) return 'disabled';
  return physicalUp(state, device, iface) ? 'connected' : 'notconnect';
}

function showVlanBrief(device: Device): TerminalLine[] {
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

function showInterfacesStatus(state: NetworkState, device: Device): TerminalLine[] {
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

function showInterfacesTrunk(state: NetworkState, device: Device): TerminalLine[] {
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

function showIpInterfaceBrief(state: NetworkState, device: Device): TerminalLine[] {
  if (device.kind === 'switch' && !device.interfaces.some((iface) => iface.ip)) {
    return [{ text: 'Aucune interface IP configurée (commutateur de niveau 2).', tone: 'muted' }];
  }
  const lines: TerminalLine[] = [
    {
      text: `${'Interface'.padEnd(12)}${'IP-Address'.padEnd(16)}${'OK?'.padEnd(5)}${'Method'.padEnd(8)}${'Status'.padEnd(22)}Protocol`,
    },
  ];
  for (const iface of device.interfaces) {
    const hasIp = Boolean(iface.ip);
    let status: string;
    if (iface.shutdown) status = 'administratively down';
    else if (physicalUp(state, device, iface)) status = 'up';
    else status = 'down';
    const protocol = status === 'up' ? 'up' : 'down';
    lines.push({
      text: `${iface.name.padEnd(12)}${(iface.ip ?? 'unassigned').padEnd(16)}${(hasIp ? 'YES' : 'NO').padEnd(5)}${(hasIp ? 'manual' : 'unset').padEnd(8)}${status.padEnd(22)}${protocol}`,
    });
  }
  return lines;
}

function showIpRoute(device: Device): TerminalLine[] {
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

function showRunningConfig(device: Device): TerminalLine[] {
  const lines: TerminalLine[] = [{ text: `hostname ${device.hostname}` }];
  const vlans = getVlans(device)
    .filter((vlan) => vlan.id !== 1)
    .sort((a, b) => a.id - b.id);

  if (device.kind === 'switch' && vlans.length > 0) {
    lines.push({ text: '!' });
    for (const vlan of vlans) {
      lines.push({ text: `vlan ${vlan.id}` });
      lines.push({ text: ` name ${vlan.name}` });
    }
  }

  for (const iface of device.interfaces) {
    lines.push({ text: '!' });
    lines.push({ text: `interface ${iface.name}` });
    if (iface.description) lines.push({ text: ` description ${iface.description}` });

    if (device.kind === 'router') {
      if (iface.ip && iface.mask) lines.push({ text: ` ip address ${iface.ip} ${iface.mask}` });
      lines.push({ text: iface.shutdown ? ' shutdown' : ' no shutdown' });
    } else {
      if (iface.mode === 'trunk') {
        lines.push({ text: ' switchport mode trunk' });
        if (iface.trunkAllowed != null) {
          lines.push({ text: ` switchport trunk allowed vlan ${compressVlanRanges(iface.trunkAllowed)}` });
        }
        if (iface.nativeVlan != null && iface.nativeVlan !== 1) {
          lines.push({ text: ` switchport trunk native vlan ${iface.nativeVlan}` });
        }
      } else {
        if (iface.mode === 'access') lines.push({ text: ' switchport mode access' });
        if (iface.mode === 'access' || (iface.accessVlan ?? 1) !== 1) {
          lines.push({ text: ` switchport access vlan ${iface.accessVlan ?? 1}` });
        }
      }
      if (iface.shutdown) lines.push({ text: ' shutdown' });
    }
  }

  const routes = device.routes ?? [];
  if (routes.length > 0) {
    lines.push({ text: '!' });
    for (const route of routes) {
      lines.push({ text: `ip route ${route.network} ${route.mask} ${route.nextHop}` });
    }
  }

  return lines;
}

function showOutput(rest: string, state: NetworkState, device: Device): TerminalLine[] {
  if (/^(vlan brief|vlan br|vlan)$/.test(rest)) return showVlanBrief(device);
  if (/^(interfaces? status|int status|int stat)$/.test(rest)) return showInterfacesStatus(state, device);
  if (/^(interfaces? trunk|int trunk)$/.test(rest)) return showInterfacesTrunk(state, device);
  if (/^ip (interface brief|int brief|int br|interface)$/.test(rest)) return showIpInterfaceBrief(state, device);
  if (/^(ip route|ip ro)$/.test(rest)) return showIpRoute(device);
  if (/^(running-config|run|running|run-config)$/.test(rest)) return showRunningConfig(device);
  if (/^version$/.test(rest)) {
    return [
      { text: 'Netelier IOS simulé, version 1.0' },
      { text: `Matériel simulé : ${device.kind === 'switch' ? 'commutateur' : 'routeur'} ${device.name}` },
    ];
  }
  const hint =
    device.kind === 'switch'
      ? 'show vlan brief, show interfaces trunk, show interfaces status, show running-config'
      : 'show ip route, show ip interface brief, show running-config';
  return [{ text: `% Commande show non reconnue. Essayez : ${hint}.`, tone: 'error' }];
}

/* -------------------------------------------------------------------------- */
/*  Aide                                                                      */
/* -------------------------------------------------------------------------- */

function helpLines(device: Device, session: CliSession): TerminalLine[] {
  const lines: TerminalLine[] = [];
  const add = (command: string, description: string) => {
    lines.push({ text: `  ${command.padEnd(46)} ${description}` });
  };

  if (isHost(device)) {
    lines.push({ text: 'Commandes disponibles :', tone: 'info' });
    add('ipconfig', 'afficher IP, masque et passerelle');
    add('ping <ip | nom>', 'tester la connectivité (5 paquets)');
    add('clear', 'effacer la console');
    add('help', 'afficher cette aide');
    return lines;
  }

  if (session.mode === 'user') {
    lines.push({ text: 'Mode utilisateur — commandes disponibles :', tone: 'info' });
    add('enable', 'passer en mode privilégié');
    add('show running-config', 'inspecter la configuration');
    add("show vlan brief / show ip route", 'selon le type de périphérique');
    add('ping <ip | nom>', 'tester la connectivité');
    add('clear', 'effacer la console');
    add('help', 'afficher cette aide');
  } else if (session.mode === 'priv') {
    lines.push({ text: 'Mode privilégié — commandes disponibles :', tone: 'info' });
    add('configure terminal', 'entrer en mode configuration globale');
    if (device.kind === 'switch') {
      add('show vlan brief', 'VLAN et ports access');
      add('show interfaces trunk', 'trunks, VLAN autorisés et actifs');
      add('show interfaces status', 'état des ports');
    } else {
      add('show ip route', 'table de routage');
      add('show ip interface brief', 'état des interfaces');
    }
    add('show running-config', 'configuration active');
    add('ping <ip | nom>', 'tester la connectivité');
    add('disable', 'revenir en mode utilisateur');
    add('clear', 'effacer la console');
  } else if (session.mode === 'config') {
    lines.push({ text: 'Mode configuration globale :', tone: 'info' });
    add('hostname <nom>', 'renommer le périphérique');
    if (device.kind === 'switch') {
      add('vlan <id>', 'créer un VLAN et entrer dans sa configuration');
      add('no vlan <id>', 'supprimer un VLAN');
    } else {
      add('ip route <réseau> <masque> <passerelle>', 'ajouter une route statique');
      add('no ip route <réseau> <masque>', 'supprimer une route statique');
    }
    add('interface <port>', 'configurer une interface (ex. fa0/1, gi0/1)');
    add('do show <commande>', 'lancer une commande show sans quitter le mode');
    add('end', 'revenir au mode privilégié');
    add('exit', 'remonter d’un niveau');
  } else if (session.mode === 'interface') {
    lines.push({ text: `Mode configuration d'interface — ${session.ctx} :`, tone: 'info' });
    add('description <texte>', 'décrire le port');
    add('shutdown / no shutdown', 'désactiver / activer le port');
    if (device.kind === 'switch') {
      add('switchport mode access', 'mode port vers un poste');
      add('switchport access vlan <id>', 'affecter le port à un VLAN');
      add('switchport mode trunk', 'mode lien entre commutateurs');
      add('switchport trunk allowed vlan <liste>', 'restreindre les VLAN autorisés');
      add('switchport trunk allowed vlan add <liste>', 'ajouter des VLAN autorisés');
    } else {
      add('ip address <ip> <masque>', 'adresser l’interface');
      add('no ip address', 'retirer l’adresse IP');
    }
    add('exit', 'revenir en mode configuration globale');
    add('end', 'revenir au mode privilégié');
  } else if (session.mode === 'vlan') {
    lines.push({ text: `Configuration du VLAN ${session.ctx} :`, tone: 'info' });
    add('name <nom>', 'nommer le VLAN');
    add('exit', 'revenir en mode configuration globale');
    add('end', 'revenir au mode privilégié');
  }

  return lines;
}

/* -------------------------------------------------------------------------- */
/*  Analyse des arguments                                                     */
/* -------------------------------------------------------------------------- */

function normalizeInterfaceName(raw: string, device: Device): string | null {
  const compact = raw.trim().toLowerCase().replace(/\s+/g, '');
  const direct = device.interfaces.find((iface) => iface.name.toLowerCase() === compact);
  if (direct) return direct.name;

  const match = compact.match(/^([a-z]+)(\d+(?:\/\d+)?)$/);
  if (!match) return null;
  const [, prefix, number] = match;
  let canonical: string | null = null;
  if (prefix === 'fa' || prefix === 'f' || prefix === 'fastethernet' || prefix === 'fast') {
    canonical = `Fa${number}`;
  } else if (
    prefix === 'gi' ||
    prefix === 'g' ||
    prefix === 'gig' ||
    prefix === 'gigabit' ||
    prefix === 'gigabitethernet'
  ) {
    canonical = `Gi${number}`;
  } else if (prefix === 'eth' || prefix === 'ethernet' || prefix === 'e') {
    canonical = `Fa${number}`;
  }
  if (!canonical) return null;
  return device.interfaces.find((iface) => iface.name.toLowerCase() === canonical!.toLowerCase())?.name ?? null;
}

function normalizeMaskArg(arg: string): string | null {
  if (/^\d{1,2}$/.test(arg)) {
    const prefix = Number(arg);
    return prefix >= 0 && prefix <= 32 ? maskFromPrefix(prefix) : null;
  }
  const value = ipToInt(arg);
  if (value === null) return null;
  if (prefixFromMask(arg) === null) return null;
  return intToIp(value);
}

function parseVlanList(input: string): number[] | null {
  const tokens = input
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  const set = new Set<number>();
  for (const token of tokens) {
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end > 4094 || start > end) return null;
    for (let value = start; value <= end; value += 1) set.add(value);
  }
  return [...set].sort((a, b) => a - b);
}

function parseRouteSpec(
  input: string,
  requireNextHop: boolean,
): { network: string; mask: string; nextHop?: string } | { error: string } {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return {
      error: 'Syntaxe : ip route <réseau> <masque> <passerelle> (ou ip route <réseau>/<préfixe> <passerelle>).',
    };
  }

  let networkRaw: string;
  let maskRaw: string;
  let nextHopRaw: string | undefined;

  if (tokens[0].includes('/')) {
    const [networkPart, prefixPart, extra] = tokens[0].split('/');
    if (extra !== undefined) return { error: 'Préfixe CIDR invalide.' };
    networkRaw = networkPart;
    maskRaw = prefixPart ?? '';
    nextHopRaw = tokens[1];
  } else {
    networkRaw = tokens[0];
    maskRaw = tokens[1] ?? '';
    nextHopRaw = tokens[2];
  }

  const networkValue = ipToInt(networkRaw);
  if (networkValue === null) return { error: `Adresse réseau invalide : ${networkRaw}.` };

  const mask = normalizeMaskArg(maskRaw);
  if (!mask) {
    return { error: `Masque invalide : ${maskRaw || 'absent'}. Exemple : 255.255.255.0.` };
  }

  const network = intToIp((networkValue & ipToInt(mask)!) >>> 0);

  if (requireNextHop) {
    const nextHopValue = nextHopRaw ? ipToInt(nextHopRaw) : null;
    if (nextHopValue === null) {
      return {
        error: 'Passerelle invalide. Exemple : ip route 192.168.2.0 255.255.255.0 10.0.0.2.',
      };
    }
    return { network, mask, nextHop: intToIp(nextHopValue) };
  }

  return { network, mask };
}

/* -------------------------------------------------------------------------- */
/*  Interpréteur de commandes                                                 */
/* -------------------------------------------------------------------------- */

export function executeCommand(
  state: NetworkState,
  deviceId: string,
  session: CliSession,
  rawInput: string,
): CommandResult {
  const raw = rawInput.trim();
  const device = state.devices[deviceId];
  if (!device || !raw) return { state, session };

  const cmd = raw.toLowerCase().replace(/\s+/g, ' ');

  if (cmd === 'clear' || cmd === 'cls') {
    return { state, session: { ...session, lines: [] } };
  }

  const appended: TerminalLine[] = [
    { text: `${getPrompt(device, session)} ${raw}`, tone: 'input' },
  ];
  let nextState = state;
  let effect: CommandEffect | undefined;
  let nextMode = session.mode;
  let nextCtx = session.ctx;

  const write = (text = '', tone: Tone = 'output') => appended.push({ text, tone });
  const fail = (text: string) => appended.push({ text, tone: 'error' });

  const finish = (): CommandResult => {
    const lines = [...session.lines, ...appended].slice(-500);
    return {
      state: nextState,
      effect,
      session: {
        mode: nextMode,
        ctx: nextCtx,
        lines,
        history: [...session.history, raw].slice(-80),
      },
    };
  };

  const handlePing = (targetRaw?: string) => {
    if (!targetRaw) {
      fail('Usage : ping <adresse IP | nom>');
      return;
    }
    const resolved = resolvePingTarget(state, targetRaw);
    if (!resolved.ip) {
      fail(`% ${resolved.error ?? 'Hôte introuvable.'}`);
      return;
    }
    const result = testPing(state, deviceId, resolved.ip);
    for (const line of formatPingLines(result, resolved.ip)) {
      write(line.text, line.tone);
    }
    effect = { type: 'ping', ok: result.ok, path: result.path, received: result.received };
  };

  /* ------------------------------ Hôtes ---------------------------------- */
  if (isHost(device)) {
    if (cmd === 'help' || cmd === '?') {
      for (const line of helpLines(device, session)) write(line.text, line.tone);
      return finish();
    }
    if (cmd === 'ipconfig' || cmd === 'ipconfig /all' || cmd === 'ifconfig' || cmd === 'ip addr') {
      device.interfaces.forEach((iface, index) => {
        if (index > 0) write('');
        write(`Interface ${iface.name}`, 'info');
        write(`  Adresse IP ....... : ${iface.ip ?? 'non configurée'}`);
        write(`  Masque ........... : ${iface.mask ?? '—'}`);
        write(`  Passerelle ....... : ${device.gateway ?? '—'}`);
        write(`  État ............. : ${iface.shutdown ? 'down' : 'up'}`);
      });
      return finish();
    }
    if (cmd === 'ping' || cmd.startsWith('ping ')) {
      handlePing(raw.split(/\s+/)[1]);
      return finish();
    }
    if (cmd === 'enable') {
      fail("% Le poste n'utilise pas de mode enable. Tapez 'help' pour les commandes disponibles.");
      return finish();
    }
    fail(`% Commande inconnue. Tapez 'help' pour la liste des commandes.`);
    return finish();
  }

  /* ------------------------- Commandes communes -------------------------- */
  if (cmd === 'help' || cmd === '?') {
    for (const line of helpLines(device, session)) write(line.text, line.tone);
    return finish();
  }

  if (cmd === 'enable') {
    if (nextMode === 'user') nextMode = 'priv';
    return finish();
  }

  if (cmd === 'disable') {
    if (nextMode === 'priv') {
      nextMode = 'user';
    } else if (nextMode === 'user') {
      fail('% Déjà en mode utilisateur.');
    } else {
      fail("% Terminez la configuration avec 'end' avant de quitter le mode privilégié.");
    }
    return finish();
  }

  if (/^(configure terminal|conf t|config t|configure t)$/.test(cmd)) {
    if (nextMode === 'priv') {
      nextMode = 'config';
      nextCtx = undefined;
    } else if (nextMode === 'user') {
      fail("% Passez d'abord en mode privilégié : tapez 'enable'.");
    } else {
      fail("% Déjà en mode configuration. Tapez 'end' pour revenir au mode privilégié.");
    }
    return finish();
  }

  if (cmd === 'end') {
    if (nextMode === 'config' || nextMode === 'interface' || nextMode === 'vlan') {
      nextMode = 'priv';
      nextCtx = undefined;
    }
    return finish();
  }

  if (cmd === 'exit') {
    if (nextMode === 'interface' || nextMode === 'vlan') {
      nextMode = 'config';
      nextCtx = undefined;
    } else if (nextMode === 'config') {
      nextMode = 'priv';
      nextCtx = undefined;
    } else if (nextMode === 'priv') {
      nextMode = 'user';
      nextCtx = undefined;
    }
    return finish();
  }

  /* ------------------------------ show ----------------------------------- */
  if (cmd === 'show' || cmd.startsWith('show ') || ((cmd === 'do show' || cmd.startsWith('do show ')) && nextMode !== 'user' && nextMode !== 'priv')) {
    if (nextMode === 'config' || nextMode === 'interface' || nextMode === 'vlan') {
      if (cmd.startsWith('do show')) {
        const rest = cmd.replace(/^do show\s*/, '').trim();
        for (const line of showOutput(rest, nextState, nextState.devices[deviceId])) {
          write(line.text, line.tone);
        }
      } else {
        fail("% Commande show indisponible dans ce mode. Tapez 'end' puis réessayez (ou utilisez 'do show ...').");
      }
      return finish();
    }
    const rest = cmd.replace(/^show\s*/, '').trim();
    for (const line of showOutput(rest, nextState, nextState.devices[deviceId])) {
      write(line.text, line.tone);
    }
    return finish();
  }

  /* ------------------------------ ping ----------------------------------- */
  if ((nextMode === 'user' || nextMode === 'priv') && (cmd === 'ping' || cmd.startsWith('ping '))) {
    handlePing(raw.split(/\s+/)[1]);
    return finish();
  }

  /* --------------------------- Mode VLAN --------------------------------- */
  if (nextMode === 'vlan') {
    const vlanId = Number(nextCtx);
    const currentVlans = getVlans(nextState.devices[deviceId]);
    const currentVlan = currentVlans.find((vlan) => vlan.id === vlanId);

    if (!currentVlan) {
      fail('% VLAN introuvable. Tapez "exit" pour revenir en mode configuration.');
      return finish();
    }

    const nameMatch = raw.match(/^name\s+(.+)$/i);
    if (nameMatch) {
      const name = nameMatch[1].trim();
      if (!name) {
        fail('% Syntaxe : name <nom du VLAN>.');
        return finish();
      }
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      const allVlans = draftDevice.vlans ?? getVlans(draftDevice);
      draftDevice.vlans = allVlans.some((vlan) => vlan.id === vlanId)
        ? allVlans
        : [...allVlans, { id: vlanId, name: `VLAN${String(vlanId).padStart(4, '0')}` }];
      const target = draftDevice.vlans.find((vlan) => vlan.id === vlanId)!;
      target.name = name;
      nextState = draft;
      return finish();
    }

    if (/^no name$/i.test(cmd)) {
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      const target = (draftDevice.vlans ?? []).find((vlan) => vlan.id === vlanId);
      if (target) target.name = `VLAN${String(vlanId).padStart(4, '0')}`;
      nextState = draft;
      return finish();
    }

    fail("% Commande non reconnue en configuration de VLAN. Utilisez 'name <nom>' ou 'exit'.");
    return finish();
  }

  /* ------------------------- Mode interface ------------------------------ */
  if (nextMode === 'interface') {
    const ifaceName = nextCtx;
    const draftDevice = nextState.devices[deviceId];
    const currentIface = draftDevice.interfaces.find((iface) => iface.name === ifaceName);
    if (!currentIface) {
      fail('% Interface introuvable. Tapez "exit" pour revenir en mode configuration.');
      return finish();
    }

    const mutateIface = (mutator: (iface: InterfaceConfig, draftDevice: Device) => void) => {
      const draft = cloneState(nextState);
      const draftDev = draft.devices[deviceId];
      const target = draftDev.interfaces.find((iface) => iface.name === ifaceName)!;
      mutator(target, draftDev);
      nextState = draft;
    };

    const isSwitchportCommand = /^(?:switchport|sw)\b/.test(cmd);

    if (isSwitchportCommand && draftDevice.kind !== 'switch') {
      fail('% Commande réservée aux ports de commutateur.');
      return finish();
    }

    const descriptionMatch = raw.match(/^description\s+(.+)$/i);
    if (descriptionMatch) {
      mutateIface((iface) => {
        iface.description = descriptionMatch[1].trim();
      });
      return finish();
    }

    if (/^no description$/i.test(cmd)) {
      mutateIface((iface) => {
        iface.description = undefined;
      });
      return finish();
    }

    if (/^shutdown$/.test(cmd)) {
      mutateIface((iface) => {
        iface.shutdown = true;
      });
      return finish();
    }

    if (/^no sh(?:utdown)?$/.test(cmd)) {
      mutateIface((iface) => {
        iface.shutdown = false;
      });
      return finish();
    }

    if (draftDevice.kind === 'switch') {
      const modeMatch = cmd.match(/^(?:switchport|sw) mode (access|trunk|dynamic)$/);
      if (modeMatch) {
        const chosen = modeMatch[1] as 'access' | 'trunk' | 'dynamic';
        mutateIface((iface) => {
          iface.mode = chosen;
          if (chosen === 'trunk' && iface.trunkAllowed === undefined) iface.trunkAllowed = null;
          if (chosen !== 'trunk' && iface.accessVlan === undefined) iface.accessVlan = 1;
        });
        return finish();
      }

      const accessVlanMatch = cmd.match(/^(?:switchport|sw) access vlan (\d+)$/);
      if (accessVlanMatch) {
        const vlanId = Number(accessVlanMatch[1]);
        if (vlanId < 1 || vlanId > 4094) {
          fail('% Identifiant de VLAN invalide (1 à 4094).');
          return finish();
        }
        if (!getVlans(draftDevice).some((vlan) => vlan.id === vlanId)) {
          fail(`% Le VLAN ${vlanId} n'existe pas. Créez-le d'abord : vlan ${vlanId}.`);
          return finish();
        }
        mutateIface((iface) => {
          iface.accessVlan = vlanId;
        });
        return finish();
      }

      if (/^no (?:switchport|sw) access vlan$/.test(cmd)) {
        mutateIface((iface) => {
          iface.accessVlan = 1;
        });
        return finish();
      }

      const allowedMatch = cmd.match(/^(?:switchport|sw) trunk allowed vlan (.+)$/);
      if (allowedMatch) {
        const expression = allowedMatch[1].trim();
        let nextAllowed: number[] | null;

        if (expression === 'all') {
          nextAllowed = null;
        } else if (expression === 'none') {
          nextAllowed = [];
        } else if (expression.startsWith('add ') || expression.startsWith('remove ')) {
          const isAdd = expression.startsWith('add ');
          const list = parseVlanList(expression.slice(isAdd ? 4 : 7));
          if (!list) {
            fail('% Liste de VLAN invalide. Exemple : switchport trunk allowed vlan add 20.');
            return finish();
          }
          const existing = currentIface.trunkAllowed == null ? allVlanIds() : [...currentIface.trunkAllowed];
          if (isAdd) {
            nextAllowed = [...new Set([...existing, ...list])].sort((a, b) => a - b);
          } else {
            const toRemove = new Set(list);
            nextAllowed = existing.filter((id) => !toRemove.has(id));
          }
        } else {
          const list = parseVlanList(expression);
          if (!list) {
            fail('% Liste de VLAN invalide. Exemple : switchport trunk allowed vlan 10,20.');
            return finish();
          }
          nextAllowed = list;
        }

        mutateIface((iface) => {
          iface.trunkAllowed = nextAllowed;
        });
        return finish();
      }

      if (/^no (?:switchport|sw) trunk allowed vlan$/.test(cmd)) {
        mutateIface((iface) => {
          iface.trunkAllowed = null;
        });
        return finish();
      }

      const nativeMatch = cmd.match(/^(?:switchport|sw) trunk native vlan (\d+)$/);
      if (nativeMatch) {
        const vlanId = Number(nativeMatch[1]);
        if (vlanId < 1 || vlanId > 4094) {
          fail('% Identifiant de VLAN invalide (1 à 4094).');
          return finish();
        }
        if (!getVlans(draftDevice).some((vlan) => vlan.id === vlanId)) {
          fail(`% Le VLAN ${vlanId} n'existe pas. Créez-le d'abord : vlan ${vlanId}.`);
          return finish();
        }
        mutateIface((iface) => {
          iface.nativeVlan = vlanId;
        });
        return finish();
      }

      if (/^no (?:switchport|sw) trunk native vlan$/.test(cmd)) {
        mutateIface((iface) => {
          iface.nativeVlan = 1;
        });
        return finish();
      }

      if (/^ip address\b/.test(cmd)) {
        fail("% Un commutateur de niveau 2 ne configure pas d'adresse IP sur ses ports.");
        return finish();
      }

      if (isSwitchportCommand) {
        fail('% Commande switchport non reconnue. Exemples : switchport mode access, switchport access vlan 10, switchport mode trunk, switchport trunk allowed vlan 10,20.');
        return finish();
      }
    }

    if (draftDevice.kind === 'router') {
      if (/^ip route\b/.test(cmd)) {
        fail("% Tapez 'exit' puis configurez la route en mode configuration globale : ip route ...");
        return finish();
      }

      const ipAddressMatch = cmd.match(/^ip address (\d+\.\d+\.\d+\.\d+) (\S+)$/);
      if (ipAddressMatch) {
        const ipValue = ipToInt(ipAddressMatch[1]);
        const mask = normalizeMaskArg(ipAddressMatch[2]);
        if (ipValue === null || !mask) {
          fail('% Adresse IP ou masque invalide. Exemple : ip address 192.168.1.1 255.255.255.0.');
          return finish();
        }
        mutateIface((iface) => {
          iface.ip = intToIp(ipValue);
          iface.mask = mask;
        });
        return finish();
      }

      if (/^no ip address$/.test(cmd)) {
        mutateIface((iface) => {
          iface.ip = undefined;
          iface.mask = undefined;
        });
        return finish();
      }

      if (/^no switchport\b/.test(cmd) || isSwitchportCommand) {
        fail('% Commande réservée aux ports de commutateur.');
        return finish();
      }
    }

    fail("% Commande non reconnue en mode interface. Tapez 'exit' ou 'help'.");
    return finish();
  }

  /* ---------------------- Mode configuration globale --------------------- */
  if (nextMode === 'config') {
    const hostnameMatch = raw.match(/^hostname\s+(\S+)\s*$/i);
    if (hostnameMatch) {
      const draft = cloneState(nextState);
      draft.devices[deviceId].hostname = hostnameMatch[1];
      nextState = draft;
      return finish();
    }

    const vlanMatch = cmd.match(/^vlan (\d+)$/);
    if (vlanMatch) {
      if (device.kind !== 'switch') {
        fail("% Ce périphérique n'est pas un commutateur : il ne crée pas de VLAN.");
        return finish();
      }
      const vlanId = Number(vlanMatch[1]);
      if (vlanId < 1 || vlanId > 4094) {
        fail('% Identifiant de VLAN invalide (1 à 4094).');
        return finish();
      }
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      const vlans = draftDevice.vlans ?? getVlans(draftDevice);
      if (!vlans.some((vlan) => vlan.id === vlanId)) {
        vlans.push({ id: vlanId, name: `VLAN${String(vlanId).padStart(4, '0')}` });
      }
      draftDevice.vlans = vlans;
      nextState = draft;
      nextMode = 'vlan';
      nextCtx = String(vlanId);
      return finish();
    }

    const noVlanMatch = cmd.match(/^no vlan (\d+)$/);
    if (noVlanMatch) {
      if (device.kind !== 'switch') {
        fail("% Ce périphérique n'est pas un commutateur : il ne gère pas de VLAN.");
        return finish();
      }
      const vlanId = Number(noVlanMatch[1]);
      if (vlanId === 1) {
        fail('% Le VLAN 1 par défaut ne peut pas être supprimé.');
        return finish();
      }
      if (!getVlans(device).some((vlan) => vlan.id === vlanId)) {
        fail(`% Le VLAN ${vlanId} n'existe pas.`);
        return finish();
      }
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      draftDevice.vlans = getVlans(draftDevice).filter((vlan) => vlan.id !== vlanId);
      for (const iface of draftDevice.interfaces) {
        if ((iface.accessVlan ?? 1) === vlanId) iface.accessVlan = 1;
      }
      nextState = draft;
      return finish();
    }

    const interfaceMatch = raw.match(/^(?:interface|int)\s+(\S+)\s*$/i);
    if (interfaceMatch) {
      const actualName = normalizeInterfaceName(interfaceMatch[1], device);
      if (!actualName) {
        fail(`% Interface introuvable. Interfaces disponibles : ${device.interfaces.map((iface) => iface.name).join(', ')}.`);
        return finish();
      }
      nextMode = 'interface';
      nextCtx = actualName;
      return finish();
    }

    if (/^ip route\b/.test(cmd)) {
      if (device.kind !== 'router') {
        fail("% Seul un routeur peut recevoir des routes IP.");
        return finish();
      }
      const spec = parseRouteSpec(raw.replace(/^ip\s+route\b/i, '').trim(), true);
      if ('error' in spec) {
        fail(`% ${spec.error}`);
        return finish();
      }
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      const routes = draftDevice.routes ?? [];
      const existingIndex = routes.findIndex(
        (route) => route.network === spec.network && route.mask === spec.mask,
      );
      const newRoute: StaticRoute = {
        network: spec.network,
        mask: spec.mask,
        nextHop: spec.nextHop!,
      };
      if (existingIndex >= 0) routes[existingIndex] = newRoute;
      else routes.push(newRoute);
      draftDevice.routes = routes;
      nextState = draft;
      return finish();
    }

    if (/^no ip route\b/.test(cmd)) {
      if (device.kind !== 'router') {
        fail("% Ce périphérique n'est pas un routeur.");
        return finish();
      }
      const spec = parseRouteSpec(raw.replace(/^no\s+ip\s+route\b/i, '').trim(), false);
      if ('error' in spec) {
        fail(`% ${spec.error}`);
        return finish();
      }
      const draft = cloneState(nextState);
      const draftDevice = draft.devices[deviceId];
      draftDevice.routes = (draftDevice.routes ?? []).filter(
        (route) => !(route.network === spec.network && route.mask === spec.mask),
      );
      nextState = draft;
      return finish();
    }

    fail('% Commande inconnue. En mode configuration globale : hostname, vlan, interface, ip route. Tapez \'help\'.');
    return finish();
  }

  /* ------------------------- Modes user / priv --------------------------- */
  if (nextMode === 'user') {
    fail("% Commande inconnue ou indisponible en mode utilisateur. Tapez 'enable' puis 'configure terminal'.");
  } else {
    fail("% Commande inconnue en mode privilégié. Tapez 'configure terminal' avant de configurer, ou 'help'.");
  }
  return finish();
}
