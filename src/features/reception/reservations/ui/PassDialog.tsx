import { useCallback, useEffect, useState } from "react";
import * as QRCode from "qrcode";
import { ITAlert, ITButton, ITDialog, ITFlex, ITImage, ITText } from "@axzydev/axzy_ui_system";
import { FaQrcode, FaSyncAlt } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { receptionApi } from "../api/receptionApi";
import type { ReservationPass } from "../model/types";
import { fmtDay } from "../lib";

interface Props {
  open: boolean;
  reservationId: string;
  folio: string;
  /** Código ya emitido (viene del detalle); si falta se pide uno al abrir. */
  passCode: string | null | undefined;
  onClose: () => void;
  onChanged: () => void;
}

/** Pase exprés: código de 6 dígitos grande y su QR; Regenerar invalida el anterior. */
export default function PassDialog({ open, reservationId, folio, passCode, onClose, onChanged }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [code, setCode] = useState<string | null>(null);
  const [pass, setPass] = useState<ReservationPass | null>(null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issue = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const issued = await receptionApi.pass(reservationId);
      setPass(issued);
      setCode(issued.code);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
    // `onChanged` solo recarga el detalle; no debe reiniciar el efecto de apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservationId]);

  useEffect(() => {
    if (!open) return;
    setPass(null);
    setError(null);
    if (passCode) setCode(passCode);
    else {
      setCode(null);
      void issue();
    }
    // Solo al abrir: regenerar actualiza `code` por su cuenta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!code) {
      setQr("");
      return;
    }
    let active = true;
    QRCode.toDataURL(code, { width: 240, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => active && setQr(url))
      .catch(() => active && setQr(""));
    return () => {
      active = false;
    };
  }, [code]);

  const regenerate = async () => {
    await issue();
    notify(t("pass.regenerated"));
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-md" padded>
      <DialogHeader
        icon={<FaQrcode />}
        tone="primary"
        title={t("pass.title")}
        subtitle={t("pass.subtitle", { folio })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITFlex direction="column" align="center" gap={3}>
        <ITText className="font-mono !text-[44px] font-bold tracking-[0.25em] text-slate-800" aria-label={t("pass.code")}>
          {code ?? "······"}
        </ITText>
        {qr && <ITImage src={qr} alt={t("pass.qrAlt")} fit="contain" className="h-48 w-48" />}
        {pass && (
          <ITText muted className="!text-[11.5px]">
            {t("pass.validity", { from: fmtDay(pass.validFrom), to: fmtDay(pass.validTo) })}
          </ITText>
        )}
        <ITText muted className="text-center !text-[11.5px]">
          {t("pass.hint")}
        </ITText>
        <ITFlex gap={2}>
          <ITButton
            variant="outlined"
            color="gray"
            icon={<FaSyncAlt size={11} />}
            label={t("pass.regenerate")}
            disabled={busy}
            onClick={() => void regenerate()}
          />
          <ITButton variant="filled" color="primary" label={t("pass.close")} onClick={onClose} />
        </ITFlex>
      </ITFlex>
    </ITDialog>
  );
}
