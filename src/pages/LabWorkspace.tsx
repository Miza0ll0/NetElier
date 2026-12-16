import { Navigate, useParams } from 'react-router-dom';
import Workbench from '../components/Workbench';
import MissionPanel from '../components/MissionPanel';
import { getLabById } from '../data/labs';

export default function LabWorkspace() {
  const { labId } = useParams<{ labId: string }>();
  const lab = getLabById(labId);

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
    </div>
  );
}
