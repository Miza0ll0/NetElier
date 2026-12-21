import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheckBig,
  Clock,
  Flag,
  Lightbulb,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { CyberDifficulty, CyberTask } from '../data/cyber';
import { getAnyRoomById, roomBasePath } from '../data/rooms';
import { checkCyberAnswer } from '../lib/cyber';
import { useProgress } from '../lib/progress';
import CyberConsole from '../components/CyberConsole';

const DIFFICULTY_CLASS: Record<CyberDifficulty, string> = {
  Facile: 'difficulty-beginner',
  Moyen: 'difficulty-intermediate',
  Difficile: 'difficulty-advanced',
};

function CyberTaskCard({
  roomId,
  task,
  index,
  done,
}: {
  roomId: string;
  task: CyberTask;
  index: number;
  done: boolean;
}) {
  const { completeCyberTask } = useProgress();
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const [wrongChoice, setWrongChoice] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  const submitText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!value.trim()) return;
    if (checkCyberAnswer(task, value)) {
      completeCyberTask(roomId, task.id);
      setError(false);
    } else {
      setError(true);
    }
  };

  const choose = (optionIndex: number) => {
    if (checkCyberAnswer(task, optionIndex)) {
      completeCyberTask(roomId, task.id);
      setError(false);
      setWrongChoice(null);
    } else {
      setError(true);
      setWrongChoice(optionIndex);
    }
  };

  return (
    <article className={`cyber-task ${done ? 'is-done' : ''}`}>
      <div className="cyber-task-head">
        <span className="cyber-task-bullet">{done ? <Check size={13} strokeWidth={3} /> : index + 1}</span>
        <div>
          <h3>{task.title}</h3>
          <span className="cyber-task-kind">
            {task.kind === 'choice' ? 'QCM' : task.kind === 'flag' ? 'Flag' : 'Réponse courte'}
          </span>
        </div>
      </div>
      <p className="cyber-task-prompt">{task.prompt}</p>

      {done ? (
        <div className="cyber-task-result">
          <strong>
            <CircleCheckBig size={14} />
            Validé
          </strong>
          <p>{task.explanation}</p>
        </div>
      ) : task.kind === 'choice' ? (
        <div className="cyber-choices">
          {task.options?.map((option, optionIndex) => (
            <button
              key={option}
              type="button"
              className={`cyber-choice ${wrongChoice === optionIndex ? 'is-wrong' : ''}`}
              onClick={() => choose(optionIndex)}
            >
              <span className="cyber-choice-letter">{String.fromCharCode(65 + optionIndex)}</span>
              <span>{option}</span>
            </button>
          ))}
        </div>
      ) : (
        <form className="cyber-task-form" onSubmit={submitText}>
          <input
            className={`cyber-answer-input ${error ? 'has-error' : ''}`}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(false);
            }}
            placeholder={task.placeholder ?? 'Votre réponse'}
            aria-label={`Réponse à l’étape ${index + 1} : ${task.title}`}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-primary btn-small">
            Valider
          </button>
        </form>
      )}

      {!done && error && (
        <p className="cyber-answer-error" role="alert">
          Ce n’est pas la bonne réponse. Relisez l’énoncé ou ouvrez un indice.
        </p>
      )}

      {!done && task.hint && (
        <div className="cyber-hint-block">
          <button type="button" className="cyber-hint-toggle" onClick={() => setShowHint((current) => !current)}>
            <Lightbulb size={13} />
            {showHint ? 'Masquer l’indice' : 'Afficher un indice'}
          </button>
          {showHint && <p>{task.hint}</p>}
        </div>
      )}
    </article>
  );
}

export default function CyberRoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const room = getAnyRoomById(roomId);
  const { cyberTasks, isCyberTaskDone, markCyberRoomComplete } = useProgress();

  const tasksDone = room ? room.tasks.filter((task) => isCyberTaskDone(room.id, task.id)).length : 0;
  const allDone = Boolean(room && tasksDone === room.tasks.length);

  useEffect(() => {
    if (room && allDone) markCyberRoomComplete(room.id);
  }, [room, allDone, markCyberRoomComplete]);

  if (!room) return <Navigate to="/cybersecurite" replace />;

  const basePath = roomBasePath(room.id);
  const nextRoom = getAnyRoomById(room.nextRoomId);
  const completedIds = cyberTasks[room.id] ?? [];
  const percent = Math.round((tasksDone / room.tasks.length) * 100);

  return (
    <div className="lab-page cyber-page">
      <div className="cyber-workspace">
        <aside className="panel mission-panel cyber-tasks-panel">
          <div className="mission-content">
            <div className="mission-topline">
              <span className="eyebrow">
                Salle {String(room.number).padStart(2, '0')} · {room.points} pts
              </span>
              <Link to={basePath} className="reset-button">
                <ArrowLeft size={13} />
                Toutes les salles
              </Link>
            </div>

            {allDone && (
              <div className="success-card" role="status">
                <span className="success-icon">
                  <Trophy size={18} />
                </span>
                <div className="success-copy">
                  <strong>Salle terminée !</strong>
                  <p>
                    {room.tasks.length} étapes validées · +{room.points} points
                  </p>
                </div>
                {nextRoom ? (
                  <Link to={`${basePath}/${nextRoom.id}`} className="btn btn-primary btn-small success-action">
                    Salle suivante
                    <ArrowRight size={14} />
                  </Link>
                ) : (
                  <Link to={basePath} className="btn btn-primary btn-small success-action">
                    Toutes les salles
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}

            <h1 className="mission-title">{room.title}</h1>
            <p className="mission-brief">{room.brief}</p>

            <div className="mission-meta">
              <span className={`difficulty ${DIFFICULTY_CLASS[room.difficulty]}`}>{room.difficulty}</span>
              <span className="mission-duration">
                <Clock size={13} />
                {room.duration}
              </span>
              <span className="cyber-points-chip">
                <Flag size={12} />
                {room.points} pts
              </span>
            </div>

            <div className="cyber-scope-note">
              <ShieldCheck size={16} />
              <span>{room.objective}</span>
            </div>

            <section className="mission-section">
              <div className="section-heading-row">
                <h2>
                  <Flag size={15} />
                  Étapes de la salle
                </h2>
                <span className="count-pill">
                  {tasksDone}/{room.tasks.length}
                </span>
              </div>
              <div className="progress-track">
                <span style={{ width: `${percent}%` }} />
              </div>

              <div className="cyber-task-list">
                {room.tasks.map((task, index) => (
                  <CyberTaskCard
                    key={task.id}
                    roomId={room.id}
                    task={task}
                    index={index}
                    done={completedIds.includes(task.id) || isCyberTaskDone(room.id, task.id)}
                  />
                ))}
              </div>
            </section>
          </div>
        </aside>

        <div className="cyber-main">
          <CyberConsole key={room.id} room={room} />
        </div>
      </div>
    </div>
  );
}
