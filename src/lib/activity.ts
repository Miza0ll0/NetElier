import { useEffect, useRef } from 'react';
import { authFetch, getFirebaseAuth } from './firebase';

export type ActivityEventType =
  | 'lesson_opened'
  | 'lesson_completed'
  | 'quiz_attempt'
  | 'ticket_solved'
  | 'certificate_downloaded';

const API_URL = '/api/track-activity';
const HEARTBEAT_INTERVAL_MS = 30_000;
const HEARTBEAT_SECONDS = 30;

function isSignedIn(): boolean {
  return Boolean(getFirebaseAuth()?.currentUser);
}

function postActivity(payload: Record<string, unknown>): void {
  if (!isSignedIn()) return;
  void authFetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Le suivi est best-effort : une erreur réseau ne doit pas gêner l'utilisateur.
  });
}

export function trackActivityEvent(
  eventType: ActivityEventType,
  resource: string,
  metadata: Record<string, unknown> = {},
): void {
  postActivity({ type: 'event', event_type: eventType, resource, metadata });
}

export function sendHeartbeat(path: string, seconds = HEARTBEAT_SECONDS): void {
  postActivity({ type: 'heartbeat', path, seconds });
}

/**
 * Envoie un heartbeat toutes les 30 secondes, uniquement quand l'onglet est visible
 * et que l'utilisateur est connecté.
 */
export function useActivityHeartbeat(pathname: string, enabled: boolean): void {
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      sendHeartbeat(pathRef.current, HEARTBEAT_SECONDS);
    }, HEARTBEAT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [enabled]);
}
