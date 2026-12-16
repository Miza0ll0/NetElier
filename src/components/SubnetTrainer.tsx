import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, CheckCircle2, Layers, Lightbulb, X } from 'lucide-react';
import { generateSubnetQuestion, type SubnetQuestion } from '../lib/subnet';
import { useProgress } from '../lib/progress';

type FieldKey = 'network' | 'broadcast' | 'firstHost' | 'lastHost';

const FIELDS: { key: FieldKey; label: string }[] = [
  { key: 'network', label: 'Adresse réseau' },
  { key: 'broadcast', label: 'Adresse de diffusion' },
  { key: 'firstHost', label: 'Première adresse utilisable' },
  { key: 'lastHost', label: 'Dernière adresse utilisable' },
];

const EMPTY_ANSWERS: Record<FieldKey, string> = {
  network: '',
  broadcast: '',
  firstHost: '',
  lastHost: '',
};

export default function SubnetTrainer() {
  const { recordSubnetAnswer, subnetCorrect, subnetAnswered, subnetBestStreak } = useProgress();
  const [question, setQuestion] = useState<SubnetQuestion>(() => generateSubnetQuestion());
  const [answers, setAnswers] = useState<Record<FieldKey, string>>(EMPTY_ANSWERS);
  const [submitted, setSubmitted] = useState(false);
  const [allCorrect, setAllCorrect] = useState(false);
  const [session, setSession] = useState({ correct: 0, total: 0, streak: 0 });

  const fieldResults = FIELDS.map((field) => ({
    ...field,
    ok: answers[field.key].trim() === question.answer[field.key],
  }));
  const accuracy = session.total > 0 ? Math.round((session.correct / session.total) * 100) : 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (submitted) return;
    const ok = FIELDS.every((field) => answers[field.key].trim() === question.answer[field.key]);
    setSubmitted(true);
    setAllCorrect(ok);
    const nextStreak = ok ? session.streak + 1 : 0;
    setSession((previous) => ({
      correct: previous.correct + (ok ? 1 : 0),
      total: previous.total + 1,
      streak: nextStreak,
    }));
    recordSubnetAnswer(ok, nextStreak);
  };

  const nextQuestion = () => {
    setQuestion(generateSubnetQuestion(question));
    setAnswers(EMPTY_ANSWERS);
    setSubmitted(false);
    setAllCorrect(false);
  };

  return (
    <div className="training-layout">
      <div className="trainer-card">
        <div className="trainer-card-top">
          <span className="trainer-badge">
            <Layers size={14} />
            Découpage IPv4
          </span>
          <div className="trainer-mini-stats">
            <span>
              Série <strong>{session.streak}</strong>
            </span>
            <span>
              Précision <strong>{accuracy}%</strong>
            </span>
          </div>
        </div>

        <div className="subnet-question">
          <span className="question-kicker">Quel est le découpage de cette adresse ?</span>
          <div className="subnet-address-display">
            <span className="ip">{question.ip}</span>
            <span className="prefix">/{question.prefix}</span>
          </div>
          <p>
            Masque : <code>{question.mask}</code> · trouvez le réseau, la diffusion et les deux
            bornes utilisables.
          </p>
        </div>

        <form className="subnet-form" onSubmit={handleSubmit}>
          <div className="subnet-fields">
            {FIELDS.map((field) => {
              const result = fieldResults.find((item) => item.key === field.key);
              const stateClass = submitted ? (result?.ok ? 'is-correct' : 'is-wrong') : '';
              return (
                <label key={field.key} className={`subnet-field ${stateClass}`}>
                  <span className="subnet-field-label">{field.label}</span>
                  <div className="subnet-input-wrap">
                    <input
                      className="subnet-input"
                      value={answers[field.key]}
                      onChange={(event) =>
                        setAnswers((previous) => ({ ...previous, [field.key]: event.target.value }))
                      }
                      placeholder="0.0.0.0"
                      disabled={submitted}
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label={field.label}
                    />
                    {submitted &&
                      (result?.ok ? (
                        <Check size={16} className="field-icon ok" />
                      ) : (
                        <X size={16} className="field-icon bad" />
                      ))}
                  </div>
                  {submitted && !result?.ok && (
                    <span className="field-correction">
                      Réponse : <code>{question.answer[field.key]}</code>
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {submitted && (
            <div className={`trainer-feedback ${allCorrect ? 'ok' : 'fail'}`} role="status">
              <div className="feedback-heading">
                {allCorrect ? <CheckCircle2 size={18} /> : <Lightbulb size={18} />}
                <strong>
                  {allCorrect
                    ? 'Exact, les quatre réponses sont bonnes !'
                    : 'Presque ! Voici le détail du calcul.'}
                </strong>
              </div>
              <div className="feedback-grid">
                <span>Masque</span>
                <code>{question.mask}</code>
                <span>Taille du bloc</span>
                <code>
                  {question.blockSize} adresses (2^{32 - question.prefix})
                </code>
                <span>Réseau</span>
                <code>{question.answer.network}</code>
                <span>Diffusion</span>
                <code>{question.answer.broadcast}</code>
                <span>Hôtes utilisables</span>
                <code>
                  {question.answer.firstHost} → {question.answer.lastHost}
                </code>
              </div>
            </div>
          )}

          <div className="trainer-actions">
            {!submitted ? (
              <button key="check-answer" type="submit" className="btn btn-primary">
                <Check size={16} />
                Vérifier mes réponses
              </button>
            ) : (
              <button
                key="next-question"
                type="button"
                className="btn btn-primary"
                onClick={nextQuestion}
              >
                Question suivante
                <ArrowRight size={16} />
              </button>
            )}
            <span className="trainer-tip">
              Format attendu : quatre nombres séparés par des points, sans espace.
            </span>
          </div>
        </form>
      </div>

      <aside className="training-aside">
        <div className="aside-card">
          <h3>
            <Lightbulb size={16} />
            La méthode en 4 temps
          </h3>
          <ol className="method-list">
            <li>
              <strong>Trouvez le masque.</strong>
              <span>
                /26 → 255.255.255.192. Chaque octet vaut 255, 0, ou la somme des bits de poids fort.
              </span>
            </li>
            <li>
              <strong>Calculez la taille du bloc.</strong>
              <span>2^(32 − préfixe). Pour /26 : 2^6 = 64 adresses.</span>
            </li>
            <li>
              <strong>Réseau et diffusion.</strong>
              <span>
                Le réseau est le multiple de 64 juste en dessous de l'IP. La diffusion est l'adresse
                juste avant le réseau suivant : réseau + taille du bloc − 1.
              </span>
            </li>
            <li>
              <strong>Hôtes utilisables.</strong>
              <span>
                Du réseau + 1 jusqu'à la diffusion − 1. Soit 62 hôtes pour un /26.
              </span>
            </li>
          </ol>
        </div>

        <div className="aside-card aside-stats">
          <h3>Vos statistiques</h3>
          <div className="aside-stat-row">
            <span>Bonnes réponses</span>
            <strong>
              {subnetCorrect} / {subnetAnswered}
            </strong>
          </div>
          <div className="aside-stat-row">
            <span>Meilleure série</span>
            <strong>{subnetBestStreak}</strong>
          </div>
          <p className="aside-note">Enregistré dans votre navigateur, sans compte.</p>
        </div>
      </aside>
    </div>
  );
}
