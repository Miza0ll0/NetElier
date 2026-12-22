import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Boxes,
  Cable,
  CircleCheckBig,
  Lightbulb,
  Monitor,
  Network,
  Play,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Server,
  Terminal as TerminalIcon,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { CliSession, DeviceKind, NetworkState } from '../types';
import { isHost } from '../types';
import { cloneState, createSessions, testPing } from '../lib/network';
import { executeCommand } from '../lib/cli';
import TopologyPanel, { type PingPulse, type PingToast } from '../components/Topology';
import TerminalPanel from '../components/Terminal';
import {
  BUILDER_STORAGE_KEY,
  BUILDER_VIEWBOX,
  addBuilderDevice,
  builderLinks,
  builderScenarios,
  connectBuilderDevices,
  disconnectBuilderIface,
  getBuilderScenario,
  removeBuilderDevice,
} from '../data/builder';
import { useProgress } from '../lib/progress';

interface BuilderSaved {
  state: NetworkState;
  sessions: Record<string, CliSession>;
  activeDeviceId: string;
  scenarioId: string;
}

const EMPTY_STATE: NetworkState = { devices: {} };

const DEVICE_LABEL: Record<DeviceKind, string> = {
  pc: 'Poste',
  server: 'Serveur',
  switch: 'Commutateur',
  router: 'Routeur',
};

function emptySaved(): BuilderSaved {
  return { state: { devices: {} }, sessions: {}, activeDeviceId: '', scenarioId: 'libre' };
}

function loadSaved(): BuilderSaved {
  try {
    const raw = localStorage.getItem(BUILDER_STORAGE_KEY);
    if (!raw) return emptySaved();
    const parsed = JSON.parse(raw) as Partial<BuilderSaved>;
    if (!parsed.state?.devices || typeof parsed.sessions !== 'object' || !parsed.sessions) {
      return emptySaved();
    }
    const ids = Object.keys(parsed.state.devices);
    const active =
      parsed.activeDeviceId && parsed.state.devices[parsed.activeDeviceId]
        ? parsed.activeDeviceId
        : (ids[0] ?? '');
    const scenarioId = getBuilderScenario(parsed.scenarioId) ? (parsed.scenarioId as string) : 'libre';
    const sessions: Record<string, CliSession> = {};
    for (const id of ids) {
      if (parsed.sessions[id] && Array.isArray(parsed.sessions[id]?.lines)) {
        sessions[id] = parsed.sessions[id] as CliSession;
      }
    }
    const fresh = createSessions(parsed.state);
    for (const id of ids) if (!sessions[id]) sessions[id] = fresh[id];
    return { state: parsed.state, sessions, activeDeviceId: active, scenarioId };
  } catch {
    return emptySaved();
  }
}

export default function Builder() {
  const { markBuilderDone, isBuilderDone } = useProgress();
  const [searchParams] = useSearchParams();
  const [boot] = useState<BuilderSaved>(() => loadSaved());
  const [state, setState] = useState<NetworkState>(boot.state);
  const [sessions, setSessions] = useState<Record<string, CliSession>>(boot.sessions);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(boot.activeDeviceId);
  const [scenarioId, setScenarioId] = useState<string>(boot.scenarioId);
  const [mode, setMode] = useState<'libre' | 'defis'>(boot.scenarioId !== 'libre' ? 'defis' : 'libre');
  const [pulse, setPulse] = useState<PingPulse | null>(null);
  const [pingToast, setPingToast] = useState<PingToast | null>(null);
  const eventCounter = useRef(0);

  const [linkA, setLinkA] = useState('');
  const [ifaceA, setIfaceA] = useState('');
  const [linkB, setLinkB] = useState('');
  const [ifaceB, setIfaceB] = useState('');

  const devices = useMemo(() => Object.values(state.devices), [state]);
  const links = useMemo(() => builderLinks(state), [state]);
  const scenario = getBuilderScenario(scenarioId);
  const activeDevice = state.devices[activeDeviceId] ?? devices[0];
  const activeSession = activeDevice
    ? (sessions[activeDevice.id] ?? createSessions(state)[activeDevice.id])
    : undefined;

  useEffect(() => {
    try {
      localStorage.setItem(
        BUILDER_STORAGE_KEY,
        JSON.stringify({ state, sessions, activeDeviceId: activeDevice?.id ?? '', scenarioId }),
      );
    } catch {
      // Stockage local indisponible : le constructeur reste utilisable en mémoire.
    }
  }, [state, sessions, activeDeviceId, activeDevice?.id, scenarioId]);

  // Ouvre un défi depuis un lien (/constructeur?scenario=ecole).
  useEffect(() => {
    const wanted = searchParams.get('scenario');
    if (wanted && getBuilderScenario(wanted) && wanted !== scenarioId) {
      setScenarioId(wanted);
      setMode('defis');
    }
  }, [searchParams, scenarioId]);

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

  const objectiveResults = scenario ? scenario.objectives.map((item) => item.check(state)) : [];
  const scenarioDone = Boolean(scenario && objectiveResults.length > 0 && objectiveResults.every(Boolean));

  useEffect(() => {
    if (scenario && scenarioDone) markBuilderDone(scenario.id);
  }, [scenario, scenarioDone, markBuilderDone]);

  const nextEventKey = () => {
    eventCounter.current += 1;
    return eventCounter.current;
  };

  const clearNetwork = useCallback(() => {
    setState(EMPTY_STATE);
    setSessions({});
    setActiveDeviceId('');
    setPulse(null);
    setPingToast(null);
    setLinkA('');
    setIfaceA('');
    setLinkB('');
    setIfaceB('');
  }, []);

  const handleReset = () => {
    if (!window.confirm('Effacer le réseau et repartir de zéro ?')) return;
    clearNetwork();
  };

  const startScenario = (id: string) => {
    if (
      Object.keys(state.devices).length > 0 &&
      !window.confirm('Démarrer ce défi repart d’un réseau vide. Effacer le réseau actuel ?')
    ) {
      return;
    }
    clearNetwork();
    setScenarioId(id);
    setMode('defis');
  };

  const addDevice = (kind: DeviceKind) => {
    const { state: next, device } = addBuilderDevice(state, kind);
    const session = createSessions(next)[device.id];
    setState(next);
    setSessions((prev) => ({ ...prev, [device.id]: session }));
    setActiveDeviceId(device.id);
  };

  const removeDevice = (deviceId: string) => {
    const next = removeBuilderDevice(state, deviceId);
    setState(next);
    setSessions((prev) => {
      const copy = { ...prev };
      delete copy[deviceId];
      return copy;
    });
    if (activeDeviceId === deviceId) {
      setActiveDeviceId(Object.keys(next.devices)[0] ?? '');
    }
    if (linkA === deviceId) setLinkA('');
    if (linkB === deviceId) setLinkB('');
  };

  const updateDevice = (deviceId: string, mutator: (draft: NetworkState['devices'][string]) => void) => {
    setState((prev) => {
      const next = cloneState(prev);
      const device = next.devices[deviceId];
      if (!device) return prev;
      mutator(device);
      return next;
    });
  };

  const handleConnect = () => {
    if (!effectiveA || !effectiveB || effectiveA === effectiveB || !effectiveIfaceA || !effectiveIfaceB) return;
    setState((prev) => connectBuilderDevices(prev, effectiveA, effectiveIfaceA, effectiveB, effectiveIfaceB));
  };

  const handleSelectDevice = (deviceId: string) => {
    if (state.devices[deviceId]) setActiveDeviceId(deviceId);
  };

  const handleCommand = (raw: string) => {
    if (!activeDevice || !activeSession) return;
    const device = state.devices[activeDevice.id];
    if (!device) return;
    const result = executeCommand(state, device.id, activeSession, raw);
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

  const deviceIds = devices.map((device) => device.id);
  const effectiveA = state.devices[linkA] ? linkA : (deviceIds[0] ?? '');
  const effectiveB = state.devices[linkB] ? linkB : (deviceIds[1] ?? deviceIds[0] ?? '');
  const ifacesOf = (deviceId: string) => state.devices[deviceId]?.interfaces ?? [];
  const ifacesA = ifacesOf(effectiveA);
  const ifacesB = ifacesOf(effectiveB);
  const effectiveIfaceA = ifacesA.some((iface) => iface.name === ifaceA) ? ifaceA : (ifacesA[0]?.name ?? '');
  const effectiveIfaceB = ifacesB.some((iface) => iface.name === ifaceB) ? ifaceB : (ifacesB[0]?.name ?? '');
  const canConnect = Boolean(
    effectiveA && effectiveB && effectiveA !== effectiveB && effectiveIfaceA && effectiveIfaceB,
  );

  let quickCommands: string[];
  if (!activeDevice || !activeSession) {
    quickCommands = [];
  } else if (isHost(activeDevice)) {
    quickCommands = ['ipconfig', 'help'];
  } else if (activeSession.mode === 'user' || activeSession.mode === 'priv') {
    quickCommands =
      activeDevice.kind === 'switch'
        ? ['show vlan brief', 'show interfaces status', 'show running-config']
        : ['show ip route', 'show ip interface brief', 'show running-config'];
  } else {
    quickCommands = ['do show running-config', 'end'];
  }

  const hostIface = activeDevice && isHost(activeDevice) ? activeDevice.interfaces[0] : undefined;

  return (
    <div className="lab-page builder-page">
      <div className="builder-topbar">
        <div className="training-tabs builder-tabs" role="tablist" aria-label="Mode du constructeur">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'libre'}
            className={`training-tab ${mode === 'libre' ? 'is-active' : ''}`}
            onClick={() => setMode('libre')}
          >
            <Boxes size={16} />
            Construction libre
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'defis'}
            className={`training-tab ${mode === 'defis' ? 'is-active' : ''}`}
            onClick={() => setMode('defis')}
          >
            <Trophy size={16} />
            Défis réseau ({builderScenarios.length})
          </button>
        </div>
        <span className="builder-top-hint">
          Ajoutez des équipements, câblez-les, configurez-les dans le terminal et testez au ping.
        </span>
      </div>

      <div className="lab-workspace">
        <aside className="panel mission-panel">
          <div className="mission-content builder-side">
            <div className="mission-topline">
              <span className="eyebrow">Constructeur réseau</span>
              <button type="button" className="reset-button" onClick={handleReset}>
                <RotateCcw size={13} />
                Tout effacer
              </button>
            </div>
            <h1 className="mission-title">
              {mode === 'defis' ? (scenario ? scenario.title : 'Choisir un défi') : 'Votre réseau, vos règles'}
            </h1>

            {mode === 'defis' && (
              <section className="builder-section">
                {!scenario ? (
                  <>
                    <p className="mission-brief">
                      Trois scénarios complets à construire de zéro : ajouter les équipements, préparer
                      l’adressage, câbler, configurer et valider les objectifs.
                    </p>
                    <div className="builder-scenario-list">
                      {builderScenarios.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`builder-scenario-card ${isBuilderDone(item.id) ? 'is-done' : ''}`}
                          onClick={() => setScenarioId(item.id)}
                        >
                          <strong>{item.title}</strong>
                          <span>{item.tagline}</span>
                          {isBuilderDone(item.id) && (
                            <em>
                              <CircleCheckBig size={12} /> Déjà réussi
                            </em>
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" className="builder-back" onClick={() => setScenarioId('libre')}>
                      <ArrowLeft size={13} /> Tous les défis
                    </button>
                    <p className="builder-tagline">{scenario.tagline}</p>
                    <p className="mission-brief">{scenario.brief}</p>

                    <div className="builder-plan">
                      <h3>Plan d’adressage à préparer</h3>
                      {scenario.plan.map((row) => (
                        <div className="builder-plan-row" key={row.label}>
                          <strong>{row.label}</strong>
                          <span className="mono">{row.value}</span>
                        </div>
                      ))}
                    </div>

                    <details className="mission-accordion" open>
                      <summary>
                        <Lightbulb size={13} /> Étapes de construction
                        <span>{scenario.steps.length}</span>
                      </summary>
                      <ol className="builder-steps">
                        {scenario.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </details>

                    <div className="builder-objectives">
                      <h3>
                        Objectifs
                        <span>
                          {objectiveResults.filter(Boolean).length}/{scenario.objectives.length}
                        </span>
                      </h3>
                      <div className="progress-track">
                        <span
                          style={{
                            width: `${Math.round(
                              (objectiveResults.filter(Boolean).length / scenario.objectives.length) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                      <ul>
                        {scenario.objectives.map((item, index) => {
                          const ok = objectiveResults[index];
                          return (
                            <li key={item.id} className={ok ? 'is-done' : ''}>
                              {ok ? <CircleCheckBig size={14} /> : <span className="builder-dot" />}
                              <span>{item.label}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {scenarioDone ? (
                      <div className="builder-done-banner">
                        <Trophy size={16} />
                        <span>
                          Défi réussi ! <Link to="/rangs">Voir vos rangs et défis</Link>
                        </span>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => startScenario(scenario.id)}>
                        <RotateCcw size={13} /> Démarrer ce défi à zéro
                      </button>
                    )}
                  </>
                )}
              </section>
            )}

            {mode === 'libre' && (
              <p className="mission-brief">
                Un simulateur libre façon Packet Tracer : ajoutez des postes, serveurs, commutateurs
                et routeurs, câblez-les, configurez-les et testez. Rien à valider.
              </p>
            )}

            <section className="builder-section">
              <h3>
                <Plus size={14} /> Ajouter un équipement
              </h3>
              <div className="builder-palette">
                <button type="button" className="builder-palette-btn" onClick={() => addDevice('pc')}>
                  <Monitor size={17} />
                  Poste
                </button>
                <button type="button" className="builder-palette-btn" onClick={() => addDevice('server')}>
                  <Server size={17} />
                  Serveur
                </button>
                <button type="button" className="builder-palette-btn" onClick={() => addDevice('switch')}>
                  <Network size={17} />
                  Commutateur
                </button>
                <button type="button" className="builder-palette-btn" onClick={() => addDevice('router')}>
                  <RouteIcon size={17} />
                  Routeur
                </button>
              </div>
              <p className="builder-note">
                Les noms sont automatiques : R1, R2… pour les routeurs, SW1… pour les commutateurs,
                PC1… et SRV1… pour les postes et serveurs.
              </p>
            </section>

            {devices.length > 0 && (
              <section className="builder-section">
                <h3>
                  <Boxes size={14} /> Équipements ({devices.length})
                </h3>
                <div className="builder-device-list">
                  {devices.map((device) => (
                    <div
                      key={device.id}
                      className={`builder-device-row ${device.id === activeDevice?.id ? 'is-active' : ''}`}
                    >
                      <button type="button" onClick={() => handleSelectDevice(device.id)}>
                        <span className={`tab-dot kind-${device.kind}`} />
                        <strong>{device.hostname}</strong>
                        <small>{DEVICE_LABEL[device.kind]}</small>
                      </button>
                      <button
                        type="button"
                        className="builder-delete"
                        onClick={() => removeDevice(device.id)}
                        aria-label={`Supprimer ${device.hostname}`}
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeDevice && (
              <section className="builder-section">
                <h3>
                  <TerminalIcon size={14} /> {activeDevice.hostname}
                </h3>
                <label className="builder-field">
                  <span>Nom affiché</span>
                  <input
                    className="builder-input"
                    value={activeDevice.hostname}
                    onChange={(event) => {
                      const value = event.target.value;
                      updateDevice(activeDevice.id, (draft) => {
                        draft.hostname = value;
                        draft.name = value;
                      });
                    }}
                    aria-label="Nom de l’équipement"
                  />
                </label>
                {hostIface && (
                  <>
                    <label className="builder-field">
                      <span>Adresse IP</span>
                      <input
                        className="builder-input mono"
                        value={hostIface.ip ?? ''}
                        placeholder="192.168.10.10"
                        onChange={(event) => {
                          const value = event.target.value;
                          updateDevice(activeDevice.id, (draft) => {
                            if (draft.interfaces[0]) draft.interfaces[0].ip = value || undefined;
                          });
                        }}
                        aria-label="Adresse IP du poste"
                      />
                    </label>
                    <label className="builder-field">
                      <span>Masque</span>
                      <input
                        className="builder-input mono"
                        value={hostIface.mask ?? ''}
                        placeholder="255.255.255.0"
                        onChange={(event) => {
                          const value = event.target.value;
                          updateDevice(activeDevice.id, (draft) => {
                            if (draft.interfaces[0]) draft.interfaces[0].mask = value || undefined;
                          });
                        }}
                        aria-label="Masque du poste"
                      />
                    </label>
                    <label className="builder-field">
                      <span>Passerelle</span>
                      <input
                        className="builder-input mono"
                        value={activeDevice.gateway ?? ''}
                        placeholder="192.168.10.1"
                        onChange={(event) => {
                          const value = event.target.value;
                          updateDevice(activeDevice.id, (draft) => {
                            draft.gateway = value || undefined;
                          });
                        }}
                        aria-label="Passerelle du poste"
                      />
                    </label>
                  </>
                )}
                {!hostIface && (
                  <p className="builder-note">
                    Configurez cet équipement dans le terminal : <code>enable</code>, puis{' '}
                    <code>configure terminal</code>. Tapez <code>help</code> ou <code>?</code> pour
                    voir les commandes.
                  </p>
                )}
              </section>
            )}

            {devices.length >= 2 && (
              <section className="builder-section">
                <h3>
                  <Cable size={14} /> Relier deux équipements
                </h3>
                <div className="builder-link-row">
                  <select
                    className="builder-select"
                    value={effectiveA}
                    onChange={(event) => {
                      setLinkA(event.target.value);
                      setIfaceA('');
                    }}
                    aria-label="Équipement A"
                  >
                    {devices.map((device) => (
                      <option key={device.id} value={device.id}>
                        {device.hostname}
                      </option>
                    ))}
                  </select>
                  <select
                    className="builder-select"
                    value={effectiveIfaceA}
                    onChange={(event) => setIfaceA(event.target.value)}
                    aria-label="Interface A"
                  >
                    {ifacesA.map((iface) => (
                      <option key={iface.name} value={iface.name}>
                        {iface.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="builder-link-row">
                  <select
                    className="builder-select"
                    value={effectiveB}
                    onChange={(event) => {
                      setLinkB(event.target.value);
                      setIfaceB('');
                    }}
                    aria-label="Équipement B"
                  >
                    {devices.map((device) => (
                      <option key={device.id} value={device.id}>
                        {device.hostname}
                      </option>
                    ))}
                  </select>
                  <select
                    className="builder-select"
                    value={effectiveIfaceB}
                    onChange={(event) => setIfaceB(event.target.value)}
                    aria-label="Interface B"
                  >
                    {ifacesB.map((iface) => (
                      <option key={iface.name} value={iface.name}>
                        {iface.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-small builder-connect-btn"
                  onClick={handleConnect}
                  disabled={!canConnect}
                >
                  <Cable size={13} /> Relier
                </button>
                {links.length > 0 && (
                  <ul className="builder-link-list">
                    {links.map((link) => (
                      <li key={link.key}>
                        <span className="mono">
                          {state.devices[link.deviceA]?.hostname ?? link.deviceA} {link.ifaceA} ↔{' '}
                          {state.devices[link.deviceB]?.hostname ?? link.deviceB} {link.ifaceB}
                        </span>
                        <button
                          type="button"
                          className="builder-delete"
                          onClick={() => setState((prev) => disconnectBuilderIface(prev, link.deviceA, link.ifaceA))}
                          aria-label="Couper ce câble"
                          title="Couper"
                        >
                          <Trash2 size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <div className="sandbox-ok builder-tip">
              <span className="sandbox-ok-icon">
                <Lightbulb size={16} />
              </span>
              <div>
                <strong>Astuce</strong>
                <span>
                  Routeur : <code>enable</code>, <code>configure terminal</code>, <code>interface gi0/0</code>,{' '}
                  <code>ip address 192.168.10.1 255.255.255.0</code>, <code>no shutdown</code>.
                </span>
              </div>
            </div>
          </div>
        </aside>

        <div className="workbench-main">
          <TopologyPanel
            state={state}
            activeDeviceId={activeDevice?.id ?? ''}
            onSelectDevice={handleSelectDevice}
            viewBox={BUILDER_VIEWBOX}
            pulse={pulse}
            pingToast={pingToast}
            onQuickPing={handleQuickPing}
          />
          {activeDevice && activeSession ? (
            <TerminalPanel
              device={activeDevice}
              devices={devices}
              session={activeSession}
              quickCommands={quickCommands}
              onSelectDevice={handleSelectDevice}
              onCommand={handleCommand}
            />
          ) : (
            <section className="panel terminal-panel builder-empty-terminal">
              <div className="terminal-head">
                <div className="terminal-title">
                  <TerminalIcon size={15} />
                  <span>Terminal</span>
                </div>
              </div>
              <div className="builder-empty-body">
                <Play size={20} />
                <strong>Réseau vide</strong>
                <span>
                  Ajoutez un premier équipement avec les boutons du panneau de gauche (Poste,
                  Serveur, Commutateur, Routeur), puis cliquez dessus pour ouvrir sa console.
                </span>
                {mode === 'defis' && scenario && (
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setScenarioId('libre')}>
                    Voir les défis
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
