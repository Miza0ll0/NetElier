import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CircleHelp, RotateCcw, Terminal, Trophy, X } from 'lucide-react';
import { createQuizSession, quizQuestions, type QuizSessionQuestion } from '../data/quiz';
import { useProgress } from '../lib/progress';
import { trackActivityEvent } from '../lib/activity';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const SEEN_KEY = 'netelier:quiz:seen:v1';

function loadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function saveSeen(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // Stockage local indisponible : le tirage reste aléatoire.
  }
}

/** Tire 8 questions en évitant celles des derniers quiz, pour ne jamais rejouer le même questionnaire. */
function startSession(): QuizSessionQuestion[] {
  const seen = loadSeen();
  const quiz = createQuizSession(8, seen);
  const ids = quiz.map((question) => question.originalId);
  const keep = Math.max(0, Math.min(24, quizQuestions.length - 8));
  saveSeen([...ids, ...seen].slice(0, keep));
  return quiz;
}

export default function CliQuiz() {
  const { recordQuiz, quizBest, quizTotal, quizAttempts, quizMissed } = useProgress();
  const [quiz, setQuiz] = useState<QuizSessionQuestion[]>(() => startSession());
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);

  const current = quiz[index];
  const progressPercent = Math.round(((index + (selected !== null ? 1 : 0)) / quiz.length) * 100);
  const isCorrect = selected !== null && selected === current.answer;

  const handleSelect = (optionIndex: number) => {
    if (selected !== null) return;
    setSelected(optionIndex);
    if (optionIndex === current.answer) setScore((value) => value + 1);
    else setMissed((prev) => [...prev, current.originalId]);
  };

  const handleNext = () => {
    if (selected === null) return;
    if (index + 1 >= quiz.length) {
      recordQuiz(score, quiz.length, missed);
      trackActivityEvent('quiz_attempt', 'quiz-cli', { score, total: quiz.length });
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  const restart = () => {
    setQuiz(startSession());
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    setMissed([]);
  };

  const startReview = () => {
    const ids = [...new Set(quizMissed)];
    if (ids.length === 0) return;
    const allIds = quizQuestions.map((q) => q.id);
    const exclude = allIds.filter((id) => !ids.includes(id));
    setQuiz(createQuizSession(ids.length, exclude));
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    setMissed([]);
  };

  const bestScore = Math.max(quizBest, finished ? score : 0);
  const bestTotal = quizTotal || quiz.length;

  return (
    <div className="training-layout">
      <div className="trainer-card quiz-card">
        {finished ? (
          <div className="quiz-result">
            <span className="quiz-result-icon">
              <Trophy size={28} />
            </span>
            <span className="eyebrow">Quiz terminé</span>
            <h2>
              {score} <span>/ {quiz.length}</span>
            </h2>
            <p>
              {score >= 7
                ? 'Excellent ! Les commandes essentielles sont solides.'
                : score >= 5
                  ? 'Bonne base. Rejouez pour ancrer les réflexes.'
                  : 'Le CLI demande un peu de pratique. Un lab et ça repart !'}
            </p>
            <div className="quiz-result-stats">
              <div>
                <span>Meilleur score</span>
                <strong>
                  {bestScore}/{bestTotal}
                </strong>
              </div>
              <div>
                <span>Quiz terminés</span>
                <strong>{quizAttempts}</strong>
              </div>
            </div>
            <div className="quiz-result-actions">
              {quizMissed.length > 0 && (
                <button type="button" className="btn btn-ghost" onClick={startReview}>
                  Révision des erreurs ({quizMissed.length})
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={restart}>
                <RotateCcw size={15} />
                Recommencer un quiz
              </button>
              <Link to="/laboratoires/isolation-vlan" className="btn btn-ghost">
                Mettre en pratique
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="trainer-card-top">
              <span className="trainer-badge">
                <CircleHelp size={14} />
                {current.category}
              </span>
              <span className="quiz-counter">
                Question {index + 1} / {quiz.length}
              </span>
            </div>

            <div className="progress-track quiz-progress">
              <span style={{ width: `${progressPercent}%` }} />
            </div>

            <div className="quiz-question-block">
              <span className="question-kicker">Choisissez la bonne réponse</span>
              <h2>{current.question}</h2>
            </div>

            <div className="quiz-options">
              {current.options.map((option, optionIndex) => {
                const answered = selected !== null;
                const correct = optionIndex === current.answer;
                const chosen = optionIndex === selected;
                const stateClass = answered
                  ? correct
                    ? 'is-correct'
                    : chosen
                      ? 'is-wrong'
                      : 'is-dim'
                  : '';
                return (
                  <button
                    key={`${optionIndex}-${option}`}
                    type="button"
                    className={`quiz-answer ${stateClass}`}
                    onClick={() => handleSelect(optionIndex)}
                    disabled={answered}
                  >
                    <span className="quiz-letter">{OPTION_LETTERS[optionIndex]}</span>
                    <code>{option}</code>
                    {answered && correct && <Check size={17} className="quiz-mark ok" />}
                    {answered && chosen && !correct && <X size={17} className="quiz-mark bad" />}
                  </button>
                );
              })}
            </div>

            {selected !== null && (
              <div className={`trainer-feedback ${isCorrect ? 'ok' : 'fail'}`} role="status">
                <div className="feedback-heading">
                  {isCorrect ? <Check size={18} /> : <CircleHelp size={18} />}
                  <strong>
                    {isCorrect
                      ? 'Bonne réponse !'
                      : `Pas tout à fait. La bonne réponse est ${OPTION_LETTERS[current.answer]}.`}
                  </strong>
                </div>
                <p className="feedback-text">{current.explanation}</p>
              </div>
            )}

            <div className="trainer-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleNext}
                disabled={selected === null}
              >
                {index + 1 >= quiz.length ? 'Voir mon score' : 'Question suivante'}
                <ArrowRight size={16} />
              </button>
              <span className="trainer-tip">
                Une seule réponse par question. L'explication s'affiche juste après.
              </span>
            </div>
          </>
        )}
      </div>

      <aside className="training-aside">
        <div className="aside-card">
          <h3>
            <Terminal size={16} />
            Les 3 modes à reconnaître
          </h3>
          <ul className="mode-list">
            <li>
              <code>SW1&gt;</code>
              <div>
                <strong>Mode utilisateur</strong>
                <span>Inspection de base. Tapez enable pour continuer.</span>
              </div>
            </li>
            <li>
              <code>SW1#</code>
              <div>
                <strong>Mode privilégié</strong>
                <span>Commandes show complètes, ping, configure terminal.</span>
              </div>
            </li>
            <li>
              <code>SW1(config)#</code>
              <div>
                <strong>Configuration globale</strong>
                <span>hostname, vlan, interface, ip route. Tapez end pour sortir.</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="aside-card aside-stats">
          <h3>Vos statistiques</h3>
          <div className="aside-stat-row">
            <span>Meilleur score</span>
            <strong>{quizAttempts > 0 ? `${quizBest}/${quizTotal || quiz.length}` : '—'}</strong>
          </div>
          <div className="aside-stat-row">
            <span>Quiz terminés</span>
            <strong>{quizAttempts}</strong>
          </div>
          <p className="aside-note">
            Chaque session tire 8 questions parmi {quizQuestions.length}, sans reprendre celles des derniers quiz.
          </p>
        </div>
      </aside>
    </div>
  );
}
