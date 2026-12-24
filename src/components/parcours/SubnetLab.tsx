import { useMemo, useState, type FormEvent } from 'react';
import { Check, Layers, RotateCcw, X } from 'lucide-react';
import type { ParcoursMission } from '../../data/parcours/types';
import { SUBNET_CHECKS, subnetExpected } from '../../lib/parcours';

interface SubnetLabProps {
  mission: ParcoursMission;
  onDoneChecks: (ids: string[]) => void;
  onReset: () => void;
}

type FieldKey = 'mask' | 'network' | 'broadcast' | 'firstHost' | 'lastHost';

const FIELDS: { key: FieldKey; label: string; placeholder: string }[] = [
  { key: 'mask', label: 'Masque de sous-réseau', placeholder: '255.255.255.0' },
  { key: 'network', label: 'Adresse réseau', placeholder: '10.0.0.0' },
  { key: 'broadcast', label: 'Adresse de diffusion', placeholder: '10.0.0.255' },
  { key: 'firstHost', label: 'Première adresse d’hôte', placeholder: '10.0.0.1' },
  { key: 'lastHost', label: 'Dernière adresse d’hôte', placeholder: '10.0.0.254' },
];

const EMPTY: Record<FieldKey, string> = {
  mask: '',
  network: '',
  broadcast: '',
  firstHost: '',
  lastHost: '',
};

export default function SubnetLab({ mission, onDoneChecks, onReset }: SubnetLabProps) {
  const expected = useMemo(() => subnetExpected(mission), [mission]);
  const [answers, setAnswers] = useState<Record<FieldKey, string>>(EMPTY);
  const [submitted, setSubmitted] = useState(false);

  if (!mission.subnet || !expected) {
    return <div className="pc-tool-card">Exercice de sous-réseau indisponible.</div>;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const correctIds = SUBNET_CHECKS.filter((item) => {
      const field = FIELDS.find((candidate) => candidate.key === item.key);
      return field ? answers[field.key].trim() === expected[item.key] : false;
    }).map((item) => item.id);
    onDoneChecks(correctIds);
  };

  const allCorrect = FIELDS.every((field) => answers[field.key].trim() === expected[field.key]);

  return (
    <section className="pc-tool-card pc-subnet" aria-label="Exercice de calcul de sous-réseau">
      <header className="pc-tool-head">
        <div className="pc-tool-title">
          <span className="pc-tool-icon">
            <Layers size={16} />
          </span>
          <div>
            <strong>Atelier subnetting</strong>
            <small>{mission.subnet.scenario}</small>
          </div>
        </div>
        <div className="pc-tool-actions">
          <span className="pc-local-badge">
            <i />
            calcul guidé
          </span>
          <button type="button" className="pc-reset-btn" onClick={onReset}>
            <RotateCcw size={13} />
            Réinitialiser
          </button>
        </div>
      </header>

      <div className="pc-subnet-body">
        <div className="pc-subnet-address">
          <span>Adresse et préfixe à découper</span>
          <div>
            <strong>{mission.subnet.ip}</strong>
            <em>/{mission.subnet.prefix}</em>
          </div>
          <p>
            1. Convertissez le préfixe en masque. 2. Trouvez la taille du bloc. 3. Déduisez réseau,
            diffusion et plage d’hôtes.
          </p>
        </div>

        <form className="pc-form" onSubmit={submit}>
          <div className="pc-subnet-fields">
            {FIELDS.map((field) => {
              const check = SUBNET_CHECKS.find((item) => item.key === field.key);
              const ok = submitted && answers[field.key].trim() === expected[field.key];
              const bad = submitted && !ok;
              return (
                <label key={field.key} className={`pc-field pc-subnet-field ${ok ? 'is-ok' : ''} ${bad ? 'is-bad' : ''}`}>
                  <span>
                    {field.label}
                    {submitted && ok && <Check size={13} />}
                    {submitted && bad && <X size={13} />}
                  </span>
                  <input
                    value={answers[field.key]}
                    onChange={(event) =>
                      setAnswers((previous) => ({ ...previous, [field.key]: event.target.value }))
                    }
                    placeholder={field.placeholder}
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  {submitted && bad && (
                    <small className="pc-field-correction">
                      À revoir{check ? ` : ${check.label}` : ''}. Utilisez l’indice ou la solution expliquée.
                    </small>
                  )}
                </label>
              );
            })}
          </div>

          <div className="pc-subnet-actions">
            <button type="submit" className="pc-btn pc-btn-primary">
              <Check size={15} />
              Vérifier mes réponses
            </button>
            {submitted && (
              <span className={`pc-subnet-result ${allCorrect ? 'is-ok' : 'is-bad'}`} role="status">
                {allCorrect
                  ? 'Parfait : les 5 valeurs sont exactes.'
                  : 'Certaines valeurs sont incorrectes. Corrigez puis vérifiez à nouveau.'}
              </span>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
