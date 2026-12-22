import { useCallback, useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaHandsHelping } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleApi, supportApi, type MuelleMe, type SupportRecord, type SupportTeam } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { MUELLE_PAGE_CLASS, errorMessage } from "./shared";
import { HrPanel } from "./support/HrPanel";
import { RecordView } from "./support/RecordView";
import { TeamView } from "./support/TeamView";

type View = "mine" | "team" | "hr";

/**
 * Apoyo al personal: cada quien ve lo suyo, el jefe a su equipo y RH a todos.
 * Los permisos los aplica la API; aquí solo se decide qué pestañas mostrar.
 */
export default function SupportPage() {
  const { t } = useTranslation(["muelle", "common"]);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [mine, setMine] = useState<SupportRecord | null>(null);
  const [team, setTeam] = useState<SupportTeam | null>(null);
  const [view, setView] = useState<View>("mine");
  const [personId, setPersonId] = useState<string | null>(null);
  const [person, setPerson] = useState<SupportRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isHr = me?.roles.isHr === true;
  const hasTeam = isHr || Boolean(me?.person.departmentId && (me.roles.isHead || me.roles.isManager));

  const fail = (err: unknown) => setError(errorMessage(err));

  useEffect(() => {
    muelleApi.me().then(setMe).catch(fail);
  }, []);

  const load = useCallback(() => {
    supportApi.mine().then(setMine).catch(fail);
    if (hasTeam) supportApi.team().then(setTeam).catch(fail);
  }, [hasTeam]);

  useEffect(load, [load]);

  const loadPerson = useCallback(() => {
    if (!personId) return undefined;
    let active = true;
    supportApi
      .person(personId)
      .then((record) => active && setPerson(record))
      .catch((err) => active && fail(err));
    return () => {
      active = false;
    };
  }, [personId]);

  useEffect(() => {
    setPerson(null);
    return loadPerson();
  }, [loadPerson]);

  const tabs: { id: View; label: string; show: boolean }[] = [
    { id: "mine", label: t("support.tabs.mine"), show: true },
    { id: "team", label: isHr ? t("support.tabs.everyone") : t("support.tabs.team"), show: hasTeam },
    { id: "hr", label: t("support.tabs.hr"), show: isHr },
  ];
  const visible = tabs.filter((tab) => tab.show);
  const loadingText = <ITText className="text-[16px] text-slate-500">{t("common:actions.loading")}</ITText>;

  const openTab = (id: View) => {
    setPersonId(null);
    setView(id);
  };

  return (
    <AppPage noPadding className={MUELLE_PAGE_CLASS} title={t("support.title")} description={t("support.description")} icon={<FaHandsHelping size={20} />}>
      <ITFlex direction="column" gap={4}>
        {error && <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>{error}</ITAlert>}

        {visible.length > 1 && (
          <ITFlex gap={2} wrap="wrap">
            {visible.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={view === tab.id}
                onClick={() => openTab(tab.id)}
                className={`min-h-11 cursor-pointer rounded-full border px-4 text-[14px] font-semibold ${view === tab.id ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 text-slate-700"}`}
              >
                {tab.label}
                {tab.id === "team" && team && team.review.length > 0 && ` (${team.review.length})`}
              </button>
            ))}
          </ITFlex>
        )}

        {view === "mine" && (mine ? <RecordView record={mine} isMine onChanged={load} /> : !error && loadingText)}

        {view === "team" &&
          (personId ? (
            <>
              <ITFlex>
                <ITButton variant="outlined" color="secondary" label={t("support.backToPeople")} onClick={() => setPersonId(null)} />
              </ITFlex>
              {person ? (
                <RecordView
                  record={person}
                  isMine={person.person.id === me?.person.id}
                  onChanged={() => {
                    loadPerson();
                    load();
                  }}
                />
              ) : (
                !error && loadingText
              )}
            </>
          ) : team ? (
            <TeamView team={team} onOpen={setPersonId} onChanged={load} />
          ) : (
            !error && loadingText
          ))}

        {view === "hr" && (mine && team ? <HrPanel people={team.people} settings={mine.settings} onChanged={load} /> : !error && loadingText)}
      </ITFlex>
    </AppPage>
  );
}
