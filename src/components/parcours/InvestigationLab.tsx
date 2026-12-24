import { useState, type FormEvent } from 'react';
import { Check, FileText, RotateCcw, X } from 'lucide-react';
import type { ParcoursMission } from '../../data/parcours/types';
import { isAcceptedAnswer } from '../../lib/parcoursEngine';

interface InvestigationLabProps {
  mission: ParcoursMission;
  onDoneChecks: (ids: string[]) => void;
  onReset: () => void;
}

export default function InvestigationLab({ mission, onDoneChecks, onReset }: InvestigationLabProps) {
  const config = mission.investigation;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!config) {
    return <div className="pc-tool-card">Scénario d’investigation indisponible.</div>;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const correctIds = config.questions
      .filter((question) => isAcceptedAnswer(answers[question.id] ?? '', question.accepted))
      .map((question) => question.id);
    onDoneChecks(correctIds);
  };

  return (
    <section className="pc-tool-card pc-investigation" aria-label="Scénario d’investigation">
      <header className="pc-tool-head">
        <div className="pc-tool-title">
          <span className="pc-tool-icon">
            <FileText size={16} />
          </span>
          <div>
            <strong>{config.logTitle}</strong>
            <small>{config.source}</small>
          </div>
        </div>
        <div className="pc-tool-actions">
          <span className="pc-local-badge">
            <i />
            journal simulé
          </span>
          <button type="button" className="pc-reset-btn" onClick={onReset}>
            <RotateCcw size={13} />
            Réinitialiser
          </button>
        </div>
      </header>

      <div className="pc-log-viewer" role="log" aria-label="Lignes de journal">
        {config.logLines.map((line, index) => (
          <div key={`${index}-${line.tone ?? 'output'}`} className={`pc-log-line tone-${line.tone ?? 'output'}`}>
            <span className="pc-log-num">{String(index + 1).padStart(2, '0')}</span>
            <span>{line.text}</span>
          </div>
        ))}
      </div>

      <form className="pc-investigation-form" onSubmit={submit}>
        {config.questions.map((question, index) => {
          const value = answers[question.id] ?? '';
          const ok = submitted && isAcceptedAnswer(value, question.accepted);
          const bad = submitted && !ok;
          return (
            <div
              key={question.id}
              className={`pc-investigation-question ${ok ? 'is-ok' : ''} ${bad ? 'is-bad' : ''}`}
            >
              <div className="pc-question-head">
                <span className="pc-question-num">{index + 1}</span>
                <label htmlFor={`q-${question.id}`}>{question.label}</label>
              </div>

              {question.kind === 'text' ? (
                <input
                  id={`q-${question.id}`}
                  className="pc-question-input"
                  value={value}
                  onChange={(event) =>
                    setAnswers((previous) => ({ ...previous, [question.id]: event.target.value }))
                  }
                  placeholder={question.placeholder}
                  autoComplete="off"
                  spellCheck={false}
                />
              ) : (
                <div className="pc-question-choices" role="radiogroup" aria-label={question.label}>
                  {(question.options ?? []).map((option, optionIndex) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={value === option}
                      className={`pc-choice ${value === option ? 'is-selected' : ''}`}
                      onClick={() =>
                        setAnswers((previous) => ({ ...previous, [question.id]: option }))
                      }
                    >
                      <span className="pc-choice-letter">{String.fromCharCode(65 + optionIndex)}</span>
                      <span>{option}</span>
                    </button>
                  ))}
                </div>
              )}

              {submitted && (
                <div className={`pc-question-feedback ${ok ? 'is-ok' : 'is-bad'}`} role="status">
                  {ok ? <Check size={14} /> : <X size={14} />}
                  <span>
                    {ok
                      ? question.explanation
                      : 'Ce n’est pas la bonne réponse. Relisez les lignes du journal et réessayez.'}
                  </span>
                </div>
              )}
            </div>
          );
        })}

        <div className="pc-investigation-actions">
          <button type="submit" className="pc-btn pc-btn-primary">
            <Check size={15} />
            Vérifier mes réponses
          </button>
        </div>
      </form>
    </section>
  );
}
