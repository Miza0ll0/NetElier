import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  GraduationCap,
  Network,
  ShieldAlert,
  Terminal,
  Wrench,
} from 'lucide-react';
import { courseTracks, totalLessons, type CourseTrackId } from '../data/courses';
import { labs } from '../data/labs';
import { tickets } from '../data/tickets';
import { cyberRooms } from '../data/cyber';
import { linuxRooms } from '../data/linuxRooms';
import { useProgress } from '../lib/progress';

const TRACK_ICONS: Record<CourseTrackId, typeof Network> = {
  reseau: Network,
  linux: Terminal,
  cyber: ShieldAlert,
  depannage: Wrench,
};

export default function Courses() {
  const { isLessonDone } = useProgress();
  const lessonsDone = courseTracks.reduce(
    (sum, track) => sum + track.lessons.filter((lesson) => isLessonDone(lesson.id)).length,
    0,
  );
  const total = totalLessons();

  return (
    <div className="page courses-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Cours &amp; labs</span>
          <h1>Quatre écoles. Un lab après chaque leçon.</h1>
          <p>
            Des leçons courtes, pensées pour être lues en 5 minutes puis mises en pratique tout de
            suite. Réseau et CCNA, Linux et administration, cybersécurité, dépannage d’entreprise :
            tout est gratuit, sans compte, et chaque leçon ouvre directement sur son laboratoire.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon violet">
            <GraduationCap size={20} />
          </span>
          <div>
            <strong>
              {lessonsDone}/{total} leçons
            </strong>
            <span>
              {labs.length} labs · {linuxRooms.length + cyberRooms.length} salles · {tickets.length} tickets
            </span>
          </div>
        </div>
      </header>

      <div className="course-method">
        <span className="course-method-step">
          <b>1</b> Lire la leçon (5 min)
        </span>
        <ArrowRight size={14} />
        <span className="course-method-step">
          <b>2</b> Faire le lab (10–25 min)
        </span>
        <ArrowRight size={14} />
        <span className="course-method-step">
          <b>3</b> Valider les objectifs
        </span>
        <ArrowRight size={14} />
        <span className="course-method-step">
          <b>4</b> Leçon suivante
        </span>
      </div>

      <div className="track-grid">
        {courseTracks.map((track) => {
          const Icon = TRACK_ICONS[track.id];
          const done = track.lessons.filter((lesson) => isLessonDone(lesson.id)).length;
          const percent = Math.round((done / track.lessons.length) * 100);
          const firstLesson = track.lessons.find((lesson) => !isLessonDone(lesson.id)) ?? track.lessons[0];
          return (
            <section className={`track-card tone-${track.tone}`} key={track.id}>
              <div className="track-card-head">
                <span className="track-icon">
                  <Icon size={20} />
                </span>
                <div className="track-card-titles">
                  <span className="track-platform">{track.platform}</span>
                  <h2>{track.title}</h2>
                  <p>{track.tagline}</p>
                </div>
              </div>

              <p className="track-desc">{track.description}</p>

              <div className="track-meta">
                <span className="track-chip">{track.level}</span>
                <span className="track-chip">
                  <BookOpen size={12} /> {track.lessons.length} leçons
                </span>
                <span className="track-chip">
                  <Clock size={12} /> ~{track.lessons.reduce((sum, lesson) => sum + (Number.parseInt(lesson.duration, 10) || 0), 0)} min
                </span>
              </div>

              <div className="track-progress">
                <div className="progress-track">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <span>
                  {done}/{track.lessons.length} leçons terminées
                </span>
              </div>

              <ol className="track-lessons">
                {track.lessons.map((lesson, index) => {
                  const isDone = isLessonDone(lesson.id);
                  return (
                    <li key={lesson.id}>
                      <Link to={`/cours/${lesson.id}`} className={`track-lesson ${isDone ? 'is-done' : ''}`}>
                        <span className="track-lesson-num">
                          {isDone ? <Check size={13} strokeWidth={3} /> : String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="track-lesson-title">{lesson.title}</span>
                        <span className="track-lesson-duration">{lesson.duration}</span>
                        <ArrowRight size={14} className="track-lesson-arrow" />
                      </Link>
                    </li>
                  );
                })}
              </ol>

              <Link to={`/cours/${firstLesson.id}`} className="btn btn-primary btn-small track-cta">
                {done > 0 ? 'Continuer cette école' : 'Commencer cette école'}
                <ArrowRight size={14} />
              </Link>
            </section>
          );
        })}
      </div>

      <div className="sandbox-callout">
        <div className="sandbox-callout-icon">
          <Terminal size={22} />
        </div>
        <div className="sandbox-callout-copy">
          <span className="eyebrow">Pas envie de lire ?</span>
          <h2>Foncez directement sur les labs.</h2>
          <p>
            Tous les laboratoires, salles Linux et salles cyber sont accessibles sans cours. Les
            leçons servent seulement à donner le vocabulaire avant de pratiquer.
          </p>
        </div>
        <div className="courses-cta-row">
          <Link to="/laboratoires" className="btn btn-secondary">
            Laboratoires
            <ArrowRight size={16} />
          </Link>
          <Link to="/linux" className="btn btn-secondary">
            Linux
            <ArrowRight size={16} />
          </Link>
          <Link to="/cybersecurite" className="btn btn-secondary">
            Cybersécurité
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
