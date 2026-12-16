import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { isHost } from '../types';
import type { CliSession, NetworkState } from '../types';
import { cloneState, createSessions, testPing } from '../lib/network';
import { executeCommand } from '../lib/cli';
import TopologyPanel, { type PingPulse, type PingToast } from './Topology';
import TerminalPanel from './Terminal';

const WORKBENCH_STORAGE_VERSION = 'v5';

interface SavedWorkbench {
  state: NetworkState;
  sessions: Record<string, CliSession>;
  activeDeviceId: string;
}

interface WorkbenchProps {
  initialState: NetworkState;
  viewBox: string;
  defaultDeviceId: string;
  storageKey: string;
  sidebar: (context: { state: NetworkState; reset: () => void }) => ReactNode;
}

function loadSaved(storageName: string, initialState: NetworkState, defaultDeviceId: string): SavedWorkbench {
  const fallback = (): SavedWorkbench => {
    const state = cloneState(initialState);
    return {
      state,
      sessions: createSessions(state),
      activeDeviceId: defaultDeviceId,
    };
  };

  try {
    const raw = localStorage.getItem(storageName);
    if (!raw) return fallback();
    const parsed = JSON.parse(raw) as Partial<SavedWorkbench>;
    if (!parsed.state?.devices || !parsed.sessions) return fallback();

    const ids = Object.keys(initialState.devices);
    const activeId = parsed.activeDeviceId;
    if (
      !activeId ||
      !parsed.state.devices[activeId] ||
      !ids.every((id) => Boolean(parsed.state?.devices[id]))
    ) {
      return fallback();
    }

    const state = parsed.state as NetworkState;
    const freshSessions = createSessions(state);
    const sessions: Record<string, CliSession> = {};
    for (const id of ids) {
      const savedSession = parsed.sessions[id];
      sessions[id] =
        savedSession && Array.isArray(savedSession.lines) ? savedSession : freshSessions[id];
    }

    return { state, sessions, activeDeviceId: activeId };
  } catch {
    return fallback();
  }
}

export default function Workbench({
  initialState,
  viewBox,
  defaultDeviceId,
  storageKey,
  sidebar,
}: WorkbenchProps) {
  const storageName = `netelier:workbench:${WORKBENCH_STORAGE_VERSION}:${storageKey}`;
  const [boot] = useState<SavedWorkbench>(() => loadSaved(storageName, initialState, defaultDeviceId));
  const [state, setState] = useState<NetworkState>(boot.state);
  const [sessions, setSessions] = useState<Record<string, CliSession>>(boot.sessions);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(boot.activeDeviceId);
  const [pulse, setPulse] = useState<PingPulse | null>(null);
  const [pingToast, setPingToast] = useState<PingToast | null>(null);
  const eventCounter = useRef(0);

  const nextEventKey = () => {
    eventCounter.current += 1;
    return eventCounter.current;
  };

  useEffect(() => {
    try {
      localStorage.setItem(storageName, JSON.stringify({ state, sessions, activeDeviceId }));
    } catch {
      // Stockage local indisponible : le lab reste entièrement fonctionnel en mémoire.
    }
  }, [state, sessions, activeDeviceId, storageName]);

  useEffect(() => {
    if (!pulse) return;
    const timer = window.setTimeout(() => setPulse(null), 1900);
    return () => window.clearTimeout(timer);
  }, [pulse]);

  useEffect(() => {
    if (!pingToast) return;
    const timer = window.setTimeout(() => setPingToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [pingToast]);

  const reset = useCallback(() => {
    const freshState = cloneState(initialState);
    setState(freshState);
    setSessions(createSessions(freshState));
    setActiveDeviceId(defaultDeviceId);
    setPulse(null);
    setPingToast(null);
    try {
      localStorage.removeItem(storageName);
    } catch {
      // Rien à faire.
    }
  }, [initialState, defaultDeviceId, storageName]);

  const devices = Object.values(state.devices);
  const activeDevice = state.devices[activeDeviceId] ?? devices[0];
  const activeSession = sessions[activeDevice.id] ?? createSessions(state)[activeDevice.id];

  const handleSelectDevice = (deviceId: string) => {
    if (state.devices[deviceId]) setActiveDeviceId(deviceId);
  };

  const handleCommand = (raw: string) => {
    const device = state.devices[activeDevice.id];
    const session = sessions[activeDevice.id];
    if (!device || !session) return;

    const result = executeCommand(state, device.id, session, raw);
    setState(result.state);
    setSessions((previous) => ({ ...previous, [device.id]: result.session }));

    if (result.effect?.type === 'ping') {
      const key = nextEventKey();
      setPulse({ key, path: result.effect.path, ok: result.effect.ok });
      setPingToast({
        key,
        ok: result.effect.ok,
        text: result.effect.ok
          ? `Ping réussi depuis ${device.name}.`
          : result.effect.received
            ? 'Ping échoué : la réponse ne revient pas.'
            : 'Ping échoué : aucune réponse.',
      });
    }
  };

  const handleQuickPing = (sourceId: string, targetIp: string) => {
    const result = testPing(state, sourceId, targetIp);
    const key = nextEventKey();
    setPulse({ key, path: result.path, ok: result.ok });
    const source = state.devices[sourceId];
    const target = devices.find((device) =>
      device.interfaces.some((iface) => iface.ip === targetIp && !iface.shutdown),
    );
    setPingToast({
      key,
      ok: result.ok,
      text: result.ok
        ? `${source?.name ?? 'Source'} joint ${target?.name ?? 'la destination'} · ${targetIp}`
        : result.reason ?? 'Ping échoué.',
    });
  };

  let quickCommands: string[];
  if (isHost(activeDevice)) {
    quickCommands = ['ipconfig', 'help'];
  } else if (activeSession.mode === 'user' || activeSession.mode === 'priv') {
    quickCommands =
      activeDevice.kind === 'switch'
        ? ['show vlan brief', 'show interfaces trunk', 'show interfaces status', 'show running-config']
        : ['show ip route', 'show ip interface brief', 'show running-config'];
  } else {
    quickCommands = ['do show running-config', 'end'];
  }

  return (
    <div className="lab-workspace">
      <aside className="panel mission-panel">{sidebar({ state, reset })}</aside>

      <div className="workbench-main">
        <TopologyPanel
          state={state}
          activeDeviceId={activeDevice.id}
          onSelectDevice={handleSelectDevice}
          viewBox={viewBox}
          pulse={pulse}
          pingToast={pingToast}
          onQuickPing={handleQuickPing}
        />
        <TerminalPanel
          device={activeDevice}
          devices={devices}
          session={activeSession}
          quickCommands={quickCommands}
          onSelectDevice={handleSelectDevice}
          onCommand={handleCommand}
        />
      </div>
    </div>
  );
}
