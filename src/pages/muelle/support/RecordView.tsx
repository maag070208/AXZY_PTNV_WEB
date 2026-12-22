import { useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { supportApi, toFilePayload, type SupportAction, type SupportRecord } from "@entities/muelle";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { FIELD_INPUT, FIELD_LABEL, errorMessage, formatDate } from "../shared";
import { ActionItem } from "./ActionItem";

const MAX_EVIDENCE_MB = 10;

/** Ficha de una persona: sus puntos, objetivos, acciones e historial. Sirve para «Lo mío» y para jefes y RH. */
export function RecordView({ record, isMine, onChanged }: { record: SupportRecord; isMine: boolean; onChanged: () => void }) {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [deleting, setDeleting] = useState<SupportAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const goal = record.settings.quarterGoal;
  const percent = goal ? Math.min(100, Math.round((record.quarterPoints / goal) * 100)) : 0;
  const day = (value: string) => formatDate(`${value}T12:00:00`, i18n.language);

  const remove = async () => {
    if (!deleting) return;
    try {
      await supportApi.removeAction(deleting.id);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <ITFlex direction="column" gap={4}>
      {error && <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>{error}</ITAlert>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <ITFlex direction="column" gap={4}>
          <PanelCard title={isMine ? t("support.myPoints") : record.person.name} description={isMine ? undefined : [record.person.jobTitle, record.person.departmentName].filter(Boolean).join(" · ")}>
            <strong className="block text-[40px] font-bold leading-none text-[#1f5a73]">{record.quarterPoints}</strong>
            <ITText className="mt-1 block text-[14px] text-slate-600">{t("support.thisQuarter")}</ITText>
            {goal !== null && (
              <>
                <div
                  role="progressbar"
                  aria-label={t("support.quarterGoal", { count: goal })}
                  aria-valuemin={0}
                  aria-valuemax={goal}
                  aria-valuenow={Math.min(goal, Math.max(0, record.quarterPoints))}
                  className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"
                >
                  <div className="h-full rounded-full bg-[#1f5a73]" style={{ width: `${Math.max(0, percent)}%` }} />
                </div>
                <ITText className="mt-1 block text-[14px] text-slate-600">{t("support.quarterGoal", { count: goal })}</ITText>
              </>
            )}
            <ITText className="mt-3 block text-[14px] text-slate-600">{t("support.totalPoints", { count: record.totalPoints })}</ITText>
            {record.settings.rewards && (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-[14px] text-slate-700">
                <strong className="block">{t("support.rewards")}</strong>
                {record.settings.rewards}
              </p>
            )}
            <ITText className="mt-3 block text-[14px] text-slate-500">{t("support.payrollNote")}</ITText>
          </PanelCard>

          <PanelCard title={isMine ? t("support.myGoals") : t("support.goals")}>
            {record.goals.length === 0 && <ITText className="text-[14px] text-slate-500">{t("support.noGoals")}</ITText>}
            <ul className="divide-y divide-slate-100">
              {record.goals.map((row) => (
                <li key={row.id} className="py-2">
                  <div className="break-words font-semibold text-slate-800">{row.title}</div>
                  <div className="text-[14px] text-slate-600">
                    {row.total > 0 ? t("support.goalProgress", { approved: row.approved, total: row.total }) : t("support.goalEmpty")}
                    {" · "}
                    {t("support.period", { from: day(row.startsOn), to: day(row.endsOn) })}
                  </div>
                </li>
              ))}
            </ul>
          </PanelCard>
        </ITFlex>

        <PanelCard title={isMine ? t("support.myActions") : t("support.actions")}>
          {record.actions.length === 0 && <ITText className="text-[14px] text-slate-500">{t("support.noActions")}</ITText>}
          <ul className="divide-y divide-slate-100">
            {record.actions.map((action) => (
              <ActionItem key={action.id} action={action}>
                {action.canSubmit && <SubmitAction action={action} onDone={onChanged} />}
                {action.canDelete && (
                  <ITButton variant="text" color="danger" size="sm" label={t("support.removeAction")} onClick={() => setDeleting(action)} />
                )}
              </ActionItem>
            ))}
          </ul>
        </PanelCard>
      </div>

      {record.canAdjust && <AdjustPoints userId={record.person.id} onDone={onChanged} />}

      <PanelCard title={t("support.history")}>
        {record.points.length === 0 && <ITText className="text-[14px] text-slate-500">{t("support.noHistory")}</ITText>}
        <ul className="divide-y divide-slate-100">
          {record.points.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 py-2 text-[14px]">
              <span className="min-w-0">
                <span className="block break-words text-[16px] text-slate-800">{row.reason}</span>
                <span className="text-slate-600">
                  {t(row.isAdjustment ? "support.adjustedBy" : "support.approvedBy", {
                    name: row.approvedByName,
                    date: formatDate(row.createdAt, i18n.language),
                  })}
                </span>
              </span>
              <strong className={`shrink-0 text-[16px] ${row.points > 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {row.points > 0 ? `+${row.points}` : row.points}
              </strong>
            </li>
          ))}
        </ul>
      </PanelCard>

      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        title={t("support.removeAction")}
        message={t("support.removeActionConfirm", { title: deleting?.description ?? "" })}
        confirmLabel={t("common:actions.delete")}
        cancelLabel={t("common:actions.cancel")}
        variant="danger"
      />
    </ITFlex>
  );
}

/** «Ya la cumplí»: abre una nota y evidencia, las dos opcionales. */
function SubmitAction({ action, onDone }: { action: SupportAction; onDone: () => void }) {
  const { t } = useTranslation(["muelle", "common"]);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = (picked: File | undefined) => {
    const tooBig = picked && picked.size > MAX_EVIDENCE_MB * 1024 * 1024;
    setError(tooBig ? t("support.evidenceTooBig", { max: MAX_EVIDENCE_MB }) : null);
    setFile(picked && !tooBig ? picked : null);
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await supportApi.submit(action.id, { note: note.trim() || null, file: file ? await toFilePayload(file) : null });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!open) return <ITButton variant="filled" color="primary" size="sm" label={t("support.done")} onClick={() => setOpen(true)} />;
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl bg-slate-50 p-3">
      <label className={FIELD_LABEL}>
        {t("support.note")}
        <textarea className={FIELD_INPUT} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className={FIELD_LABEL}>
        {t("support.evidence", { max: MAX_EVIDENCE_MB })}
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className={FIELD_INPUT} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <ITAlert variant="error">{error}</ITAlert>}
      <ITFlex gap={2} wrap="wrap">
        <ITButton variant="filled" color="primary" label={t("support.sendReview")} disabled={busy} onClick={() => void send()} />
        <ITButton variant="outlined" color="secondary" label={t("common:actions.cancel")} disabled={busy} onClick={() => setOpen(false)} />
      </ITFlex>
    </div>
  );
}

/** Corrección de RH: suma o resta con un motivo que la persona también ve. */
function AdjustPoints({ userId, onDone }: { userId: string; onDone: () => void }) {
  const { t } = useTranslation("muelle");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = Number(points);
  const valid = Number.isInteger(value) && value !== 0 && reason.trim().length >= 3;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await supportApi.adjust(userId, { points: value, reason: reason.trim() });
      setPoints("");
      setReason("");
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelCard title={t("support.adjust")} description={t("support.adjustHint")}>
      {error && <ITAlert variant="error" className="mb-3">{error}</ITAlert>}
      <div className="grid gap-3 md:grid-cols-[160px_1fr_auto] md:items-end">
        <label className={FIELD_LABEL}>
          {t("support.points")}
          <input type="number" step={1} className={FIELD_INPUT} value={points} onChange={(e) => setPoints(e.target.value)} />
        </label>
        <ITInput name="adjustReason" label={t("support.reason")} value={reason} onChange={(e) => setReason(e.target.value)} />
        <ITButton variant="filled" color="primary" label={t("support.adjustSave")} disabled={busy || !valid} onClick={() => void save()} />
      </div>
    </PanelCard>
  );
}
