export type ParcoursId = 'systeme' | 'reseau' | 'cyber';

export type SimulatorType = 'shell' | 'powershell' | 'cisco' | 'ad' | 'subnet' | 'investigation';

export type ConsoleTone = 'input' | 'output' | 'muted' | 'ok' | 'error' | 'warn' | 'info';

export interface ConsoleLine {
  text: string;
  tone?: ConsoleTone;
}

export type CiscoCheckState =
  | { type: 'iface-up'; iface: string; ip?: string; mask?: string }
  | { type: 'vlan'; id: number; name: string }
  | { type: 'route'; network: string; mask: string; nextHop: string }
  | { type: 'access'; iface: string; vlan: number }
  | { type: 'trunk'; iface: string; vlans: number[] }
  | { type: 'nat-role'; iface: string; role: 'inside' | 'outside' }
  | { type: 'saved' };

export interface CheckDef {
  id: string;
  label: string;
  /** Expressions régulières validant la commande (simulateurs terminal). */
  patterns?: string[];
  /** Vérification directe de l’état Cisco après une commande acceptée. */
  state?: CiscoCheckState;
}

export interface MissionResponse {
  /** Expression régulière testée sur la commande complète. */
  match: string;
  output: string[];
  /** Si cet objectif est déjà validé, utilise outputWhenDone. */
  whenCheckDone?: string;
  outputWhenDone?: string[];
  tone?: ConsoleTone;
}

export interface SolutionLine {
  command: string;
  comment: string;
}

export interface SolutionGroup {
  title: string;
  lines: SolutionLine[];
}

export interface ParcoursLesson {
  title: string;
  goal: string;
  points: { title: string; body: string }[];
  commands: { command: string; description: string }[];
  tip: string;
}

export interface AdRequirement {
  id: string;
  label: string;
  name: string;
  ou?: string;
  members?: string[];
  linkedTo?: string;
  setting?: string;
  settingOptions?: string[];
}

export interface AdConfig {
  domain: string;
  initialOus?: string[];
  ous: AdRequirement[];
  users: AdRequirement[];
  groups: AdRequirement[];
  gpos: AdRequirement[];
}

export interface SubnetConfig {
  ip: string;
  prefix: number;
  scenario: string;
}

export interface InvestigationQuestion {
  id: string;
  label: string;
  kind: 'text' | 'choice';
  options?: string[];
  /** Une ou plusieurs réponses acceptées (comparaison insensible à la casse). */
  accepted: string[];
  placeholder?: string;
  explanation: string;
}

export interface InvestigationConfig {
  logTitle: string;
  source: string;
  logLines: { text: string; tone?: ConsoleTone }[];
  questions: InvestigationQuestion[];
}

export interface CiscoInit {
  hostname?: string;
  interfaces?: string[];
  vlans?: { id: number; name: string }[];
  interfaceConfigs?: { name: string; mode?: 'access' | 'trunk'; accessVlan?: number; trunkAllowed?: number[] }[];
}

export interface ParcoursMission {
  id: string;
  number: string;
  ticket: string;
  title: string;
  company: string;
  service: string;
  priority: 'Critique' | 'Haute' | 'Moyenne';
  duration: string;
  simulator: SimulatorType;
  /** Commande / contexte métier affiché dans la colonne gauche. */
  context: string;
  prompt?: string;
  cwd?: string;
  banner?: ConsoleLine[];
  quickCommands?: string[];
  responses?: MissionResponse[];
  hints: string[];
  solution: SolutionGroup[];
  /** Objectifs pour les simulateurs terminal, Cisco, PowerShell et shell. */
  checks?: CheckDef[];
  ad?: AdConfig;
  subnet?: SubnetConfig;
  investigation?: InvestigationConfig;
  ciscoInit?: CiscoInit;
}

export interface ParcoursModule {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  goal: string;
  level: string;
  duration: string;
  lesson: ParcoursLesson;
  missions: ParcoursMission[];
}

export interface ParcoursTrack {
  id: ParcoursId;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  accent: 'lime' | 'teal' | 'violet';
  icon: 'server' | 'network' | 'shield';
  modules: ParcoursModule[];
}

export interface CheatSheetItem {
  command: string;
  description: string;
  example?: string;
}

export interface CheatSheetGroup {
  id: 'linux' | 'windows' | 'powershell' | 'cisco' | 'cyber';
  label: string;
  hint: string;
  items: CheatSheetItem[];
}
