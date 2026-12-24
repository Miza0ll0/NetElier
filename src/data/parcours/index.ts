import { systemeTrack } from './systeme';
import { reseauTrack } from './reseau';
import { cyberTrack } from './cyber';
import type { ParcoursId, ParcoursModule, ParcoursMission, ParcoursTrack } from './types';

export * from './types';
export { cheatSheetGroups } from './cheatsheet';

export const parcoursTracks: ParcoursTrack[] = [systemeTrack, reseauTrack, cyberTrack];

export interface MissionLocation {
  track: ParcoursTrack;
  module: ParcoursModule;
  mission: ParcoursMission;
  index: number;
}

export function findMissionLocation(missionId: string): MissionLocation | null {
  let index = 0;
  for (const track of parcoursTracks) {
    for (const module of track.modules) {
      for (const mission of module.missions) {
        if (mission.id === missionId) return { track, module, mission, index };
        index += 1;
      }
    }
  }
  return null;
}

export function flattenMissions(): MissionLocation[] {
  const list: MissionLocation[] = [];
  parcoursTracks.forEach((track) => {
    track.modules.forEach((module) => {
      module.missions.forEach((mission) => {
        list.push({ track, module, mission, index: list.length });
      });
    });
  });
  return list;
}

export function trackMissions(track: ParcoursTrack): ParcoursMission[] {
  return track.modules.flatMap((module) => module.missions);
}

export function trackStats(track: ParcoursTrack, completed: Record<string, string>) {
  const missions = trackMissions(track);
  const done = missions.filter((mission) => Boolean(completed[mission.id])).length;
  const total = missions.length;
  return {
    missions,
    done,
    total,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
  };
}

export function moduleStats(module: ParcoursModule, completed: Record<string, string>) {
  const done = module.missions.filter((mission) => Boolean(completed[mission.id])).length;
  const total = module.missions.length;
  return {
    done,
    total,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
  };
}

export function getTrack(trackId: ParcoursId): ParcoursTrack {
  return parcoursTracks.find((track) => track.id === trackId) ?? parcoursTracks[0];
}
