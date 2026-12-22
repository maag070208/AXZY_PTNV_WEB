import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaInbox } from "react-icons/fa";
import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, muelleV3Api, type MuelleFeedback } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDate } from "./shared";

const FILTERS = ["new", "in_review", "resolved", "all"] as const;

/** Responder: RH (lo público y lo enviado solo a RH), Dirección y quien tenga el rol Buzón; los demás van al tablero. En anónimos se ve el mensaje, nunca quién lo envió. */
export default function FeedbackInboxPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("new");
  const [rows, setRows] = useState<MuelleFeedback[] | null>(null);
  const [canReview, setCanReview] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<MuelleFeedback | null>(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    muelleV3Api
      .feedbackInbox(filter)
      .then((data) => {
        setRows(data);
        setSelected((current) => data.find((item) => item.id === current?.id) ?? null);
      })
      .catch((err) => {
        setRows(null);
        setError(errorMessage(err));
      });

  useEffect(() => {
    muelleApi
      .me()
      .then((me) => setCanReview(me.roles.isDirection || me.roles.isFeedbackReviewer || me.roles.isHr))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const review = async (status?: string) => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await muelleV3Api.reviewFeedback(selected.id, {
        ...(status ? { status } : {}),
        ...(reply.trim() ? { reply: reply.trim() } : {}),
      });
      setSelected(updated);
      setReply("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (canReview === false) return <Navigate to="/muelle/feedback" replace />;

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.inbox.title")}
      description={t("v3.inbox.description")}
      icon={<FaInbox size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        <ITFlex gap={2} wrap="wrap">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full border px-3 py-1 text-[13px] ${filter === item ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 text-slate-700"}`}
            >
              {t(`v3.feedback.statuses.${item}`)}
            </button>
          ))}
        </ITFlex>

        <PanelCard>
          {rows?.length === 0 && <ITText className="text-[13px] text-slate-500">{t("v3.inbox.empty")}</ITText>}
          <ul className="divide-y divide-slate-100">
            {(rows ?? []).map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setSelected(item)} className="w-full py-2 text-left text-[13px]">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-slate-800">{item.folio} · {t(`v3.feedback.kinds.${item.kind}`)}</span>
                    <span className="text-slate-500">{t(`v3.feedback.statuses.${item.status}`)}</span>
                  </div>
                  <div className="truncate text-slate-700">{item.message}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.anonymous ? t("v3.inbox.anonymous") : (item.senderName ?? "—")} · {item.departmentName ?? t("v3.inbox.general")} · {t(item.hrOnly ? "v3.inbox.hrOnly" : item.isPublic ? "v3.inbox.public" : "v3.inbox.private")} · {formatDate(item.createdAt, i18n.language)}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </PanelCard>

        {selected && (
          <PanelCard>
            <ITText className="mb-2 text-[14px] font-bold text-slate-800">{selected.folio} · {t(`v3.feedback.kinds.${selected.kind}`)}</ITText>
            <ITText className="mb-2 text-[13px] text-slate-700">{selected.message}</ITText>
            {selected.anonymous && <ITText className="mb-3 text-[12px] text-slate-500">{t("v3.inbox.anonymousNote")}</ITText>}
            {selected.reply && <ITText className="mb-3 text-[13px] text-slate-700"><strong>{t("v3.feedback.reply")}:</strong> {selected.reply}</ITText>}
            {selected.canReply && (
              <>
                <ITTextarea name="reply" label={t("v3.inbox.replyLabel")} value={reply} onChange={(value: string) => setReply(value)} />
                <ITFlex gap={2} wrap="wrap" className="mt-3">
                  <ITButton variant="outlined" color="primary" label={t("v3.feedback.statuses.in_review")} disabled={busy} onClick={() => void review("in_review")} />
                  <ITButton variant="filled" color="primary" label={t("v3.feedback.statuses.resolved")} disabled={busy} onClick={() => void review("resolved")} />
                  <ITButton variant="outlined" color="primary" label={t("v3.inbox.saveReply")} disabled={busy || !reply.trim()} onClick={() => void review()} />
                </ITFlex>
              </>
            )}
          </PanelCard>
        )}
      </ITFlex>
    </AppPage>
  );
}
