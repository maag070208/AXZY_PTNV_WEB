import { useEffect, useState } from "react";
import { ITAlert, ITCheckbox, ITDialog, ITGrid, ITInput, ITInputNumber, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaFileContract } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { CancellationPolicy } from "../model/types";
import { usePolicyText } from "../model/usePolicyText";

interface FormState {
  name: string;
  description: string;
  nonRefundable: boolean;
  freeHours: number | null;
  refundPercent: number | null;
  penaltyNights: number | null;
  noShowNights: number | null;
  active: boolean;
}

const build = (policy: CancellationPolicy | null): FormState =>
  policy
    ? {
        name: policy.name,
        description: policy.description ?? "",
        nonRefundable: policy.freeCancellationHours === null,
        freeHours: policy.freeCancellationHours ?? 48,
        refundPercent: policy.refundPercent,
        penaltyNights: policy.penaltyNights,
        noShowNights: policy.noShowNights,
        active: policy.active,
      }
    : {
        name: "",
        description: "",
        nonRefundable: false,
        freeHours: 48,
        refundPercent: 100,
        penaltyNights: 1,
        noShowNights: 1,
        active: true,
      };

interface Props {
  open: boolean;
  /** Política a editar; `null` = alta. */
  policy: CancellationPolicy | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de una política de cancelación, con la explicación en lenguaje claro de lo que hará. */
export default function PolicyDialog({ open, policy, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const policyText = usePolicyText();
  const [form, setForm] = useState<FormState>(() => build(policy));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(build(policy));
    setError(null);
  }, [open, policy]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const percent = form.refundPercent ?? 0;
  const validation = !form.name.trim()
    ? t("rates.validation.name")
    : percent < 0 || percent > 100
      ? t("policies.validation.percent")
      : !form.nonRefundable && (form.freeHours ?? -1) < 0
        ? t("policies.validation.hours")
        : (form.penaltyNights ?? -1) < 0 || (form.noShowNights ?? -1) < 0
          ? t("policies.validation.nights")
          : null;

  const preview = policyText({
    name: form.name,
    freeCancellationHours: form.nonRefundable ? null : form.freeHours ?? 0,
    refundPercent: percent,
    penaltyNights: form.penaltyNights ?? 0,
    noShowNights: form.noShowNights ?? 0,
  });

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      freeCancellationHours: form.nonRefundable ? null : form.freeHours ?? 0,
      refundPercent: percent,
      penaltyNights: form.penaltyNights ?? 0,
      noShowNights: form.noShowNights ?? 0,
      active: form.active,
    };
    try {
      if (policy) await receptionApi.updatePolicy(policy.id, input);
      else await receptionApi.createPolicy(input);
      notify(t("policies.saved"));
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-2xl" padded>
      <DialogHeader
        icon={<FaFileContract />}
        tone={policy ? "warning" : "primary"}
        title={policy ? t("policies.editTitle") : t("policies.newTitle")}
        subtitle={t("policies.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12}>
          <ITInput name="policyName" label={t("rates.name")} required value={form.name} onChange={(e) => setField("name", e.target.value)} />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITCheckbox checked={form.nonRefundable} onChange={() => setField("nonRefundable", !form.nonRefundable)} label={t("policies.nonRefundable")} />
        </ITGrid>
        {!form.nonRefundable && (
          <>
            <ITGrid item xs={6}>
              <ITInputNumber name="policyFreeHours" label={t("policies.freeHours")} decimals={0} min={0} value={form.freeHours} onChange={(v) => setField("freeHours", v ?? null)} />
            </ITGrid>
            <ITGrid item xs={6}>
              <ITInputNumber name="policyRefundPercent" label={t("policies.refundPercent")} decimals={0} min={0} max={100} value={form.refundPercent} onChange={(v) => setField("refundPercent", v ?? null)} />
            </ITGrid>
          </>
        )}
        <ITGrid item xs={6}>
          <ITInputNumber name="policyPenaltyNights" label={t("policies.penaltyNights")} decimals={0} min={0} value={form.penaltyNights} onChange={(v) => setField("penaltyNights", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={6}>
          <ITInputNumber name="policyNoShowNights" label={t("policies.noShowNights")} decimals={0} min={0} value={form.noShowNights} onChange={(v) => setField("noShowNights", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITTextarea name="policyDescription" label={t("packages.descriptionLabel")} rows={2} value={form.description} onChange={(v) => setField("description", v)} />
        </ITGrid>
      </ITGrid>
      <div className="mt-3 rounded-xl bg-slate-50 p-3">
        <ITText className="!text-[11.5px] font-semibold text-slate-600">{t("policies.preview")}</ITText>
        <ITText className="!text-[12.5px]" data-testid="policy-preview">{preview}</ITText>
      </div>
      <ITCheckbox checked={form.active} onChange={() => setField("active", !form.active)} label={t("rates.active")} className="mt-3" />
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("policies.save")} busy={busy} />
    </ITDialog>
  );
}
