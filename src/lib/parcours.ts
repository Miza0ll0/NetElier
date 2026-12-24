import type { CheckDef, ParcoursMission } from '../data/parcours/types';
import { maskFromPrefix, solveSubnet } from './subnet';

export const PARCOURS_STORAGE_KEY = 'netelier:parcours:v1';

export interface ParcoursProgress {
  completed: Record<string, string>;
  lastMissionId?: string;
}

const EMPTY_PROGRESS: ParcoursProgress = { completed: {} };

export function loadParcoursProgress(): ParcoursProgress {
  try {
    const raw = localStorage.getItem(PARCOURS_STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ParcoursProgress> | null;
    if (!parsed || typeof parsed !== 'object') return EMPTY_PROGRESS;
    const completed: Record<string, string> = {};
    if (parsed.completed && typeof parsed.completed === 'object' && !Array.isArray(parsed.completed)) {
      Object.entries(parsed.completed).forEach(([key, value]) => {
        if (typeof value === 'string') completed[key] = value;
      });
    }
    return {
      completed,
      lastMissionId: typeof parsed.lastMissionId === 'string' ? parsed.lastMissionId : undefined,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveParcoursProgress(progress: ParcoursProgress): void {
  try {
    localStorage.setItem(PARCOURS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Le stockage local peut être indisponible (navigation privée stricte).
  }
}

export const SUBNET_CHECKS: { id: string; key: 'mask' | 'network' | 'broadcast' | 'firstHost' | 'lastHost'; label: string }[] = [
  { id: 'subnet-mask', key: 'mask', label: 'Masque de sous-réseau correspondant au préfixe CIDR.' },
  { id: 'subnet-network', key: 'network', label: 'Adresse réseau du sous-réseau.' },
  { id: 'subnet-broadcast', key: 'broadcast', label: 'Adresse de diffusion (broadcast).' },
  { id: 'subnet-first', key: 'firstHost', label: 'Première adresse d’hôte utilisable.' },
  { id: 'subnet-last', key: 'lastHost', label: 'Dernière adresse d’hôte utilisable.' },
];

export function subnetExpected(mission: ParcoursMission): Record<string, string> | null {
  if (!mission.subnet) return null;
  const solved = solveSubnet(mission.subnet.ip, mission.subnet.prefix);
  return {
    mask: maskFromPrefix(mission.subnet.prefix),
    network: solved.network,
    broadcast: solved.broadcast,
    firstHost: solved.firstHost,
    lastHost: solved.lastHost,
  };
}

export function getMissionChecks(mission: ParcoursMission): CheckDef[] {
  if (mission.simulator === 'ad' && mission.ad) {
    return [
      ...mission.ad.ous,
      ...mission.ad.users,
      ...mission.ad.groups,
      ...mission.ad.gpos,
    ].map((item) => ({ id: item.id, label: item.label }));
  }
  if (mission.simulator === 'subnet') {
    return SUBNET_CHECKS.map((item) => ({ id: item.id, label: item.label }));
  }
  if (mission.simulator === 'investigation' && mission.investigation) {
    return mission.investigation.questions.map((question) => ({
      id: question.id,
      label: question.label,
    }));
  }
  return mission.checks ?? [];
}

export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
