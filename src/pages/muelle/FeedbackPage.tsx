import { useCallback, useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaCommentDots } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleV3Api, type MuelleFeedback, type MuelleFeedbackKind } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDate } from "./shared";

const KINDS: MuelleFeedbackKind[] = ["complaint", "suggestion", "compliment"];

const FILTERS = ["all", "new", "in_review", "resolved"] as const;

/** Buzón: todo el personal escribe y lee; lo enviado a RH solo lo lee RH; en los anónimos nadie, ni Sistemas, sabe quién lo envió. */
export default function FeedbackPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [kind, setKind] = useState<MuelleFeedbackKind>("suggestion");
  const [message, setMessage] = useState("");
  const [hrOnly, setHrOnly] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  // null = aún no carga o falló: así nunca se dice «No hay mensajes» por un error.
  const [rows, setRows] = useState<MuelleFeedback[] | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await muelleV3Api.feedbackInbox(filter));
    } catch (err) {
      setRows(null);
      setError(errorMessage(err));
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSupport = async (item: MuelleFeedback) => {
    setError(null);
    try {
      const updated = await muelleV3Api.supportFeedback(item.id, !item.supportedByMe);
      setRows((current) => current?.map((row) => (row.id === updated.id ? updated : row)) ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      const created = await muelleV3Api.sendFeedback({ kind, message: message.trim(), anonymous }, hrOnly);
      setSent(t(hrOnly ? "v3.feedback.sentHr" : "v3.feedback.sent", { folio: created.folio }));
      setMessage("");
      setAnonymous(false);
      setHrOnly(false);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.feedback.title")}
      description={t("v3.feedback.description")}
      icon={<FaCommentDots size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        {sent && <ITAlert variant="success" dismissible onDismiss={() => setSent(null)}>{sent}</ITAlert>}

        <PanelCard>
          <ITFlex gap={2} wrap="wrap" className="mb-3">
            {KINDS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setKind(item)}
                className={`rounded-full border px-3 py-1 text-[13px] ${kind === item ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 text-slate-700"}`}
              >
                {t(`v3.feedback.kinds.${item}`)}
              </button>
            ))}
          </ITFlex>
          <fieldset className="mb-3">
            <legend className="mb-2 text-[14px] font-semibold text-slate-800">{t("v3.feedback.audience")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[false, true].map((value) => (
                <label
                  key={String(value)}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-[14px] ${hrOnly === value ? "border-slate-800 bg-slate-50 font-semibold text-slate-900" : "border-slate-300 text-slate-700"}`}
                >
                  <input type="radio" name="feedbackAudience" checked={hrOnly === value} onChange={() => setHrOnly(value)} />
                  {t(value ? "v3.feedback.audienceHr" : "v3.feedback.audienceStaff")}
                </label>
              ))}
            </div>
          </fieldset>
          <ITAlert variant={hrOnly ? "info" : "warning"} className="mb-3">
            {t(hrOnly ? "v3.feedback.hrNote" : "v3.feedback.publicNote")}
          </ITAlert>
          <ITTextarea name="feedbackMessage" label={t("v3.feedback.message")} value={message} onChange={(value: string) => setMessage(value)} />
          <label className="mt-3 flex items-start gap-2 text-[13px] text-slate-700">
            <input type="checkbox" className="mt-1" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            <span>
              {t("v3.feedback.anonymous")}
              <span className="block text-[11px] text-slate-500">{t(hrOnly ? "v3.feedback.anonymousHrNote" : "v3.feedback.anonymousNote")}</span>
            </span>
          </label>
          <ITFlex justify="end" className="mt-3">
            <ITButton variant="filled" color="primary" label={t(hrOnly ? "v3.feedback.sendHr" : "v3.feedback.send")} disabled={busy || !message.trim()} onClick={() => void send()} />
          </ITFlex>
        </PanelCard>

        <PanelCard>
          <ITFlex gap={2} wrap="wrap" className="mb-3">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
                className={`min-h-11 rounded-full border px-4 text-[14px] ${filter === item ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 text-slate-700"}`}
              >
                {t(`v3.feedback.statuses.${item}`)}
              </button>
            ))}
          </ITFlex>
          {rows?.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.inbox.empty")}</ITText>}
          <ul className="divide-y divide-slate-100">
            {(rows ?? []).map((item) => (
              <li key={item.id} className="py-3 text-[14px]">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    {t(`v3.feedback.kinds.${item.kind}`)} · {item.anonymous ? t("v3.inbox.anonymous") : (item.senderName ?? "—")} · {item.departmentName ?? t("v3.inbox.general")}
                  </span>
                  <span className="text-slate-500">{!item.isPublic && `${t(item.hrOnly ? "v3.inbox.hrOnly" : "v3.inbox.private")} · `}{t(`v3.feedback.statuses.${item.status}`)} · {formatDate(item.createdAt, i18n.language)}</span>
                </div>
                <div className="mt-1 whitespace-pre-wrap break-words text-[16px] text-slate-700">{item.message}</div>
                {item.reply && <div className="mt-2 rounded bg-slate-50 p-2 text-slate-700"><strong>{t("v3.feedback.reply")}{item.reviewedByName ? ` (${item.reviewedByName})` : ""}:</strong> {item.reply}</div>}
                {item.isPublic && (
                  <button
                    type="button"
                    aria-pressed={item.supportedByMe}
                    onClick={() => void toggleSupport(item)}
                    className={`mt-2 min-h-11 cursor-pointer rounded-full border px-4 text-[13px] font-semibold ${item.supportedByMe ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 text-slate-700"}`}
                  >
                    {t("v3.feedback.support", { count: item.supports })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </PanelCard>
      </ITFlex>
    </AppPage>
  );
}
