import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Layers,
  Network,
  Play,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import {
  findMissionLocation,
  flattenMissions,
  getTrack,
  moduleStats,
  parcoursTracks,
  trackStats,
  type ParcoursId,
  type ParcoursTrack,
} from '../data/parcours';
import type { ParcoursMission } from '../data/parcours/types';
import {
  getMissionChecks,
  loadParcoursProgress,
  saveParcoursProgress,
  type ParcoursProgress,
} from '../lib/parcours';
import MissionWorkspace from '../components/parcours/MissionWorkspace';
import CheatSheet from '../components/parcours/CheatSheet';
import CertificateModal from '../components/CertificateModal';

const ALL_MISSIONS = flattenMissions();
const TOTAL_MISSIONS = ALL_MISSIONS.length;
const TOTAL_MODULES = parcoursTracks.reduce((sum, track) => sum + track.modules.length, 0);
const TOTAL_LESSON_COMMANDS = parcoursTracks.reduce(
  (trackSum, track) =>
    trackSum +
    track.modules.reduce((moduleSum, module) => moduleSum + module.lesson.commands.length, 0),
  0,
);

const TRACK_ICONS = {
  server: Server,
  network: Network,
  shield: ShieldCheck,
} as const;

const SIMULATOR_LABEL: Record<ParcoursMission['simulator'], string> = {
  shell: 'Terminal Bash',
  powershell: 'PowerShell',
  cisco: 'Cisco IOS',
  ad: 'Active Directory',
  subnet: 'Subnetting',
  investigation: 'Analyse de logs',
};

const PRIORITY_CLASS: Record<ParcoursMission['priority'], string> = {
  Critique: 'priority-critical',
  Haute: 'priority-high',
  Moyenne: 'priority-medium',
};

type ParcoursTab = 'parcours' | 'cheatsheet';

function trackModuleCount(track: ParcoursTrack): number {
  return track.modules.length;
}

export default function Paths() {
  const [tab, setTab] = useState<ParcoursTab>('parcours');
  const [trackId, setTrackId] = useState<ParcoursId>('systeme');
  const [openModuleId, setOpenModuleId] = useState<string>(parcoursTracks[0].modules[0].id);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ParcoursProgress>(() => loadParcoursProgress());
  const [certificateOpen, setCertificateOpen] = useState(false);

  const selectedTrack = getTrack(trackId);
  const selectedStats = trackStats(selectedTrack, progress.completed);

  const globalDone = ALL_MISSIONS.filter((location) => progress.completed[location.mission.id]).length;
  const globalPercent = TOTAL_MISSIONS > 0 ? Math.round((globalDone / TOTAL_MISSIONS) * 100) : 0;

  const nextUncompleted = ALL_MISSIONS.find((location) => !progress.completed[location.mission.id]);
  const lastLocation = progress.lastMissionId ? findMissionLocation(progress.lastMissionId) : null;
  const resumeLocation = useMemo(() => {
    if (lastLocation && !progress.completed[lastLocation.mission.id]) return lastLocation;
    return nextUncompleted ?? lastLocation ?? ALL_MISSIONS[0];
  }, [lastLocation, nextUncompleted, progress.completed]);

  const markMissionComplete = useCallback((missionId: string) => {
    setProgress((previous) => {
      if (previous.completed[missionId]) return previous;
      const next: ParcoursProgress = {
        ...previous,
        completed: { ...previous.completed, [missionId]: new Date().toISOString() },
      };
      saveParcoursProgress(next);
      return next;
    });
  }, []);

  const openMission = (missionId: string) => {
    const location = findMissionLocation(missionId);
    if (!location) return;
    setTab('parcours');
    setTrackId(location.track.id);
    setOpenModuleId(location.module.id);
    setActiveMissionId(missionId);
    setProgress((previous) => {
      const next: ParcoursProgress = { ...previous, lastMissionId: missionId };
      saveParcoursProgress(next);
      return next;
    });
    window.scrollTo({ top: 0 });
  };

  const selectTrack = (nextTrack: ParcoursTrack) => {
    setTrackId(nextTrack.id);
    setOpenModuleId(nextTrack.modules[0].id);
  };

  const resetProgress = () => {
    if (!window.confirm('Réinitialiser toute la progression des parcours pratiques ?')) return;
    const empty: ParcoursProgress = { completed: {} };
    saveParcoursProgress(empty);
    setProgress(empty);
  };

  const activeLocation = activeMissionId ? findMissionLocation(activeMissionId) : null;

  if (activeLocation) {
    const nextLocation = ALL_MISSIONS[activeLocation.index + 1] ?? null;
    return (
      <div className="page parcours-page pc-page-workspace">
        <MissionWorkspace
          key={activeLocation.mission.id}
          mission={activeLocation.mission}
          trackTitle={activeLocation.track.title}
          moduleNumber={activeLocation.module.number}
          moduleTitle={activeLocation.module.title}
          isCompleted={Boolean(progress.completed[activeLocation.mission.id])}
          onBack={() => {
            setActiveMissionId(null);
            setTab('parcours');
            setTrackId(activeLocation.track.id);
            setOpenModuleId(activeLocation.module.id);
            window.scrollTo({ top: 0 });
          }}
          onComplete={markMissionComplete}
          onNext={nextLocation ? () => openMission(nextLocation.mission.id) : null}
        />
      </div>
    );
  }

  return (
    <div className="page parcours-page">
      <header className="pc-hero">
        <div className="pc-hero-copy">
          <span className="pc-eyebrow">
            <Sparkles size={13} />
            Plateforme d’entraînement pratique
          </span>
          <h1>
            Apprendre en administrant,
            <span> pas en regardant.</span>
          </h1>
          <p>
            3 parcours métiers, {TOTAL_MODULES} modules, {TOTAL_MISSIONS} missions guidées et leurs
            simulateurs dans le navigateur. Aucune machine virtuelle à installer : un ticket, un
            terminal, une preuve de réussite.
          </p>
          <div className="pc-hero-stats">
            <span>
              <strong>{TOTAL_MISSIONS}</strong> missions
            </span>
            <span>
              <strong>{TOTAL_MODULES}</strong> modules
            </span>
            <span>
              <strong>{TOTAL_LESSON_COMMANDS}</strong> commandes expliquées
            </span>
          </div>
        </div>

        <div className="pc-hero-card">
          <div className="pc-hero-card-top">
            <span>Progression globale</span>
            <strong>{globalPercent}%</strong>
          </div>
          <div className="pc-progress-track">
            <span style={{ width: `${globalPercent}%` }} />
          </div>
          <p>
            <Check size={13} />
            {globalDone} / {TOTAL_MISSIONS} missions validées · sauvegarde locale automatique
          </p>
          <div className="pc-hero-actions">
            <button
              type="button"
              className="pc-btn pc-btn-primary"
              onClick={() => resumeLocation && openMission(resumeLocation.mission.id)}
            >
              <Play size={15} />
              {globalDone > 0 ? 'Reprendre' : 'Commencer le parcours'}
            </button>
            <button type="button" className="pc-btn pc-btn-ghost" onClick={() => setCertificateOpen(true)}>
              <GraduationCap size={15} />
              Certificat
            </button>
          </div>
          {globalDone > 0 && (
            <button type="button" className="pc-reset-progress" onClick={resetProgress}>
              <RotateCcw size={12} />
              Réinitialiser ma progression
            </button>
          )}
        </div>
      </header>

      <div className="pc-tabs" role="tablist" aria-label="Sections des parcours">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'parcours'}
          className={`pc-tab ${tab === 'parcours' ? 'is-active' : ''}`}
          onClick={() => setTab('parcours')}
        >
          <Target size={15} />
          Parcours pratiques
          <span>{TOTAL_MISSIONS}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cheatsheet'}
          className={`pc-tab ${tab === 'cheatsheet' ? 'is-active' : ''}`}
          onClick={() => setTab('cheatsheet')}
        >
          <BookOpen size={15} />
          Aide-mémoire
          <span>Cheat Sheet</span>
        </button>
      </div>

      {tab === 'cheatsheet' ? (
        <CheatSheet />
      ) : (
        <>
          <section className="pc-tracks" aria-label="Choisir un parcours métier">
            {parcoursTracks.map((track) => {
              const Icon = TRACK_ICONS[track.icon];
              const stats = trackStats(track, progress.completed);
              const active = track.id === selectedTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`pc-track-card accent-${track.accent} ${active ? 'is-active' : ''}`}
                  onClick={() => selectTrack(track)}
                  aria-pressed={active}
                >
                  <div className="pc-track-top">
                    <span className="pc-track-icon">
                      <Icon size={19} />
                    </span>
                    <span className="pc-track-number">Parcours {track.number}</span>
                    {stats.percent === 100 && (
                      <span className="pc-track-complete">
                        <Trophy size={13} />
                        100 %
                      </span>
                    )}
                  </div>
                  <h2>{track.title}</h2>
                  <span className="pc-track-subtitle">{track.subtitle}</span>
                  <p>{track.description}</p>
                  <div className="pc-track-meta">
                    <span>
                      <Layers size={13} />
                      {trackModuleCount(track)} modules
                    </span>
                    <span>
                      <Target size={13} />
                      {stats.total} missions
                    </span>
                  </div>
                  <div className="pc-track-progress">
                    <div className="pc-progress-track">
                      <span style={{ width: `${stats.percent}%` }} />
                    </div>
                    <strong>{stats.percent}%</strong>
                  </div>
                  <span className="pc-track-cta">
                    {active ? 'Parcours affiché' : 'Ouvrir ce parcours'}
                    <ArrowRight size={14} />
                  </span>
                </button>
              );
            })}
          </section>

          <section className="pc-selected-track">
            <div className="pc-selected-head">
              <div>
                <span className="pc-eyebrow">Parcours {selectedTrack.number}</span>
                <h2>{selectedTrack.title}</h2>
                <p>{selectedTrack.subtitle}</p>
              </div>
              <div className="pc-selected-progress">
                <span>
                  {selectedStats.done}/{selectedStats.total} missions validées
                </span>
                <div className="pc-progress-track">
                  <span style={{ width: `${selectedStats.percent}%` }} />
                </div>
              </div>
            </div>

            <div className="pc-module-list">
              {selectedTrack.modules.map((module) => {
                const mStats = moduleStats(module, progress.completed);
                const open = openModuleId === module.id;
                return (
                  <article key={module.id} className={`pc-module-card ${open ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="pc-module-head"
                      onClick={() => setOpenModuleId((current) => (current === module.id ? '' : module.id))}
                      aria-expanded={open}
                    >
                      <span className="pc-module-number">{module.number}</span>
                      <span className="pc-module-title">
                        <small>
                          {module.level} · {module.duration} · {module.missions.length} mission
                          {module.missions.length > 1 ? 's' : ''}
                        </small>
                        <strong>{module.title}</strong>
                        <em>{module.subtitle}</em>
                      </span>
                      <span className="pc-module-side">
                        <span className="pc-module-count">
                          {mStats.done}/{mStats.total}
                        </span>
                        <span className="pc-module-mini-track">
                          <span style={{ width: `${mStats.percent}%` }} />
                        </span>
                        <span className="pc-module-chevron">
                          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </span>
                      </span>
                    </button>

                    {open && (
                      <div className="pc-module-body">
                        <section className="pc-lesson-card" aria-label={`Fiche de cours ${module.title}`}>
                          <div className="pc-lesson-head">
                            <span className="pc-lesson-badge">
                              <BookOpen size={14} />
                              Fiche de cours
                            </span>
                            <h3>{module.lesson.title}</h3>
                            <p>{module.lesson.goal}</p>
                          </div>

                          <div className="pc-lesson-points">
                            {module.lesson.points.map((point) => (
                              <div key={point.title} className="pc-lesson-point">
                                <strong>{point.title}</strong>
                                <p>{point.body}</p>
                              </div>
                            ))}
                          </div>

                          <div className="pc-lesson-commands">
                            <span className="pc-lesson-subtitle">Commandes indispensables</span>
                            <div className="pc-command-grid">
                              {module.lesson.commands.map((item) => (
                                <div key={item.command} className="pc-command-row">
                                  <code>{item.command}</code>
                                  <span>{item.description}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="pc-lesson-tip">
                            <Sparkles size={15} />
                            <p>{module.lesson.tip}</p>
                          </div>
                        </section>

                        <section className="pc-mission-list" aria-label={`Missions du module ${module.number}`}>
                          <div className="pc-mission-list-head">
                            <h3>
                              <Target size={16} />
                              Missions pratiques
                            </h3>
                            <span>Validez chaque objectif dans le simulateur</span>
                          </div>
                          <div className="pc-mission-grid">
                            {module.missions.map((mission) => {
                              const done = Boolean(progress.completed[mission.id]);
                              const checks = getMissionChecks(mission);
                              return (
                                <button
                                  key={mission.id}
                                  type="button"
                                  className={`pc-mission-card ${done ? 'is-done' : ''}`}
                                  onClick={() => openMission(mission.id)}
                                >
                                  <div className="pc-mission-card-top">
                                    <span className="pc-ticket-badge">{mission.ticket}</span>
                                    <span className={`ticket-priority ${PRIORITY_CLASS[mission.priority]}`}>
                                      {mission.priority}
                                    </span>
                                    {done && (
                                      <span className="pc-mission-done">
                                        <Check size={12} strokeWidth={3} />
                                        Validée
                                      </span>
                                    )}
                                  </div>
                                  <h4>{mission.title}</h4>
                                  <p>{mission.context}</p>
                                  <div className="pc-mission-meta">
                                    <span>
                                      <Clock size={12} />
                                      {mission.duration}
                                    </span>
                                    <span>
                                      <Target size={12} />
                                      {checks.length} objectifs
                                    </span>
                                    <span>{SIMULATOR_LABEL[mission.simulator]}</span>
                                  </div>
                                  <span className="pc-mission-cta">
                                    {done ? 'Refaire la mission' : 'Démarrer la mission'}
                                    <ArrowRight size={14} />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {certificateOpen && <CertificateModal onClose={() => setCertificateOpen(false)} />}
    </div>
  );
}
