import { useEffect, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITCheckbox,
  ITFlex,
  ITInput,
  ITInputNumber,
  ITText,
  ITToast,
} from "@axzydev/axzy_ui_system";
import { FaCog, FaRegSave } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  type MuelleAdminPerson,
  type MuelleDepartment,
  type MuelleMe,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { ProfileAvatar } from "@shared/ui/profile-avatar";
import { MUELLE_PAGE_CLASS, errorMessage } from "./shared";

type Flag = "isHead" | "isManager" | "isPurchasing" | "isDirection" | "isAdmin";

export default function AdminPage() {
  const { t } = useTranslation(["muelle", "common"]);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [people, setPeople] = useState<MuelleAdminPerson[]>([]);
  const [departments, setDepartments] = useState<MuelleDepartment[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { costCenter: string; budget: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [personQuery, setPersonQuery] = useState("");

  const load = () => {
    setError(null);
    Promise.all([muelleApi.me(), muelleApi.adminPeople(), muelleApi.adminDepartments()])
      .then(([person, list, areas]) => {
        setMe(person);
        setPeople(list);
        setDepartments(areas);
        setDrafts(
          Object.fromEntries(
            areas.map((area) => [
              area.id,
              { costCenter: area.costCenter ?? "", budget: area.budget === null ? "" : String(area.budget) },
            ])
          )
        );
      })
      .catch((err) => setError(errorMessage(err)));
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = async (person: MuelleAdminPerson, flag: Flag, value: boolean) => {
    try {
      const updated = await muelleApi.updatePersonRoles(person.id, { [flag]: value });
      setPeople((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      setToast(t("admin.saved"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const saveDepartment = async (department: MuelleDepartment) => {
    const draft = drafts[department.id];
    if (!draft) return;
    try {
      const saved = await muelleApi.updateDepartmentBudget(department.id, {
        costCenter: draft.costCenter.trim() || null,
        budget: draft.budget.trim() === "" ? null : Number(draft.budget),
      });
      setDepartments((current) => current.map((row) => (row.id === saved.id ? saved : row)));
      setToast(t("admin.saved"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (me && !me.roles.isAdmin) {
    return (
      <AppPage
        noPadding
        className={MUELLE_PAGE_CLASS}
        title={t("admin.title")}
        icon={<FaCog size={20} />}
      >
        <ITAlert variant="error">{t("admin.onlyAdmin")}</ITAlert>
      </AppPage>
    );
  }

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("admin.title")}
      description={t("admin.description")}
      icon={<FaCog size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <PanelCard
          title={t("admin.people")}
          description={t("admin.peopleHint")}
          actions={
            <ITInput
              name="muelleAdminPersonSearch"
              value={personQuery}
              placeholder={t("admin.searchPerson")}
              onChange={(e) => setPersonQuery(e.target.value)}
              className="w-64"
            />
          }
        >
          <ITFlex direction="column" gap={2}>
            {people
              .filter((person) => {
                const q = personQuery.trim().toLowerCase();
                if (!q) return true;
                return [person.name, person.username, person.departmentName ?? ""].some((value) =>
                  value.toLowerCase().includes(q)
                );
              })
              .map((person) => (
              <ITCard key={person.id} className="!p-3">
                <ITFlex justify="between" align="center" gap={3} wrap="wrap">
                  <ITFlex align="center" gap={2} className="min-w-0">
                    <ProfileAvatar name={person.name} size="sm" />
                    <ITFlex direction="column" gap={0} className="min-w-0">
                      <ITText className="truncate text-[13px] font-semibold text-slate-800">
                        {person.name}
                      </ITText>
                      <ITText className="text-[11px] text-slate-500">
                        {person.departmentName ?? "—"} · {person.username}
                        {person.active ? "" : " · inactivo"}
                      </ITText>
                    </ITFlex>
                  </ITFlex>
                  <ITFlex gap={4} wrap="wrap" align="center">
                    <ITCheckbox
                      name={`head-${person.id}`}
                      label={t("admin.columns.head")}
                      checked={person.isHead}
                      onChange={(value) => void toggle(person, "isHead", value)}
                    />
                    <ITCheckbox
                      name={`manager-${person.id}`}
                      label={t("admin.columns.manager")}
                      checked={person.isManager}
                      onChange={(value) => void toggle(person, "isManager", value)}
                    />
                    <ITCheckbox
                      name={`purchasing-${person.id}`}
                      label={t("admin.columns.purchasing")}
                      checked={person.isPurchasing}
                      onChange={(value) => void toggle(person, "isPurchasing", value)}
                    />
                    <ITCheckbox
                      name={`direction-${person.id}`}
                      label={t("admin.columns.direction")}
                      checked={person.isDirection}
                      onChange={(value) => void toggle(person, "isDirection", value)}
                    />
                    <ITCheckbox
                      name={`admin-${person.id}`}
                      label={t("admin.columns.admin")}
                      checked={person.isAdmin}
                      onChange={(value) => void toggle(person, "isAdmin", value)}
                    />
                  </ITFlex>
                </ITFlex>
              </ITCard>
              ))}
          </ITFlex>
        </PanelCard>

        <PanelCard title={t("admin.departments")}>
          <ITFlex direction="column" gap={2}>
            {departments.map((department) => {
              const draft = drafts[department.id] ?? { costCenter: "", budget: "" };
              return (
                <ITCard key={department.id} className="!p-3">
                  <ITFlex justify="between" align="end" gap={3} wrap="wrap">
                    <ITText className="min-w-[160px] text-[13px] font-semibold text-slate-800">
                      {department.name}
                    </ITText>
                    <ITFlex gap={3} wrap="wrap" align="end">
                      <ITInput
                        name={`costCenter-${department.id}`}
                        label={t("admin.costCenter")}
                        value={draft.costCenter}
                        onChange={(e) =>
                          setDrafts((current) => ({
                            ...current,
                            [department.id]: { ...draft, costCenter: e.target.value },
                          }))
                        }
                      />
                      <ITInputNumber
                        name={`budget-${department.id}`}
                        label={t("admin.budget")}
                        decimals={2}
                        prefix="$"
                        min={0}
                        value={draft.budget === "" ? null : Number(draft.budget)}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [department.id]: { ...draft, budget: String(value ?? "") },
                          }))
                        }
                      />
                      <ITButton
                        variant="outlined"
                        color="primary"
                        size="sm"
                        icon={<FaRegSave size={10} />}
                        label={t("common:actions.save")}
                        onClick={() => void saveDepartment(department)}
                      />
                    </ITFlex>
                  </ITFlex>
                </ITCard>
              );
            })}
          </ITFlex>
        </PanelCard>
      </ITFlex>

      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
    </AppPage>
  );
}
