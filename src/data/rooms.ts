import { cyberRooms } from './cyber';
import { linuxRooms } from './linuxRooms';
import type { CyberRoom } from './cyber';

export const securityRooms: CyberRoom[] = cyberRooms;
export { linuxRooms };

export function getAnyRoomById(id: string | undefined): CyberRoom | undefined {
  return [...cyberRooms, ...linuxRooms].find((room) => room.id === id);
}

export function roomBasePath(id: string): string {
  return linuxRooms.some((room) => room.id === id) ? '/linux' : '/cybersecurite';
}
