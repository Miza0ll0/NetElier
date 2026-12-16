export type DeviceKind = 'pc' | 'server' | 'switch' | 'router';

export type PortMode = 'access' | 'trunk' | 'dynamic';

export interface LinkRef {
  device: string;
  iface: string;
}

export interface PortSecurityConfig {
  enabled: boolean;
  max: number;
  violation: 'shutdown' | 'restrict' | 'protect';
  sticky: boolean;
  macs: string[];
  violations: number;
}

export interface InterfaceConfig {
  name: string;
  description?: string;
  ip?: string;
  mask?: string;
  shutdown?: boolean;
  mode?: PortMode;
  accessVlan?: number;
  trunkAllowed?: number[] | null;
  nativeVlan?: number;
  link?: LinkRef;
  errDisabled?: boolean;
  portSecurity?: PortSecurityConfig;
  portfast?: boolean;
  duplex?: 'auto' | 'full' | 'half';
  speed?: 'auto' | '10' | '100' | '1000';
  aclIn?: string;
  aclOut?: string;
}

export interface AclEndpoint {
  kind: 'any' | 'host' | 'wildcard';
  ip?: string;
  wildcard?: string;
  port?: string;
}

export type AclProtocol = 'ip' | 'icmp' | 'tcp' | 'udp';

export interface AclEntry {
  seq: number;
  action: 'permit' | 'deny';
  protocol: AclProtocol;
  source: AclEndpoint;
  dest?: AclEndpoint;
}

export interface AccessList {
  name: string;
  type: 'standard' | 'extended';
  entries: AclEntry[];
}

export interface LineConfig {
  password?: string;
  login?: boolean;
}

export interface LocalUser {
  name: string;
  secret: string;
}

export interface VlanConfig {
  id: number;
  name: string;
}

export interface StaticRoute {
  network: string;
  mask: string;
  nextHop: string;
}

export interface Device {
  id: string;
  name: string;
  hostname: string;
  kind: DeviceKind;
  x: number;
  y: number;
  interfaces: InterfaceConfig[];
  vlans?: VlanConfig[];
  routes?: StaticRoute[];
  gateway?: string;
  domainName?: string;
  defaultGateway?: string;
  enableSecret?: string;
  passwordEncryption?: boolean;
  banner?: string;
  users?: LocalUser[];
  accessLists?: AccessList[];
  console?: LineConfig;
  vty?: LineConfig;
  startupConfig?: string;
}

export interface NetworkState {
  devices: Record<string, Device>;
}

export type Tone = 'input' | 'output' | 'muted' | 'ok' | 'error' | 'warn' | 'info';

export interface TerminalLine {
  text: string;
  tone?: Tone;
}

export type CliMode = 'user' | 'priv' | 'config' | 'interface' | 'if-range' | 'vlan' | 'acl' | 'line';

export interface CliSession {
  mode: CliMode;
  ctx?: string;
  lines: TerminalLine[];
  history: string[];
}

export interface CommandEffect {
  type: 'ping';
  ok: boolean;
  path: string[];
  received: boolean;
}

export interface CommandResult {
  state: NetworkState;
  session: CliSession;
  effect?: CommandEffect;
}

export type PingFailCode =
  | 'no-ip'
  | 'no-route'
  | 'l2'
  | 'ttl'
  | 'loop'
  | 'acl'
  | 'reply-no-route'
  | 'reply-l2'
  | 'reply-ttl'
  | 'reply-loop'
  | 'reply-acl';

export interface PingResult {
  ok: boolean;
  received: boolean;
  replyOk: boolean;
  srcIp?: string;
  dstDeviceId?: string;
  path: string[];
  pathNames: string[];
  reason?: string;
  reasonCode?: PingFailCode;
}

export interface Objective {
  id: string;
  label: string;
  check: (state: NetworkState) => boolean;
}

export interface LabSolutionGroup {
  device: string;
  commands: string[];
}

export interface LabAddress {
  device: string;
  iface: string;
  ip: string;
  vlan?: string;
}

export type Difficulty = 'Débutant' | 'Intermédiaire' | 'Avancé';

export interface Lab {
  id: string;
  number: number;
  title: string;
  tagline: string;
  description: string;
  difficulty: Difficulty;
  duration: string;
  topics: string[];
  brief: string;
  initial: NetworkState;
  objectives: Objective[];
  hints: string[];
  solution: LabSolutionGroup[];
  addresses: LabAddress[];
  defaultDeviceId: string;
  viewBox: string;
  nextLabId?: string;
}

export type TicketPriority = 'Critique' | 'Haute' | 'Moyenne';

export interface Ticket {
  id: string;
  number: string;
  order: number;
  title: string;
  tagline: string;
  description: string;
  priority: TicketPriority;
  category: string;
  company: string;
  service: string;
  requester: string;
  impact: string;
  difficulty: Difficulty;
  duration: string;
  topics: string[];
  initial: NetworkState;
  objectives: Objective[];
  hints: string[];
  solution: LabSolutionGroup[];
  addresses: LabAddress[];
  defaultDeviceId: string;
  viewBox: string;
  nextTicketId?: string;
}

export function isHost(device: Device): boolean {
  return device.kind === 'pc' || device.kind === 'server';
}
