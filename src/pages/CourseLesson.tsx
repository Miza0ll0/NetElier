import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Boxes,
  Check,
  CircleCheckBig,
  Clock,
  FlaskConical,
  Lightbulb,
  Play,
  ShieldAlert,
  Target,
  Terminal,
  Wrench,
} from 'lucide-react';
import { getLessonById, type CourseAction, type CourseTrackId } from '../data/courses';
import { useProgress } from '../lib/progress';
import { trackActivityEvent } from '../lib/activity';

const TRACK_LABEL: Record<CourseTrackId, string> = {
  reseau: 'Réseau & CCNA',
  linux: 'Linux & Administration',
  cyber: 'Cybersécurité',
  depannage: 'Dépannage entreprise',
};

const ACTION_LABEL: Record<CourseAction['kind'], string> = {
  lab: 'Ouvrir le lab',
  room: 'Ouvrir la salle',
  ticket: 'Ouvrir le ticket',
  training: 'S’entraîner',
  builder: 'Ouvrir le constructeur',
};

function actionDone(
  action: CourseAction,
  progress: ReturnType<typeof useProgress>,
): boolean {
  const id = action.to.split('/').filter(Boolean).pop() ?? '';
  if (action.kind === 'builder') {
    const query = action.to.split('?')[1] ?? '';
    const scenarioId = new URLSearchParams(query).get('scenario') ?? 'libre';
    return scenarioId !== 'libre' && progress.isBuilderDone(scenarioId);
  }
  if (action.kind === 'lab') return progress.isLabDone(id);
  if (action.kind === 'ticket') return progress.isTicketDone(id);
  if (action.kind === 'room') {
    if (action.to === '/cybersecurite' || action.to === '/linux') return false;
    return progress.isCyberRoomDone(id);
  }
  if (action.to.includes('quiz')) return progress.quizAttempts > 0;
  return progress.subnetAnswered > 0;
}

export default function CourseLesson() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const found = getLessonById(lessonId);
  const progress = useProgress();
  const { setNote, notes } = progress;
  const currentLessonId = found?.lesson.id ?? '';

  useEffect(() => {
    if (currentLessonId) trackActivityEvent('lesson_opened', currentLessonId);
  }, [currentLessonId]);

  if (!found) return <Navigate to="/cours" replace />;

  const { track, lesson, index, next } = found;
  const done = progress.isLessonDone(lesson.id);

  return (
    <div className="page lesson-page">
      <div className="lesson-topline">
        <Link to="/cours" className="reset-button">
          <ArrowLeft size={13} />
          Tous les cours
        </Link>
        <span className={`track-chip tone-${track.tone}`}>{TRACK_LABEL[track.id]}</span>
        <span className="lesson-topline-meta">
          Leçon {index + 1}/{track.lessons.length} · <Clock size={12} /> {lesson.duration}
        </span>
      </div>

      <header className={`lesson-head tone-${track.tone}`}>
        <h1>{lesson.title}</h1>
        <p className="lesson-goal">
          <Target size={16} />
          {lesson.goal}
        </p>
      </header>

      <section className="lesson-actions">
        <div className="lesson-actions-head">
          <span className="eyebrow">
            <FlaskConical size={13} /> À faire maintenant
          </span>
          <h2>Le lab d’abord, la théorie ensuite.</h2>
          <p>Ouvrez l’exercice, essayez, bloquez si besoin, puis revenez lire « À retenir ».</p>
        </div>
        <div className="lesson-action-list">
          {lesson.actions.map((action) => {
            const isDone = actionDone(action, progress);
            return (
              <Link
                key={action.to}
                to={action.to}
                className={`lesson-action ${isDone ? 'is-done' : ''}`}
              >
                <span className="lesson-action-icon">
                  {action.kind === 'lab' ? (
                    <FlaskConical size={17} />
                  ) : action.kind === 'builder' ? (
                    <Boxes size={17} />
                  ) : action.kind === 'ticket' ? (
                    <Wrench size={17} />
                  ) : action.kind === 'training' ? (
                    <Play size={17} />
                  ) : (
                    <Terminal size={17} />
                  )}
                </span>
                <span className="lesson-action-copy">
                  <strong>{action.label}</strong>
                  <small>
                    {isDone ? 'Déjà validé — vous pouvez le refaire' : ACTION_LABEL[action.kind]}
                  </small>
                </span>
                {isDone ? (
                  <CircleCheckBig size={17} className="lesson-action-check" />
                ) : (
                  <ArrowRight size={16} className="lesson-action-arrow" />
                )}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="lesson-content">
        <div className="lesson-block">
          <h2>
            <BookOpen size={16} />
            À retenir
          </h2>
          <ul className="lesson-points">
            {lesson.keyPoints.map((point) => (
              <li key={point}>
                <span className="lesson-point-dot" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {lesson.commands && lesson.commands.length > 0 && (
          <div className="lesson-block">
            <h2>
              <Terminal size={16} />
              Commandes de la leçon
            </h2>
            <div className="lesson-commands">
              {lesson.commands.map((command) => (
                <div className="lesson-command" key={command.cmd}>
                  <code>{command.cmd}</code>
                  <span>{command.desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {lesson.tip && (
          <div className="lesson-tip">
            <Lightbulb size={16} />
            <span>{lesson.tip}</span>
          </div>
        )}

        <div className="lesson-block">
          <h2>Notes personnelles</h2>
          <textarea
            value={notes[`lesson:${lesson.id}`] ?? ''}
            onChange={(event) => setNote(`lesson:${lesson.id}`, event.target.value)}
            placeholder="Vos notes sur cette leçon…"
            style={{ width: '100%', minHeight: 90, padding: 10, borderRadius: 10, border: '1px solid var(--line-strong)', background: 'rgba(8,13,22,0.55)', color: '#eef5ff', fontFamily: 'inherit' }}
          />
        </div>
      </section>

      <footer className="lesson-footer">
        <button
          type="button"
          className={`btn ${done ? 'btn-secondary' : 'btn-primary'}`}
          onClick={() => {
            if (done) return;
            trackActivityEvent('lesson_completed', lesson.id);
            progress.markLessonDone(lesson.id);
          }}
          disabled={done}
        >
          {done ? (
            <>
              <Check size={15} />
              Leçon terminée
            </>
          ) : (
            'Marquer la leçon comme terminée'
          )}
        </button>
        {next ? (
          <Link to={`/cours/${next.id}`} className="btn btn-secondary lesson-next">
            Leçon suivante : {next.title}
            <ArrowRight size={15} />
          </Link>
        ) : (
          <Link to={`/cours`} className="btn btn-secondary lesson-next">
            Retour aux quatre écoles
            <ArrowRight size={15} />
          </Link>
        )}
      </footer>

      <div className="lesson-legal">
        <ShieldAlert size={14} />
        <span>
          Tous les exercices sont simulés dans votre navigateur. N’utilisez ces techniques que sur
          des systèmes dont vous avez l’autorisation.
        </span>
      </div>
    </div>
  );
}
