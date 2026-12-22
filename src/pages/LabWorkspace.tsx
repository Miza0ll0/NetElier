import { Navigate, useParams } from 'react-router-dom';
import Workbench from '../components/Workbench';
import MissionPanel from '../components/MissionPanel';
import { getLabById } from '../data/labs';
import { useProgress } from '../lib/progress';

export default function LabWorkspace() {
  const { labId } = useParams<{ labId: string }>();
  const lab = getLabById(labId);
  const progress = useProgress();
  const { setNote, notes } = progress;

  if (!lab) return <Navigate to="/laboratoires" replace />;

  return (
    <div className="lab-page">
      <Workbench
        key={lab.id}
        initialState={lab.initial}
        viewBox={lab.viewBox}
        defaultDeviceId={lab.defaultDeviceId}
        storageKey={`lab:${lab.id}`}
        sidebar={({ state, reset }) => <MissionPanel lab={lab} state={state} onReset={reset} />}
      />
      <section style={{ maxWidth: 900, margin: '16px auto', padding: '0 16px' }}>
        <h3>Notes personnelles</h3>
        <textarea
          value={notes[`lab:${lab.id}`] ?? ''}
          onChange={(event) => setNote(`lab:${lab.id}`, event.target.value)}
          placeholder="Vos notes sur ce lab…"
          style={{ width: '100%', minHeight: 90, padding: 10, borderRadius: 10, border: '1px solid var(--line-strong)', background: 'rgba(8,13,22,0.55)', color: '#eef5ff', fontFamily: 'inherit' }}
        />
      </section>
    </div>
  );
}
