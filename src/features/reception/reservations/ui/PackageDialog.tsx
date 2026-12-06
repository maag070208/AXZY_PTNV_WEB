import { useEffect, useState } from "react";
import { ITAlert, ITCheckbox, ITDialog, ITGrid, ITInput, ITInputNumber, ITSelect, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaBoxOpen } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import { usePolicies } from "../model/useAdminData";
import { CURRENCIES, type Currency, type PackageRow } from "../model/types";
import { errorCode, shiftDay, todayStr } from "../lib";
import DayField from "./DayField";

interface FormState {
  name: string;
  description: string;
  includes: string;
  roomTypeId: string;
  currency: Currency;
  price: number | null;
  nights: number | null;
  startDate: string;
  endDate: string;
  cancellationPolicyId: string;
  active: boolean;
}

const build = (pkg: PackageRow | null): FormState =>
  pkg
    ? {
        name: pkg.name,
        description: pkg.description ?? "",
        includes: pkg.includes ?? "",
        roomTypeId: pkg.roomType.id,
        currency: pkg.currency,
        price: pkg.price,
        nights: pkg.nights,
        startDate: pkg.startDate.slice(0, 10),
        endDate: pkg.endDate.slice(0, 10),
        cancellationPolicyId: pkg.policy?.id ?? "",
        active: pkg.active,
      }
    : {
        name: "",
        description: "",
        includes: "",
        roomTypeId: "",
        currency: "MXN",
        price: null,
        nights: 2,
        startDate: todayStr(),
        endDate: shiftDay(todayStr(), 90),
        cancellationPolicyId: "",
        active: true,
      };

interface Props {
  open: boolean;
  /** Paquete a editar; `null` = alta. */
  pkg: PackageRow | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de un paquete: precio total por N noches, con llegadas válidas en un rango. */
export default function PackageDialog({ open, pkg, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const { types } = useRoomTypeOptions(open);
  const { policies } = usePolicies(false);
  const [form, setForm] = useState<FormState>(() => build(pkg));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(build(pkg));
    setError(null);
  }, [open, pkg]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const validation = !form.name.trim()
    ? t("rates.validation.name")
    : !form.roomTypeId
      ? t("waitlist.validation.roomType")
      : (form.price ?? 0) <= 0
        ? t("rates.validation.amount")
        : (form.nights ?? 0) < 1
          ? t("packages.validation.nights")
          : !form.startDate || !form.endDate || form.endDate < form.startDate
            ? t("rates.validation.range")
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
      description: form.description.trim() || null,
      includes: form.includes.trim() || null,
      roomTypeId: form.roomTypeId,
      currency: form.currency,
      price: form.price ?? 0,
      nights: form.nights ?? 1,
      startDate: form.startDate,
      endDate: form.endDate,
      cancellationPolicyId: form.cancellationPolicyId || null,
      active: form.active,
    };
    try {
      if (pkg) await receptionApi.updatePackage(pkg.id, input);
      else await receptionApi.createPackage(input);
      notify(t("packages.saved"));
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
        icon={<FaBoxOpen />}
        tone={pkg ? "warning" : "primary"}
        title={pkg ? t("packages.editTitle") : t("packages.newTitle")}
        subtitle={t("packages.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITInput name="packageName" label={t("rates.name")} required value={form.name} onChange={(e) => setField("name", e.target.value)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITSelect
            name="packageRoomType"
            label={t("form.roomType")}
            value={form.roomTypeId}
            onChange={(e) => setField("roomTypeId", e.target.value)}
            options={[{ value: "", label: t("checkIn.select") }, ...types.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITSelect
            name="packageCurrency"
            label={t("form.currency")}
            value={form.currency}
            onChange={(e) => setField("currency", e.target.value as Currency)}
            options={CURRENCIES.map((item) => ({ value: item, label: item }))}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <ITInputNumber name="packagePrice" label={t("packages.price")} decimals={2} min={0} prefix="$" value={form.price} onChange={(v) => setField("price", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber name="packageNights" label={t("packages.nights")} decimals={0} min={1} value={form.nights} onChange={(v) => setField("nights", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={12} md={5}>
          <ITSelect
            name="packagePolicy"
            label={t("rates.policy")}
            value={form.cancellationPolicyId}
            onChange={(e) => setField("cancellationPolicyId", e.target.value)}
            options={[{ value: "", label: t("rates.noPolicy") }, ...policies.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <DayField name="packageStart" label={t("packages.arrivalFrom")} value={form.startDate} onChange={(v) => setField("startDate", v)} />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <DayField name="packageEnd" label={t("packages.arrivalTo")} value={form.endDate} onChange={(v) => setField("endDate", v)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITInput name="packageIncludes" label={t("packages.includes")} value={form.includes} onChange={(e) => setField("includes", e.target.value)} />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITTextarea name="packageDescription" label={t("packages.descriptionLabel")} rows={2} value={form.description} onChange={(v) => setField("description", v)} />
        </ITGrid>
      </ITGrid>
      <ITCheckbox checked={form.active} onChange={() => setField("active", !form.active)} label={t("rates.active")} className="mt-3" />
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("packages.save")} busy={busy} />
    </ITDialog>
  );
}
