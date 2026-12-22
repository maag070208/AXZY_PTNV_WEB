import { useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { supportApi, type SupportAction, type SupportTeam } from "@entities/muelle";
import { normalizeText } from "@shared/lib/normalizeText";
import { PanelCard } from "@shared/ui/panel-card";
import { FIELD_INPUT, FIELD_LABEL, errorMessage } from "../shared";
import { ActionItem } from "./ActionItem";

/** Equipo del jefe (o todo el personal para RH): lo que falta validar y cómo va cada quien. */
export function TeamView({ team, onOpen, onChanged }: { team: SupportTeam; onOpen: (userId: string) => void; onChanged: () => void }) {
  const { t } = useTranslation("muelle");
  const [query, setQuery] = useState("");
  const q = normalizeText(query);
  // Orden alfabético, no por puntaje: no es una tabla de posiciones.
  const people = team.people.filter((row) => !q || normalizeText(`${row.name} ${row.departmentName ?? ""} ${row.jobTitle ?? ""}`).includes(q));

  return (
    <ITFlex direction="column" gap={4}>
      <PanelCard title={t("support.toReview", { count: team.review.length })}>
        {team.review.length === 0 && <ITText className="text-[14px] text-slate-500">{t("support.nothingToReview")}</ITText>}
        <ul className="divide-y divide-slate-100">
          {team.review.map((action) => (
            <ActionItem key={action.id} action={action} showPerson>
              {action.canReview && <ReviewAction action={action} onDone={onChanged} />}
            </ActionItem>
          ))}
        </ul>
      </PanelCard>

      <PanelCard title={t("support.people", { count: team.people.length })}>
        <ITInput name="supportSearch" label={t("support.searchPerson")} value={query} onChange={(e) => setQuery(e.target.value)} />
        {people.length === 0 && <ITText className="mt-3 text-[14px] text-slate-500">{t("support.noPeople")}</ITText>}
        <ul className="mt-2 divide-y divide-slate-100">
          {people.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => onOpen(row.id)}
                className="flex min-h-[56px] w-full cursor-pointer flex-wrap items-center justify-between gap-2 py-2 text-left hover:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block break-words font-semibold text-slate-800">{row.name}</span>
                  <span className="block text-[14px] text-slate-600">{[row.jobTitle, row.departmentName].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="text-[14px] text-slate-600">
                  {t("support.personProgress", { points: row.quarterPoints, approved: row.approved, open: row.pending + row.inReview })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PanelCard>
    </ITFlex>
  );
}

function ReviewAction({ action, onDone }: { action: SupportAction; onDone: () => void }) {
  const { t } = useTranslation(["muelle", "common"]);
  const [returning, setReturning] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decide = async (approve: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await supportApi.review(action.id, { approve, comment: comment.trim() || null });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {error && <ITAlert variant="error">{error}</ITAlert>}
      {returning ? (
        <>
          <label className={FIELD_LABEL}>
            {t("support.returnComment")}
            <textarea className={FIELD_INPUT} rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          <ITFlex gap={2} wrap="wrap">
            <ITButton variant="filled" color="primary" label={t("support.return")} disabled={busy || !comment.trim()} onClick={() => void decide(false)} />
            <ITButton
              variant="outlined"
              color="secondary"
              label={t("common:actions.cancel")}
              disabled={busy}
              onClick={() => {
                setReturning(false);
                setComment("");
              }}
            />
          </ITFlex>
        </>
      ) : (
        <ITFlex gap={2} wrap="wrap">
          <ITButton variant="filled" color="primary" label={t("support.approve", { count: action.points })} disabled={busy} onClick={() => void decide(true)} />
          <ITButton variant="outlined" color="primary" label={t("support.return")} disabled={busy} onClick={() => setReturning(true)} />
        </ITFlex>
      )}
    </div>
  );
}
