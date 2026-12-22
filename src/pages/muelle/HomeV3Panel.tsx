import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { canViewSuppliers, muelleV3Api, type MuelleHomeExtras } from "@entities/muelle";
import { PanelCard } from "@shared/ui/panel-card";
import { errorMessage, formatDateTime } from "./shared";

interface Props {
  roles: { isPurchasing: boolean; isDirection: boolean; isHead: boolean; isManager: boolean; isAdmin: boolean; isFeedbackReviewer: boolean; isHr: boolean };
}

/** Portal v3: accesos a los módulos nuevos, próximos eventos, cumpleaños, encuestas y compras por recibir. */
export function HomeV3Panel({ roles }: Props) {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [extras, setExtras] = useState<MuelleHomeExtras | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    muelleV3Api
      .home()
      .then((data) => {
        setExtras(data);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const links = [
    { label: t("v3.calendar.title"), path: "/muelle/calendar", show: true },
    { label: t("v3.surveys.title"), path: "/muelle/surveys", show: true, badge: extras?.surveysPending.length ?? 0 },
    { label: t("v3.feedback.title"), path: "/muelle/feedback", show: true },
    { label: t("v3.inbox.title"), path: "/muelle/feedback/inbox", show: roles.isDirection || roles.isFeedbackReviewer || roles.isHr },
    { label: t("v3.directory.title"), path: "/muelle/directory", show: true },
    { label: t("support.title"), path: "/muelle/support", show: true },
    { label: t("v3.suppliers.title"), path: "/muelle/suppliers", show: canViewSuppliers(roles) },
  ].filter((link) => link.show);

  return (
    <ITFlex direction="column" gap={4} className="mb-4">
      {error && <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>{error}</ITAlert>}

      <ITFlex gap={2} wrap="wrap">
        {links.map((link) => (
          <ITButton
            key={link.path}
            variant="outlined"
            color="primary"
            label={link.badge ? `${link.label} (${link.badge})` : link.label}
            onClick={() => navigate(link.path)}
          />
        ))}
      </ITFlex>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">{t("v3.home.upcoming")}</ITText>
          {extras?.upcomingEvents.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.home.noUpcoming")}</ITText>}
          <ul className="space-y-1 text-[14px]">
            {extras?.upcomingEvents.map((event) => (
              <li key={event.id}>
                <strong>{event.title}</strong>
                <span className="text-slate-500"> · {event.allDay ? t("v3.calendar.allDay") : formatDateTime(event.startsAt, i18n.language)}</span>
              </li>
            ))}
          </ul>
        </PanelCard>

        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">{t("v3.home.birthdays")}</ITText>
          {extras?.birthdays.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.home.noBirthdays")}</ITText>}
          <ul className="space-y-1 text-[14px]">
            {extras?.birthdays.map((person) => (
              <li key={person.id}>
                <strong>{person.day}</strong> · {person.name}
                {person.departmentName && <span className="text-slate-500"> · {person.departmentName}</span>}
              </li>
            ))}
          </ul>
        </PanelCard>

        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">{t("v3.home.surveys")}</ITText>
          {extras?.surveysPending.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.home.noSurveys")}</ITText>}
          <ul className="space-y-1 text-[14px]">
            {extras?.surveysPending.map((survey) => (
              <li key={survey.id}>
                <button type="button" className="text-left font-semibold text-slate-800 underline" onClick={() => navigate(`/muelle/surveys/${survey.id}`)}>
                  {survey.title}
                </button>
              </li>
            ))}
          </ul>
        </PanelCard>

        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">
            {t("v3.home.toReceive", { count: extras?.toReceive.count ?? 0 })}
          </ITText>
          <ul className="space-y-1 text-[14px]">
            {extras?.toReceive.items.map((item) => (
              <li key={item.id}>
                <button type="button" className="text-left font-semibold text-slate-800 underline" onClick={() => navigate(`/muelle/purchase-orders/${item.id}`)}>
                  {item.folio}
                </button>
                <span className="text-slate-500"> · {item.supplier ?? "—"}</span>
              </li>
            ))}
          </ul>
        </PanelCard>
      </div>
    </ITFlex>
  );
}
