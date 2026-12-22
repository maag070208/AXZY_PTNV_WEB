import { useState, type ReactNode } from "react";
import { ITButton, ITFlex } from "@axzydev/axzy_ui_system";
import { FaPaperclip } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { supportApi, type SupportAction, type SupportStatus } from "@entities/muelle";
import { MuelleFileViewer, type ViewerFile } from "../FileViewer";
import { formatDate, localDay } from "../shared";

const STATUS_CLASS: Record<SupportStatus, string> = {
  pending: "bg-slate-100 text-slate-700",
  in_review: "bg-amber-50 text-amber-800",
  approved: "bg-emerald-50 text-emerald-700",
  returned: "bg-sky-50 text-sky-800",
};

/** Una acción de mejora: qué es, cuánto vale, para cuándo y cómo va. Los botones los pone cada pantalla. */
export function ActionItem({ action, showPerson = false, children }: { action: SupportAction; showPerson?: boolean; children?: ReactNode }) {
  const { t, i18n } = useTranslation("muelle");
  const [viewing, setViewing] = useState<ViewerFile | null>(null);
  const day = (value: string) => formatDate(`${value}T12:00:00`, i18n.language);
  const open = action.status === "pending" || action.status === "returned";
  const overdue = open && action.dueOn !== null && action.dueOn < localDay(new Date());

  const meta = [
    showPerson ? [action.userName, action.departmentName].filter(Boolean).join(", ") : null,
    t("support.pointsCount", { count: action.points }),
    action.dueOn ? t("support.dueOn", { date: day(action.dueOn) }) : t("support.noDue"),
    action.goalTitle,
  ];

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="break-words text-[16px] font-semibold text-slate-800">{action.description}</div>
          <div className="text-[14px] text-slate-600">{meta.filter(Boolean).join(" · ")}</div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[14px] font-semibold ${overdue ? "bg-rose-50 text-rose-700" : STATUS_CLASS[action.status]}`}>
          {overdue ? t("support.overdue") : t(`support.status.${action.status}`)}
        </span>
      </div>
      {action.evidenceNote && <p className="mt-2 whitespace-pre-wrap break-words text-[14px] text-slate-700">{action.evidenceNote}</p>}
      {action.reviewComment && (
        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-[14px] text-slate-700">
          <strong>{action.reviewedByName ?? t("support.reviewer")}:</strong> {action.reviewComment}
        </p>
      )}
      <ITFlex gap={2} wrap="wrap" className="mt-2 empty:hidden">
        {action.evidenceName && (
          <ITButton
            variant="outlined"
            color="secondary"
            size="sm"
            icon={<FaPaperclip size={11} />}
            label={t("support.viewEvidence")}
            onClick={() =>
              setViewing({ title: action.description, fileName: action.evidenceName ?? "", load: () => supportApi.evidence(action.id) })
            }
          />
        )}
        {children}
      </ITFlex>
      <MuelleFileViewer file={viewing} onClose={() => setViewing(null)} />
    </li>
  );
}
