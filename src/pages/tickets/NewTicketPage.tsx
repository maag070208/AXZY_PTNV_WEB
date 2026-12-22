import { ITCard } from "@axzydev/axzy_ui_system";
import { LuTicket } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TicketForm } from "@features/ticket/create-ticket";
import { useGoBack } from "@shared/lib/useGoBack";
import { AppPage } from "@shared/ui/app-page";

export default function NewTicketPage() {
  const { t } = useTranslation(["tickets", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  return (
    <AppPage
      className="m-0! p-0! px-4! sm:px-8! min-w-full! pb-24!"
      noPadding
      title={t("new.title")}
      description={t("new.description")}
      icon={<LuTicket size={20} />}
      backAction={() => goBack("/tickets")}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("list.title"), onClick: () => navigate("/tickets") },
        { label: t("new.title") },
      ]}
    >
      <ITCard className="mx-auto w-full max-w-[760px]">
        <TicketForm onView={(ticketId) => navigate(`/tickets/${ticketId}`, { replace: true })} />
      </ITCard>
    </AppPage>
  );
}
