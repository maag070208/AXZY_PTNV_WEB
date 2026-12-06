import { useEffect, useState } from "react";
import { ITAlert, ITCheckbox, ITDialog, ITGrid, ITInput, ITInputNumber, ITSelect } from "@axzydev/axzy_ui_system";
import { FaTags } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import { usePolicies } from "../model/useAdminData";
import { CURRENCIES, type Currency, type RateRow } from "../model/types";
import { errorCode, shiftDay, todayStr } from "../lib";
import DayField from "./DayField";

interface FormState {
  name: string;
  roomTypeId: string;
  currency: Currency;
  nightlyRate: number | null;
  weekendRate: number | null;
  startDate: string;
  endDate: string;
  minNights: number | null;
  priority: number | null;
  cancellationPolicyId: string;
  active: boolean;
}

const build = (rate: RateRow | null): FormState =>
  rate
    ? {
        name: rate.name,
        roomTypeId: rate.roomType.id,
        currency: rate.currency,
        nightlyRate: rate.nightlyRate,
        weekendRate: rate.weekendRate,
        startDate: rate.startDate.slice(0, 10),
        endDate: rate.endDate.slice(0, 10),
        minNights: rate.minNights,
        priority: rate.priority,
        cancellationPolicyId: rate.policy?.id ?? "",
        active: rate.active,
      }
    : {
        name: "",
        roomTypeId: "",
        currency: "MXN",
        nightlyRate: null,
        weekendRate: null,
        startDate: todayStr(),
        endDate: shiftDay(todayStr(), 90),
        minNights: 1,
        priority: 0,
        cancellationPolicyId: "",
        active: true,
      };

interface Props {
  open: boolean;
  /** Tarifa a editar; `null` = alta. */
  rate: RateRow | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de una tarifa: tipo, moneda, normal/fin de semana, vigencia, mínimo, prioridad y política. */
export default function RateDialog({ open, rate, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const { types } = useRoomTypeOptions(open);
  const { policies } = usePolicies(false);
  const [form, setForm] = useState<FormState>(() => build(rate));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(build(rate));
    setError(null);
  }, [open, rate]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const validation = !form.name.trim()
    ? t("rates.validation.name")
    : !form.roomTypeId
      ? t("waitlist.validation.roomType")
      : (form.nightlyRate ?? 0) <= 0
        ? t("rates.validation.amount")
        : !form.startDate || !form.endDate || form.endDate < form.startDate
          ? t("rates.validation.range")
          : (form.minNights ?? 0) < 1
            ? t("rates.validation.minNights")
            : null;

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      name: form.name.trim(),
      roomTypeId: form.roomTypeId,
      currency: form.currency,
      nightlyRate: form.nightlyRate ?? 0,
      weekendRate: form.weekendRate && form.weekendRate > 0 ? form.weekendRate : null,
      startDate: form.startDate,
      endDate: form.endDate,
      minNights: form.minNights ?? 1,
      priority: form.priority ?? 0,
      cancellationPolicyId: form.cancellationPolicyId || null,
      active: form.active,
    };
    try {
      if (rate) await receptionApi.updateRate(rate.id, input);
      else await receptionApi.createRate(input);
      notify(t("rates.saved"));
      onSaved();
    } catch (err) {
      setError(errorCode(err) === "RATE_INVALID_RANGE" ? t("rates.validation.range") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl" padded>
      <DialogHeader
        icon={<FaTags />}
        tone={rate ? "warning" : "primary"}
        title={rate ? t("rates.editTitle") : t("rates.newTitle")}
        subtitle={t("rates.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITInput name="rateName" label={t("rates.name")} required value={form.name} onChange={(e) => setField("name", e.target.value)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITSelect
            name="rateRoomType"
            label={t("form.roomType")}
            value={form.roomTypeId}
            onChange={(e) => setField("roomTypeId", e.target.value)}
            options={[{ value: "", label: t("checkIn.select") }, ...types.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITSelect
            name="rateCurrency"
            label={t("form.currency")}
            value={form.currency}
            onChange={(e) => setField("currency", e.target.value as Currency)}
            options={CURRENCIES.map((item) => ({ value: item, label: item }))}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <ITInputNumber name="rateNightly" label={t("rates.nightly")} decimals={2} min={0} prefix="$" value={form.nightlyRate} onChange={(v) => setField("nightlyRate", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <ITInputNumber name="rateWeekend" label={t("rates.weekend")} decimals={2} min={0} prefix="$" value={form.weekendRate} onChange={(v) => setField("weekendRate", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber name="rateMinNights" label={t("rates.minNights")} decimals={0} min={1} value={form.minNights} onChange={(v) => setField("minNights", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber name="ratePriority" label={t("rates.priority")} decimals={0} min={0} value={form.priority} onChange={(v) => setField("priority", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <DayField name="rateStart" label={t("rates.start")} value={form.startDate} onChange={(v) => setField("startDate", v)} />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <DayField name="rateEnd" label={t("rates.end")} value={form.endDate} onChange={(v) => setField("endDate", v)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITSelect
            name="ratePolicy"
            label={t("rates.policy")}
            value={form.cancellationPolicyId}
            onChange={(e) => setField("cancellationPolicyId", e.target.value)}
            options={[{ value: "", label: t("rates.noPolicy") }, ...policies.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </ITGrid>
      </ITGrid>
      <ITCheckbox checked={form.active} onChange={() => setField("active", !form.active)} label={t("rates.active")} className="mt-3" />
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("rates.save")} busy={busy} />
    </ITDialog>
  );
}
