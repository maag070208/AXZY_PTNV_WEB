import { useCallback, useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITSearchSelect, ITText } from "@axzydev/axzy_ui_system";
import { FaFileCsv } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import {
  muelleV3Api,
  saveBlob,
  supportApi,
  type MuelleArea,
  type SupportGoal,
  type SupportSettings,
  type SupportTeamRow,
} from "@entities/muelle";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { FIELD_INPUT, FIELD_LABEL, errorMessage, formatDate, localDay } from "../shared";

interface Props {
  people: SupportTeamRow[];
  settings: SupportSettings;
  onChanged: () => void;
}

/** Celda de CSV: Excel ejecuta lo que empieza con = + - @, así que ese texto se neutraliza. */
const csvCell = (value: string | number): string => {
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

/** Último día del trimestre en curso: periodo sugerido de un objetivo nuevo. */
const quarterEnd = (now: Date): string => localDay(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + 3, 0));

/** Recursos Humanos: asignar acciones, crear objetivos, definir la meta y descargar el avance por área. */
export function HrPanel({ people, settings, onChanged }: Props) {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [goals, setGoals] = useState<SupportGoal[]>([]);
  const [areas, setAreas] = useState<MuelleArea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<SupportGoal | null>(null);

  const [action, setAction] = useState({ userId: "", goalId: "", description: "", points: "", dueOn: "" });
  const [goal, setGoal] = useState({ title: "", target: "area", userId: "", departmentId: "", startsOn: localDay(new Date()), endsOn: quarterEnd(new Date()) });
  const [quarterGoal, setQuarterGoal] = useState(settings.quarterGoal === null ? "" : String(settings.quarterGoal));
  const [rewards, setRewards] = useState(settings.rewards ?? "");

  const loadGoals = useCallback(() => supportApi.goals().then(setGoals), []);

  useEffect(() => {
    Promise.all([loadGoals(), muelleV3Api.areas().then(setAreas)]).catch((err) => setError(errorMessage(err)));
  }, [loadGoals]);

  const personOptions = useMemo(
    () => people.map((row) => ({ value: row.id, label: row.departmentName ? `${row.name}, ${row.departmentName}` : row.name })),
    [people],
  );
  const person = people.find((row) => row.id === action.userId);
  // Solo los objetivos de esa persona o de su área que siguen vigentes.
  const areaName = person?.departmentName;
  const goalOptions = goals.filter(
    (row) => person && row.endsOn >= localDay(new Date()) && (row.userId ? row.userId === person.id : row.targetName === areaName),
  );

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      setNotice(done);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const assign = async () => {
    const saved = await run(
      () =>
        supportApi.createAction({
          userId: action.userId,
          goalId: action.goalId || null,
          description: action.description.trim(),
          points: Number(action.points),
          dueOn: action.dueOn || null,
        }),
      t("support.assigned"),
    );
    if (!saved) return;
    setAction((prev) => ({ ...prev, description: "", points: "", dueOn: "" }));
    void loadGoals().catch(() => undefined);
    onChanged();
  };

  const createGoal = async () => {
    const saved = await run(
      () =>
        supportApi.createGoal({
          title: goal.title.trim(),
          startsOn: goal.startsOn,
          endsOn: goal.endsOn,
          userId: goal.target === "person" ? goal.userId : null,
          departmentId: goal.target === "area" ? goal.departmentId : null,
        }),
      t("support.goalCreated"),
    );
    if (!saved) return;
    setGoal((prev) => ({ ...prev, title: "" }));
    void loadGoals().catch(() => undefined);
    onChanged();
  };

  const removeGoal = async () => {
    if (!deleting) return;
    const id = deleting.id;
    setDeleting(null);
    if (await run(() => supportApi.removeGoal(id), t("support.goalRemoved"))) {
      void loadGoals().catch(() => undefined);
      onChanged();
    }
  };

  const saveSettings = async () => {
    const saved = await run(
      () => supportApi.saveSettings({ quarterGoal: quarterGoal ? Number(quarterGoal) : null, rewards: rewards.trim() || null }),
      t("support.settingsSaved"),
    );
    if (saved) onChanged();
  };

  const download = () =>
    run(async () => {
      const rows = await supportApi.report();
      const columns = ["area", "people", "assigned", "approved", "inReview", "returned", "pending", "overdue", "progress", "quarterPoints", "totalPoints"] as const;
      const lines = rows.map((row) => [
        row.departmentName ?? t("support.report.noArea"),
        row.people,
        row.assigned,
        row.approved,
        row.inReview,
        row.returned,
        row.pending,
        row.overdue,
        row.assigned ? `${Math.round((row.approved / row.assigned) * 100)}%` : "",
        row.quarterPoints,
        row.totalPoints,
      ]);
      const csv = [columns.map((key) => t(`support.report.${key}`)), ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n");
      saveBlob(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }), `${t("support.report.fileName")}-${localDay(new Date())}.csv`);
    }, t("support.report.ready"));

  const points = Number(action.points);
  const canAssign = Boolean(action.userId && action.description.trim()) && Number.isInteger(points) && points > 0;
  const canCreateGoal =
    Boolean(goal.title.trim() && goal.startsOn && goal.endsOn) &&
    goal.endsOn >= goal.startsOn &&
    Boolean(goal.target === "person" ? goal.userId : goal.departmentId);
  const goalNumber = Number(quarterGoal);
  const goalValid = quarterGoal === "" || (Number.isInteger(goalNumber) && goalNumber > 0);
  const day = (value: string) => formatDate(`${value}T12:00:00`, i18n.language);

  return (
    <ITFlex direction="column" gap={4}>
      {error && <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>{error}</ITAlert>}
      {notice && <ITAlert variant="success" dismissible onDismiss={() => setNotice(null)}>{notice}</ITAlert>}
      {settings.quarterGoal === null && <ITAlert variant="info">{t("support.goalMissing")}</ITAlert>}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PanelCard title={t("support.assignTitle")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <ITSearchSelect
                name="supportPerson"
                label={t("support.employee")}
                options={personOptions}
                value={action.userId}
                onChange={(value) => setAction((prev) => ({ ...prev, userId: String(value ?? ""), goalId: "" }))}
              />
            </div>
            <label className={`${FIELD_LABEL} sm:col-span-2`}>
              {t("support.action")}
              <textarea
                className={FIELD_INPUT}
                rows={2}
                maxLength={500}
                placeholder={t("support.actionExample")}
                value={action.description}
                onChange={(e) => setAction((prev) => ({ ...prev, description: e.target.value }))}
              />
            </label>
            <label className={FIELD_LABEL}>
              {t("support.points")}
              <input type="number" min={1} max={1000} step={1} className={FIELD_INPUT} value={action.points} onChange={(e) => setAction((prev) => ({ ...prev, points: e.target.value }))} />
            </label>
            <label className={FIELD_LABEL}>
              {t("support.dueLabel")}
              <input type="date" min={localDay(new Date())} className={FIELD_INPUT} value={action.dueOn} onChange={(e) => setAction((prev) => ({ ...prev, dueOn: e.target.value }))} />
            </label>
            <label className={`${FIELD_LABEL} sm:col-span-2`}>
              {t("support.goalLabel")}
              <select className={FIELD_INPUT} value={action.goalId} disabled={!person} onChange={(e) => setAction((prev) => ({ ...prev, goalId: e.target.value }))}>
                <option value="">{t("support.withoutGoal")}</option>
                {goalOptions.map((row) => (
                  <option key={row.id} value={row.id}>{row.title}</option>
                ))}
              </select>
            </label>
          </div>
          <ITButton className="mt-4" variant="filled" color="primary" label={t("support.assign")} disabled={busy || !canAssign} onClick={() => void assign()} />
        </PanelCard>

        <PanelCard title={t("support.newGoal")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <ITInput name="goalTitle" label={t("support.goalTitle")} value={goal.title} onChange={(e) => setGoal((prev) => ({ ...prev, title: e.target.value }))} />
            </div>
            <label className={FIELD_LABEL}>
              {t("support.goalFor")}
              <select className={FIELD_INPUT} value={goal.target} onChange={(e) => setGoal((prev) => ({ ...prev, target: e.target.value }))}>
                <option value="area">{t("support.anArea")}</option>
                <option value="person">{t("support.aPerson")}</option>
              </select>
            </label>
            {goal.target === "area" ? (
              <label className={FIELD_LABEL}>
                {t("support.area")}
                <select className={FIELD_INPUT} value={goal.departmentId} onChange={(e) => setGoal((prev) => ({ ...prev, departmentId: e.target.value }))}>
                  <option value="">{t("support.choose")}</option>
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>{area.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <ITSearchSelect
                name="goalPerson"
                label={t("support.employee")}
                options={personOptions}
                value={goal.userId}
                onChange={(value) => setGoal((prev) => ({ ...prev, userId: String(value ?? "") }))}
              />
            )}
            <label className={FIELD_LABEL}>
              {t("support.from")}
              <input type="date" className={FIELD_INPUT} value={goal.startsOn} onChange={(e) => setGoal((prev) => ({ ...prev, startsOn: e.target.value }))} />
            </label>
            <label className={FIELD_LABEL}>
              {t("support.to")}
              <input type="date" min={goal.startsOn} className={FIELD_INPUT} value={goal.endsOn} onChange={(e) => setGoal((prev) => ({ ...prev, endsOn: e.target.value }))} />
            </label>
          </div>
          <ITButton className="mt-4" variant="filled" color="primary" label={t("support.createGoal")} disabled={busy || !canCreateGoal} onClick={() => void createGoal()} />
        </PanelCard>

        <PanelCard title={t("support.settingsTitle")} description={t("support.settingsHint")}>
          <ITFlex direction="column" gap={3}>
            <label className={FIELD_LABEL}>
              {t("support.quarterGoalLabel")}
              <input type="number" min={1} step={1} className={FIELD_INPUT} value={quarterGoal} onChange={(e) => setQuarterGoal(e.target.value)} />
            </label>
            <label className={FIELD_LABEL}>
              {t("support.rewardsLabel")}
              <textarea className={FIELD_INPUT} rows={3} maxLength={1000} value={rewards} onChange={(e) => setRewards(e.target.value)} />
            </label>
          </ITFlex>
          <ITButton className="mt-4" variant="filled" color="primary" label={t("common:actions.save")} disabled={busy || !goalValid} onClick={() => void saveSettings()} />
        </PanelCard>

        <PanelCard title={t("support.report.title")} description={t("support.report.hint")}>
          <ITButton variant="outlined" color="primary" icon={<FaFileCsv size={13} />} label={t("support.report.download")} disabled={busy} onClick={() => void download()} />
        </PanelCard>
      </div>

      <PanelCard title={t("support.goals")}>
        {goals.length === 0 && <ITText className="text-[14px] text-slate-500">{t("support.noGoals")}</ITText>}
        <ul className="divide-y divide-slate-100">
          {goals.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <div className="break-words font-semibold text-slate-800">{row.title}</div>
                <div className="text-[14px] text-slate-600">
                  {row.targetName} · {t("support.period", { from: day(row.startsOn), to: day(row.endsOn) })}
                  {row.total > 0 && ` · ${t("support.goalProgress", { approved: row.approved, total: row.total })}`}
                </div>
              </div>
              <ITButton variant="text" color="danger" size="sm" label={t("common:actions.delete")} disabled={busy} onClick={() => setDeleting(row)} />
            </li>
          ))}
        </ul>
      </PanelCard>

      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void removeGoal()}
        title={t("support.removeGoal")}
        message={t("support.removeGoalConfirm", { title: deleting?.title ?? "" })}
        confirmLabel={t("common:actions.delete")}
        cancelLabel={t("common:actions.cancel")}
        variant="danger"
      />
    </ITFlex>
  );
}
