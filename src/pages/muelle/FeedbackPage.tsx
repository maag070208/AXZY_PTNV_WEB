import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaCommentDots } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleV3Api, type MuelleFeedback, type MuelleFeedbackKind } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDate } from "./shared";

const KINDS: MuelleFeedbackKind[] = ["complaint", "suggestion", "compliment"];

/** Buzón: cualquiera escribe; puede ser anónimo (nadie, ni Sistemas, sabe quién lo envió). */
export default function FeedbackPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [kind, setKind] = useState<MuelleFeedbackKind>("suggestion");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [mine, setMine] = useState<MuelleFeedback[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    muelleV3Api
      .myFeedback()
      .then(setMine)
      .catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    void load();
  }, []);

  const send = async () => {
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      const created = await muelleV3Api.sendFeedback({ kind, message: message.trim(), anonymous });
      setSent(t("v3.feedback.sent", { folio: created.folio }));
      setMessage("");
      setAnonymous(false);
      if (!created.anonymous) await load();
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
          <ITInput name="feedbackMessage" label={t("v3.feedback.message")} value={message} onChange={(e) => setMessage(e.target.value)} />
          <label className="mt-3 flex items-start gap-2 text-[13px] text-slate-700">
            <input type="checkbox" className="mt-1" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            <span>
              {t("v3.feedback.anonymous")}
              <span className="block text-[11px] text-slate-500">{t("v3.feedback.anonymousNote")}</span>
            </span>
          </label>
          <ITFlex justify="end" className="mt-3">
            <ITButton variant="filled" color="primary" label={t("v3.feedback.send")} disabled={busy || !message.trim()} onClick={() => void send()} />
          </ITFlex>
        </PanelCard>

        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">{t("v3.feedback.mine")}</ITText>
          {mine.length === 0 && <ITText className="text-[13px] text-slate-500">{t("v3.feedback.noneMine")}</ITText>}
          <ul className="divide-y divide-slate-100">
            {mine.map((item) => (
              <li key={item.id} className="py-2 text-[13px]">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-slate-800">{item.folio} · {t(`v3.feedback.kinds.${item.kind}`)}</span>
                  <span className="text-slate-500">{t(`v3.feedback.statuses.${item.status}`)} · {formatDate(item.createdAt, i18n.language)}</span>
                </div>
                <div className="text-slate-700">{item.message}</div>
                {item.reply && <div className="mt-1 rounded bg-slate-50 p-2 text-slate-700"><strong>{t("v3.feedback.reply")}:</strong> {item.reply}</div>}
              </li>
            ))}
          </ul>
        </PanelCard>
      </ITFlex>
    </AppPage>
  );
}
