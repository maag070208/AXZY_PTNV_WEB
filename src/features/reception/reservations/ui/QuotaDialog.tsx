import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITGrid, ITInputNumber, ITSelect, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaLayerGroup } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import type { QuotaRow } from "../model/types";
import { shiftDay, todayStr } from "../lib";
import DayField from "./DayField";

interface FormState {
  roomTypeId: string;
  startDate: string;
  endDate: string;
  maxRooms: number | null;
  notes: string;
}

const build = (quota: QuotaRow | null): FormState =>
  quota
    ? {
        roomTypeId: quota.roomType.id,
        startDate: quota.startDate.slice(0, 10),
        endDate: quota.endDate.slice(0, 10),
        maxRooms: quota.maxRooms,
        notes: quota.notes ?? "",
      }
    : { roomTypeId: "", startDate: todayStr(), endDate: shiftDay(todayStr(), 30), maxRooms: null, notes: "" };

interface Props {
  open: boolean;
  /** Cupo a editar; `null` = alta. */
  quota: QuotaRow | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de un cupo: máximo de habitaciones vendibles de un tipo en un rango de noches. */
export default function QuotaDialog({ open, quota, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const { types } = useRoomTypeOptions(open);
  const [form, setForm] = useState<FormState>(() => build(quota));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(build(quota));
    setError(null);
  }, [open, quota]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const validation = !form.roomTypeId
    ? t("waitlist.validation.roomType")
    : !form.startDate || !form.endDate || form.endDate < form.startDate
      ? t("rates.validation.range")
      : form.maxRooms === null || form.maxRooms < 0
        ? t("quotas.validation.maxRooms")
        : null;

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      roomTypeId: form.roomTypeId,
      startDate: form.startDate,
      endDate: form.endDate,
      maxRooms: form.maxRooms ?? 0,
      notes: form.notes.trim() || null,
    };
    try {
      if (quota) await receptionApi.updateQuota(quota.id, input);
      else await receptionApi.createQuota(input);
      notify(t("quotas.saved"));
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
        icon={<FaLayerGroup />}
        tone={quota ? "warning" : "primary"}
        title={quota ? t("quotas.editTitle") : t("quotas.newTitle")}
        subtitle={t("quotas.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={8}>
          <ITSelect
            name="quotaRoomType"
            label={t("form.roomType")}
            value={form.roomTypeId}
            onChange={(e) => setField("roomTypeId", e.target.value)}
            options={[{ value: "", label: t("checkIn.select") }, ...types.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInputNumber name="quotaMaxRooms" label={t("quotas.maxRooms")} decimals={0} min={0} value={form.maxRooms} onChange={(v) => setField("maxRooms", v ?? null)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <DayField name="quotaStart" label={t("rates.start")} value={form.startDate} onChange={(v) => setField("startDate", v)} />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <DayField name="quotaEnd" label={t("rates.end")} value={form.endDate} onChange={(v) => setField("endDate", v)} />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITTextarea name="quotaNotes" label={t("detail.notes")} rows={2} value={form.notes} onChange={(v) => setField("notes", v)} />
        </ITGrid>
      </ITGrid>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("quotas.save")} busy={busy} />
    </ITDialog>
  );
}
