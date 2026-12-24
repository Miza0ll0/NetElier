import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Target,
  Trophy,
} from 'lucide-react';
import type { ParcoursMission } from '../../data/parcours/types';
import { getMissionChecks } from '../../lib/parcours';
import ParcoursTerminal from './ParcoursTerminal';
import AdSimulator from './AdSimulator';
import SubnetLab from './SubnetLab';
import InvestigationLab from './InvestigationLab';

interface MissionWorkspaceProps {
  mission: ParcoursMission;
  trackTitle: string;
  moduleNumber: string;
  moduleTitle: string;
  isCompleted: boolean;
  onBack: () => void;
  onComplete: (missionId: string) => void;
  onNext: (() => void) | null;
}

const PRIORITY_CLASS: Record<ParcoursMission['priority'], string> = {
  Critique: 'priority-critical',
  Haute: 'priority-high',
  Moyenne: 'priority-medium',
};

const SIMULATOR_LABEL: Record<ParcoursMission['simulator'], string> = {
  shell: 'Terminal Bash',
  powershell: 'PowerShell',
  cisco: 'Cisco IOS',
  ad: 'Active Directory',
  subnet: 'Subnetting',
  investigation: 'Analyse de logs',
};

export default function MissionWorkspace({
  mission,
  trackTitle,
  moduleNumber,
  moduleTitle,
  isCompleted,
  onBack,
  onComplete,
  onNext,
}: MissionWorkspaceProps) {
  const checks = useMemo(() => getMissionChecks(mission), [mission]);
  const [doneChecks, setDoneChecks] = useState<string[]>([]);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [simulatorKey, setSimulatorKey] = useState(0);
  const completedRef = useRef(false);

  const allDone = checks.length > 0 && checks.every((check) => doneChecks.includes(check.id));
  const percent = checks.length > 0 ? Math.round((doneChecks.length / checks.length) * 100) : 0;

  useEffect(() => {
    if (!allDone || completedRef.current) return;
    completedRef.current = true;
    onComplete(mission.id);
  }, [allDone, mission.id, onComplete]);

  const handleDoneChecks = useCallback((ids: string[]) => {
    setDoneChecks(ids);
  }, []);

  const handleReset = () => {
    setDoneChecks([]);
    setHintsShown(0);
    setShowSolution(false);
    completedRef.current = false;
    setSimulatorKey((value) => value + 1);
  };

  return (
    <div className="pc-workspace-wrap">
      <div className="pc-workspace-top">
        <button type="button" className="pc-back-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          Retour au parcours
        </button>
        <div className="pc-workspace-crumbs">
          <span>{trackTitle}</span>
          <span className="pc-crumb-sep">/</span>
          <span>
            Module {moduleNumber} · {moduleTitle}
          </span>
        </div>
      </div>

      <div className="pc-workspace">
        <aside className="pc-mission-panel">
          <div className="pc-mission-topline">
            <span className="pc-ticket-badge">{mission.ticket}</span>
            <span className={`ticket-priority ${PRIORITY_CLASS[mission.priority]}`}>
              Priorité {mission.priority}
            </span>
            {isCompleted && (
              <span className="pc-done-badge">
                <Check size={12} strokeWidth={3} />
                Déjà validée
              </span>
            )}
          </div>

          {allDone && (
            <div className="pc-success-card" role="status">
              <span className="pc-success-icon">
                <Trophy size={18} />
              </span>
              <div>
                <strong>Mission validée !</strong>
                <p>{checks.length} objectif{checks.length > 1 ? 's' : ''} atteint{checks.length > 1 ? 's' : ''}.</p>
              </div>
              {onNext ? (
                <button type="button" className="pc-btn pc-btn-primary pc-btn-small" onClick={onNext}>
                  Mission suivante
                  <ArrowRight size={14} />
                </button>
              ) : (
                <button type="button" className="pc-btn pc-btn-ghost pc-btn-small" onClick={onBack}>
                  Tous les parcours
                </button>
              )}
            </div>
          )}

          <div className="pc-ticket-card">
            <div className="pc-ticket-row">
              <span>
                <strong>Entreprise</strong>
                {mission.company}
              </span>
              <span>
                <strong>Service</strong>
                {mission.service}
              </span>
            </div>
            <div className="pc-ticket-row">
              <span>
                <strong>Simulateur</strong>
                {SIMULATOR_LABEL[mission.simulator]}
              </span>
              <span>
                <strong>Durée conseillée</strong>
                <i className="pc-duration">
                  <Clock size={12} />
                  {mission.duration}
                </i>
              </span>
            </div>
          </div>

          <span className="pc-mission-kicker">{mission.number}</span>
          <h1>{mission.title}</h1>
          <p className="pc-mission-context">{mission.context}</p>

          <section className="pc-mission-section">
            <div className="pc-section-head">
              <h2>
                <Target size={15} />
                Objectifs à atteindre
              </h2>
              <span className="pc-count-pill">
                {doneChecks.length}/{checks.length}
              </span>
            </div>
            <div className="pc-progress-track">
              <span style={{ width: `${percent}%` }} />
            </div>
            <ul className="pc-objectives">
              {checks.map((check) => {
                const done = doneChecks.includes(check.id);
                return (
                  <li key={check.id} className={done ? 'is-done' : ''}>
                    <span className="pc-objective-check">{done && <Check size={12} strokeWidth={3} />}</span>
                    <span>{check.label}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="pc-mission-section">
            <div className="pc-section-head">
              <h2>
                <Lightbulb size={15} />
                Indice progressif
              </h2>
              <span className="pc-count-pill">
                {hintsShown}/{mission.hints.length}
              </span>
            </div>
            {hintsShown > 0 && (
              <div className="pc-hint-list">
                {mission.hints.slice(0, hintsShown).map((hint, index) => (
                  <div key={hint} className="pc-hint-item">
                    <span>{index + 1}</span>
                    <p>{hint}</p>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              className="pc-btn pc-btn-ghost pc-btn-full"
              onClick={() => setHintsShown((count) => Math.min(mission.hints.length, count + 1))}
              disabled={hintsShown >= mission.hints.length}
            >
              <Lightbulb size={14} />
              {hintsShown === 0
                ? 'Afficher un indice'
                : hintsShown >= mission.hints.length
                  ? 'Tous les indices sont affichés'
                  : `Indice suivant (${hintsShown + 1}/${mission.hints.length})`}
            </button>
          </section>

          <section className="pc-mission-section">
            <button
              type="button"
              className="pc-solution-toggle"
              onClick={() => setShowSolution((value) => !value)}
              aria-expanded={showSolution}
            >
              <span>
                {showSolution ? <EyeOff size={15} /> : <Eye size={15} />}
                {showSolution ? 'Masquer la solution expliquée' : 'Solution expliquée'}
              </span>
              {showSolution ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showSolution && (
              <div className="pc-solution-body">
                {mission.solution.map((group) => (
                  <div key={group.title} className="pc-solution-group">
                    <strong>{group.title}</strong>
                    <ol>
                      {group.lines.map((line, index) => (
                        <li key={`${line.command}-${index}`}>
                          <code>{line.command}</code>
                          <p>{line.comment}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )}
          </section>

          <button type="button" className="pc-btn pc-btn-ghost pc-btn-full pc-reset-mission" onClick={handleReset}>
            <RotateCcw size={14} />
            Réinitialiser la mission
          </button>
        </aside>

        <div className="pc-simulator-col">
          {mission.simulator === 'ad' && (
            <AdSimulator
              key={simulatorKey}
              mission={mission}
              onDoneChecks={handleDoneChecks}
              onReset={handleReset}
            />
          )}
          {mission.simulator === 'subnet' && (
            <SubnetLab
              key={simulatorKey}
              mission={mission}
              onDoneChecks={handleDoneChecks}
              onReset={handleReset}
            />
          )}
          {mission.simulator === 'investigation' && (
            <InvestigationLab
              key={simulatorKey}
              mission={mission}
              onDoneChecks={handleDoneChecks}
              onReset={handleReset}
            />
          )}
          {mission.simulator !== 'ad' &&
            mission.simulator !== 'subnet' &&
            mission.simulator !== 'investigation' && (
              <ParcoursTerminal
                key={simulatorKey}
                mission={mission}
                onDoneChecks={handleDoneChecks}
                onReset={handleReset}
              />
            )}
        </div>
      </div>
    </div>
  );
}
