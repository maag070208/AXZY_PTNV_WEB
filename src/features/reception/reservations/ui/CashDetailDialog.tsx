import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITDialog, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaFilePdf, FaCashRegister } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { DialogHeader } from "@shared/ui/dialog-header";
import { receptionApi } from "../api/receptionApi";
import type { CashSessionSummary } from "../model/types";
import { fmtDateTime, moneyIn } from "../lib";
import CashSummaryBody from "./CashSummaryBody";

interface Props {
  open: boolean;
  sessionId: string | null;
  onClose: () => void;
  onDownloadPdf?: (session: CashSessionSummary) => Promise<void>;
}

/** Detalle de un corte (abierto o cerrado) con sus movimientos y el PDF. */
export default function CashDetailDialog({ open, sessionId, onClose, onDownloadPdf }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const [session, setSession] = useState<CashSessionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !sessionId) return;
    let active = true;
    setSession(null);
    setError(null);
    receptionApi
      .cashGet(sessionId)
      .then((value) => active && setSession(value))
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [open, sessionId]);

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl" padded>
      <DialogHeader
        icon={<FaCashRegister />}
        tone="primary"
        title={t("cash.detail.title", { folio: session?.folio ?? "" })}
        subtitle={session ? t("cash.detail.subtitle", { user: session.user.name, date: fmtDateTime(session.openedAt) }) : ""}
      />
      {error && <ITAlert variant="error">{error}</ITAlert>}
      {session && (
        <>
          <CashSummaryBody session={session} />
          <ITDivider className="my-3" />
          <ITText className="mb-2 !text-[13px] font-bold text-slate-800">{t("cash.movements")}</ITText>
          {(session.movements ?? []).length === 0 ? (
            <ITText muted className="!text-[12.5px]">
              {t("cash.noMovements")}
            </ITText>
          ) : (
            <ITStack spacing={0} divider={<ITDivider />}>
              {(session.movements ?? []).map((movement) => (
                <ITFlex key={`${movement.kind}-${movement.folio}`} align="center" justify="between" gap={3} className="py-2">
                  <ITStack spacing={0.25} className="min-w-0">
                    <ITText className="truncate !text-[12.5px] font-semibold text-slate-800">
                      {movement.folio} · {movement.reservationFolio}
                    </ITText>
                    <ITText muted className="truncate !text-[11.5px]">
                      {[movement.guestName, tt(`payment.method.${movement.method}`), fmtDateTime(movement.at)].join(" · ")}
                    </ITText>
                  </ITStack>
                  <ITText
                    className={`!text-[12.5px] font-bold tabular-nums ${movement.kind === "REFUND" ? "text-rose-600" : "text-slate-800"}`}
                  >
                    {movement.kind === "REFUND" ? "−" : ""}
                    {moneyIn(movement.amount, movement.currency)}
                  </ITText>
                </ITFlex>
              ))}
            </ITStack>
          )}
          {onDownloadPdf && session.status === "CLOSED" && (
            <ITFlex justify="end" className="mt-4">
              <ITButton
                variant="outlined"
                color="primary"
                icon={<FaFilePdf size={12} />}
                label={t("cash.downloadPdf")}
                onClick={() => void onDownloadPdf(session)}
              />
            </ITFlex>
          )}
        </>
      )}
    </ITDialog>
  );
}
