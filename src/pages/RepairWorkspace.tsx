import { Navigate, useParams } from 'react-router-dom';
import Workbench from '../components/Workbench';
import TicketPanel from '../components/TicketPanel';
import { getTicketById } from '../data/tickets';

export default function RepairWorkspace() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const ticket = getTicketById(ticketId);

  if (!ticket) return <Navigate to="/depannage" replace />;

  return (
    <div className="lab-page ticket-page">
      <Workbench
        key={ticket.id}
        initialState={ticket.initial}
        viewBox={ticket.viewBox}
        defaultDeviceId={ticket.defaultDeviceId}
        storageKey={`ticket:${ticket.id}`}
        sidebar={({ state, reset }) => <TicketPanel ticket={ticket} state={state} onReset={reset} />}
      />
    </div>
  );
}
