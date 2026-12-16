import { useMemo, useState, type KeyboardEvent } from 'react';
import { CheckCircle2, Maximize2, Minimize2, Play, TriangleAlert } from 'lucide-react';
import type { Device, InterfaceConfig, NetworkState } from '../types';

export interface PingPulse {
  key: number;
  path: string[];
  ok: boolean;
}

export interface PingToast {
  key: number;
  ok: boolean;
  text: string;
}

interface TopologyPanelProps {
  state: NetworkState;
  activeDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  viewBox: string;
  pulse: PingPulse | null;
  pingToast: PingToast | null;
  onQuickPing: (sourceId: string, targetIp: string) => void;
}

interface TopoEdge {
  key: string;
  deviceA: Device;
  deviceB: Device;
  ifaceA: InterfaceConfig;
  ifaceB: InterfaceConfig;
}

interface Point {
  x: number;
  y: number;
}

const NODE_HALF_W = 74;
const NODE_HALF_H = 31;

const KIND_LABEL: Record<Device['kind'], string> = {
  pc: 'Poste',
  server: 'Serveur',
  switch: 'Commutateur',
  router: 'Routeur',
};

function glyphFor(device: Device): string {
  if (device.kind === 'pc') return 'PC';
  if (device.kind === 'switch') return 'SW';
  if (device.kind === 'router') return 'R';
  return 'SRV';
}

function edgePoint(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return from;
  const tx = dx !== 0 ? NODE_HALF_W / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const ty = dy !== 0 ? NODE_HALF_H / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const t = Math.min(tx, ty);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

function endpointLabel(edgePointValue: Point, otherPoint: Point): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  const dx = otherPoint.x - edgePointValue.x;
  const dy = otherPoint.y - edgePointValue.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const offset = 17;
  return {
    x: edgePointValue.x + ux * offset,
    y: edgePointValue.y + uy * offset + (Math.abs(uy) > 0.6 ? -5 : 4),
    anchor: ux > 0.32 ? 'start' : ux < -0.32 ? 'end' : 'middle',
  };
}

function deviceSummary(device: Device): string {
  if (device.kind === 'switch') {
    const count = device.vlans ? device.vlans.length : 1;
    return `L2 · ${count} VLAN`;
  }
  if (device.kind === 'router') {
    const count = device.routes?.length ?? 0;
    return `Routeur · ${count} route${count > 1 ? 's' : ''}`;
  }
  const active = device.interfaces.find((iface) => iface.ip && !iface.shutdown);
  return active?.ip ?? (device.kind === 'server' ? 'Serveur' : 'Sans adresse');
}

function deviceOnline(device: Device): boolean {
  return device.interfaces.some((iface) => iface.link && !iface.shutdown);
}

function buildEdges(state: NetworkState): TopoEdge[] {
  const edges: TopoEdge[] = [];
  const seen = new Set<string>();

  for (const device of Object.values(state.devices)) {
    for (const iface of device.interfaces) {
      if (!iface.link) continue;
      const peer = state.devices[iface.link.device];
      const peerIface = peer?.interfaces.find((item) => item.name === iface.link!.iface);
      if (!peer || !peerIface) continue;
      const key = [`${device.id}:${iface.name}`, `${peer.id}:${peerIface.name}`].sort().join('--');
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ key, deviceA: device, deviceB: peer, ifaceA: iface, ifaceB: peerIface });
    }
  }
  return edges;
}

export default function TopologyPanel({
  state,
  activeDeviceId,
  onSelectDevice,
  viewBox,
  pulse,
  pingToast,
  onQuickPing,
}: TopologyPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [sourceId, setSourceId] = useState('');
  const [targetKey, setTargetKey] = useState('');

  const devices = Object.values(state.devices);
  const edges = useMemo(() => buildEdges(state), [state]);
  const viewBoxSize = useMemo(() => {
    const parts = viewBox.split(/\s+/).map(Number);
    return { width: parts[2] || 720, height: parts[3] || 300 };
  }, [viewBox]);

  const endpoints = useMemo(() => {
    const list: { deviceId: string; deviceName: string; ip: string; label: string }[] = [];
    for (const device of devices) {
      const ips = [...new Set(device.interfaces.filter((iface) => iface.ip && !iface.shutdown).map((iface) => iface.ip!))];
      for (const ip of ips) {
        list.push({ deviceId: device.id, deviceName: device.name, ip, label: `${device.name} · ${ip}` });
      }
    }
    return list;
  }, [devices]);

  const sourceOptions = useMemo(() => {
    const list: { id: string; name: string; host: boolean }[] = [];
    const seen = new Set<string>();
    for (const device of devices) {
      if (device.kind === 'switch' || seen.has(device.id)) continue;
      if (!device.interfaces.some((iface) => iface.ip && !iface.shutdown)) continue;
      seen.add(device.id);
      list.push({ id: device.id, name: device.name, host: device.kind !== 'router' });
    }
    return list.sort((a, b) => Number(b.host) - Number(a.host));
  }, [devices]);

  const effectiveSource = sourceOptions.find((item) => item.id === sourceId)?.id ?? sourceOptions[0]?.id ?? '';
  const targetOptions = endpoints.filter((endpoint) => endpoint.deviceId !== effectiveSource);
  const effectiveTarget =
    targetOptions.find((endpoint) => `${endpoint.deviceId}|${endpoint.ip}` === targetKey) ?? targetOptions[0];

  const pulsePairs = useMemo(() => {
    const pairs = new Set<string>();
    if (!pulse) return pairs;
    for (let i = 0; i < pulse.path.length - 1; i += 1) {
      const a = pulse.path[i];
      const b = pulse.path[i + 1];
      if (a !== b) pairs.add([a, b].sort().join('|'));
    }
    return pairs;
  }, [pulse]);

  const handleNodeKey = (event: KeyboardEvent<SVGGElement>, deviceId: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectDevice(deviceId);
    }
  };

  return (
    <section className={`panel topology-panel ${expanded ? 'is-expanded' : ''}`}>
      <div className="topo-header">
        <div className="topo-title">
          <span className="panel-kicker">Topologie</span>
          <span className="topo-hint">Cliquez sur un équipement</span>
        </div>

        <div className="quick-ping">
          <select
            className="topo-select"
            value={effectiveSource}
            onChange={(event) => setSourceId(event.target.value)}
            aria-label="Équipement source du ping"
          >
            {sourceOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <span className="quick-ping-arrow">→</span>
          <select
            className="topo-select target"
            value={effectiveTarget ? `${effectiveTarget.deviceId}|${effectiveTarget.ip}` : ''}
            onChange={(event) => setTargetKey(event.target.value)}
            aria-label="Destination du ping"
          >
            {targetOptions.map((endpoint) => (
              <option key={`${endpoint.deviceId}|${endpoint.ip}`} value={`${endpoint.deviceId}|${endpoint.ip}`}>
                {endpoint.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-ping"
            disabled={!effectiveSource || !effectiveTarget}
            onClick={() => {
              if (effectiveSource && effectiveTarget) onQuickPing(effectiveSource, effectiveTarget.ip);
            }}
          >
            <Play size={12} fill="currentColor" />
            Ping
          </button>
        </div>
      </div>

      <div className="topo-canvas">
        <button
          type="button"
          className="topo-expand icon-btn"
          onClick={() => setExpanded((value) => !value)}
          aria-label={expanded ? 'Réduire la topologie' : 'Agrandir la topologie'}
          title={expanded ? 'Réduire' : 'Agrandir'}
        >
          {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>

        <svg
          className="topo-svg"
          viewBox={viewBox}
          width={viewBoxSize.width}
          height={viewBoxSize.height}
          role="img"
          aria-label="Topologie du réseau"
        >
          <g>
            {edges.map((edge) => {
              const a: Point = { x: edge.deviceA.x, y: edge.deviceA.y };
              const b: Point = { x: edge.deviceB.x, y: edge.deviceB.y };
              const pA = edgePoint(a, b);
              const pB = edgePoint(b, a);
              const edgeKey = [edge.deviceA.id, edge.deviceB.id].sort().join('|');
              const isPulse = Boolean(pulse && pulsePairs.has(edgeKey));
              const pulseClass = isPulse ? (pulse?.ok ? 'pulse-ok' : 'pulse-fail') : '';
              const length = Math.hypot(pB.x - pA.x, pB.y - pA.y);
              const short = length < 88;
              const mid: Point = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
              const shortLabelY = Math.min(edge.deviceA.y, edge.deviceB.y) - NODE_HALF_H - 6;
              const shortLabel =
                edge.ifaceA.name === edge.ifaceB.name
                  ? edge.ifaceA.name
                  : `${edge.ifaceA.name} ↔ ${edge.ifaceB.name}`;
              const labelA = endpointLabel(pA, pB);
              const labelB = endpointLabel(pB, pA);

              return (
                <g key={`${edge.key}-${isPulse ? pulse?.key : 'idle'}`}>
                  <line
                    x1={pA.x}
                    y1={pA.y}
                    x2={pB.x}
                    y2={pB.y}
                    className={`topo-edge ${pulseClass}`}
                  />
                  {isPulse && (
                    <>
                      <circle r="5" className={`topo-packet ${pulse?.ok ? 'ok' : 'fail'}`}>
                        <animateMotion
                          dur="0.85s"
                          begin="0s"
                          fill="freeze"
                          path={`M ${pA.x} ${pA.y} L ${pB.x} ${pB.y}`}
                        />
                      </circle>
                      <circle r="5" className={`topo-packet delay ${pulse?.ok ? 'ok' : 'fail'}`}>
                        <animateMotion
                          dur="0.85s"
                          begin="0.28s"
                          fill="freeze"
                          path={`M ${pA.x} ${pA.y} L ${pB.x} ${pB.y}`}
                        />
                      </circle>
                    </>
                  )}
                  {short ? (
                    <text
                      x={mid.x}
                      y={shortLabelY}
                      textAnchor="middle"
                      className="topo-iface-label"
                    >
                      {shortLabel}
                    </text>
                  ) : (
                    <>
                      <text x={labelA.x} y={labelA.y} textAnchor={labelA.anchor} className="topo-iface-label">
                        {edge.ifaceA.name}
                      </text>
                      <text x={labelB.x} y={labelB.y} textAnchor={labelB.anchor} className="topo-iface-label">
                        {edge.ifaceB.name}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>

          <g>
            {devices.map((device) => {
              const active = device.id === activeDeviceId;
              const online = deviceOnline(device);
              const glyph = glyphFor(device);
              const glyphSize = glyph === 'SRV' ? 8.6 : glyph === 'R' ? 14 : glyph === 'SW' ? 10.5 : 10;
              const summary = deviceSummary(device);
              return (
                <g
                  key={device.id}
                  transform={`translate(${device.x}, ${device.y})`}
                  className={`topo-node kind-${device.kind} ${active ? 'is-active' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${KIND_LABEL[device.kind]} ${device.hostname}`}
                  aria-pressed={active}
                  onClick={() => onSelectDevice(device.id)}
                  onKeyDown={(event) => handleNodeKey(event, device.id)}
                >
                  <title>{`${device.hostname} — ${KIND_LABEL[device.kind]} · ${summary}`}</title>
                  <rect x={-NODE_HALF_W} y={-NODE_HALF_H} width={NODE_HALF_W * 2} height={NODE_HALF_H * 2} rx="14" className="node-box" />
                  <rect x="-63" y="-17" width="34" height="34" rx="9" className="node-icon-bg" />
                  <text x="-46" y={glyph === 'SRV' ? 3.2 : 4.5} textAnchor="middle" className="node-glyph" fontSize={glyphSize}>
                    {glyph}
                  </text>
                  <circle cx="62" cy="-19" r="4.2" className={`node-led ${online ? 'is-up' : 'is-down'}`} />
                  <text x="-21" y="-2" className="node-name">
                    {device.hostname}
                  </text>
                  <text x="-21" y="15" className="node-sub">
                    {summary}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        <div className="topo-legend" aria-hidden="true">
          <span>
            <i className="legend-dot switch" /> Commutateur
          </span>
          <span>
            <i className="legend-dot router" /> Routeur
          </span>
          <span>
            <i className="legend-dot host" /> Poste / serveur
          </span>
        </div>

        {pingToast && (
          <div key={pingToast.key} className={`ping-toast ${pingToast.ok ? 'ok' : 'fail'}`} role="status">
            {pingToast.ok ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
            <span>{pingToast.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}
