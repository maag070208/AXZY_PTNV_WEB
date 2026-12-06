import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITGrid, ITInput } from "@axzydev/axzy_ui_system";
import { FaFileInvoice } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { ReservationTaxProfile } from "../model/types";
import { errorCode } from "../lib";

interface Props {
  open: boolean;
  reservationId: string;
  profile: ReservationTaxProfile | null;
  onClose: () => void;
  onDone: () => void;
}

/** Datos fiscales capturados para el comprobante (el RFC lo valida la API). */
export default function TaxProfileDialog({ open, reservationId, profile, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [form, setForm] = useState({ rfc: "", legalName: "", taxRegime: "", cfdiUse: "", zipCode: "", email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm({
      rfc: profile?.rfc ?? "",
      legalName: profile?.legalName ?? "",
      taxRegime: profile?.taxRegime ?? "",
      cfdiUse: profile?.cfdiUse ?? "",
      zipCode: profile?.zipCode ?? "",
      email: profile?.email ?? "",
    });
    setError(null);
  }, [open, profile]);

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    if (!form.rfc.trim() || !form.legalName.trim() || !form.taxRegime.trim() || !form.cfdiUse.trim() || !form.zipCode.trim()) {
      setError(t("taxProfile.validation"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.saveTaxProfile(reservationId, {
        rfc: form.rfc.trim().toUpperCase(),
        legalName: form.legalName.trim(),
        taxRegime: form.taxRegime.trim(),
        cfdiUse: form.cfdiUse.trim(),
        zipCode: form.zipCode.trim(),
        email: form.email.trim() || null,
      });
      notify(t("taxProfile.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "INVALID_RFC" ? t("taxProfile.invalidRfc") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-2xl" padded>
      <DialogHeader
        icon={<FaFileInvoice />}
        tone="primary"
        title={t("taxProfile.title")}
        subtitle={t("taxProfile.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={4}>
          <ITInput name="taxRfc" label={t("taxProfile.rfc")} value={form.rfc} onChange={(event) => set("rfc", event.target.value)} />
        </ITGrid>
        <ITGrid item xs={12} md={8}>
          <ITInput
            name="taxLegalName"
            label={t("taxProfile.legalName")}
            value={form.legalName}
            onChange={(event) => set("legalName", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInput
            name="taxRegime"
            label={t("taxProfile.taxRegime")}
            value={form.taxRegime}
            onChange={(event) => set("taxRegime", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInput
            name="taxCfdiUse"
            label={t("taxProfile.cfdiUse")}
            value={form.cfdiUse}
            onChange={(event) => set("cfdiUse", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInput
            name="taxZipCode"
            label={t("taxProfile.zipCode")}
            value={form.zipCode}
            onChange={(event) => set("zipCode", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITInput
            name="taxEmail"
            type="email"
            label={t("taxProfile.email")}
            value={form.email}
            onChange={(event) => set("email", event.target.value)}
          />
        </ITGrid>
      </ITGrid>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("taxProfile.save")} busy={busy} />
    </ITDialog>
  );
}
