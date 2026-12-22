import { useNavigate } from "react-router-dom";
import { TicketForm } from "@features/ticket/create-ticket";
import type { AssistantAgentProps } from "../../model/agents";

/** El mismo formulario de `/tickets/new`, dentro del panel de Langostín. */
export default function TicketFormAgent({ onDone }: AssistantAgentProps) {
  const navigate = useNavigate();
  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <TicketForm
        onView={(ticketId) => {
          onDone();
          navigate(`/tickets/${ticketId}`);
        }}
      />
    </div>
  );
}
