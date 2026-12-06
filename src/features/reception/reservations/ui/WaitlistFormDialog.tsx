import { useEffect, useState } from "react";
import { ITAlert, ITDatePicker, ITDialog, ITGrid, ITInput, ITInputNumber, ITSelect, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaHourglassHalf } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { parseLocalDay, toDayString } from "@shared/utils/dates";
import { receptionApi } from "../api/receptionApi";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import type { WaitlistInput } from "../model/types";
import { nightsBetween, shiftDay, todayStr } from "../lib";

interface FormState {
  roomTypeId: string;
  arrivalDate: string;
  departureDate: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  adults: number | null;
  children: number | null;
  notes: string;
}

const build = (initial?: Partial<WaitlistInput>): FormState => ({
  roomTypeId: initial?.roomTypeId ?? "",
  arrivalDate: initial?.arrivalDate ?? todayStr(),
  departureDate: initial?.departureDate ?? shiftDay(todayStr(), 1),
  guestName: initial?.guestName ?? "",
  guestPhone: initial?.guestPhone ?? "",
  guestEmail: initial?.guestEmail ?? "",
  adults: initial?.adults ?? 1,
  children: initial?.children ?? 0,
  notes: initial?.notes ?? "",
});

interface Props {
  open: boolean;
  /** Datos precargados (p. ej. desde un tipo agotado en el alta de reserva). */
  initial?: Partial<WaitlistInput>;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta de una entrada de lista de espera por tipo y fechas. */
export default function WaitlistFormDialog({ open, initial, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const { types } = useRoomTypeOptions(open);
  const [form, setForm] = useState<FormState>(() => build(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(build(initial));
    setError(null);
  }, [open, initial]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const nights = nightsBetween(form.arrivalDate, form.departureDate);
  const validation = !form.roomTypeId
    ? t("waitlist.validation.roomType")
    : !form.guestName.trim()
      ? t("form.validation.guest")
      : nights <= 0
        ? t("form.validation.departure")
        : nights > 60
          ? t("form.validation.maxNights")
          : (form.adults ?? 0) < 1
            ? t("form.validation.adults")
            : null;

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.createWaitlist({
        roomTypeId: form.roomTypeId,
        arrivalDate: form.arrivalDate,
        departureDate: form.departureDate,
        guestName: form.guestName.trim(),
        guestPhone: form.guestPhone.trim() || null,
        guestEmail: form.guestEmail.trim() || null,
        adults: form.adults ?? 1,
        children: form.children ?? 0,
        notes: form.notes.trim() || null,
      });
      notify(t("waitlist.saved"));
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl" padded>
      <DialogHeader
        icon={<FaHourglassHalf />}
        tone="warning"
        title={t("waitlist.newTitle")}
        subtitle={t("waitlist.newSubtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITSelect
            name="waitlistRoomType"
            label={t("form.roomType")}
            value={form.roomTypeId}
            onChange={(event) => setField("roomTypeId", event.target.value)}
            options={[
              { value: "", label: t("checkIn.select") },
              ...types.map((roomType) => ({ value: roomType.id, label: roomType.name })),
            ]}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITDatePicker
            name="waitlistArrival"
            label={t("form.arrival")}
            value={parseLocalDay(form.arrivalDate)}
            onChange={(event) => {
              const value = event.target.value;
              setField("arrivalDate", value instanceof Date ? toDayString(value) : "");
            }}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITDatePicker
            name="waitlistDeparture"
            label={t("form.departure")}
            value={parseLocalDay(form.departureDate)}
            onChange={(event) => {
              const value = event.target.value;
              setField("departureDate", value instanceof Date ? toDayString(value) : "");
            }}
          />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITInput
            name="waitlistGuest"
            label={t("form.guest")}
            required
            value={form.guestName}
            onChange={(event) => setField("guestName", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="waitlistPhone"
            label={t("form.phone")}
            value={form.guestPhone}
            onChange={(event) => setField("guestPhone", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="waitlistEmail"
            type="email"
            label={t("form.email")}
            value={form.guestEmail}
            onChange={(event) => setField("guestEmail", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <ITInputNumber
            name="waitlistAdults"
            label={t("form.adults")}
            decimals={0}
            min={1}
            value={form.adults}
            onChange={(value) => setField("adults", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <ITInputNumber
            name="waitlistChildren"
            label={t("form.children")}
            decimals={0}
            min={0}
            value={form.children}
            onChange={(value) => setField("children", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITTextarea
            name="waitlistNotes"
            label={t("detail.notes")}
            rows={2}
            value={form.notes}
            onChange={(value) => setField("notes", value)}
          />
        </ITGrid>
      </ITGrid>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("waitlist.save")} busy={busy} />
    </ITDialog>
  );
}
