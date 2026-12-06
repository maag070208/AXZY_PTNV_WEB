import { useEffect, useState } from "react";
import {
  ITAlert,
  ITDatePicker,
  ITDialog,
  ITGrid,
  ITInput,
  ITInputNumber,
  ITSelect,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaConciergeBell } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { parseLocalDay, toDayString } from "@shared/utils/dates";
import { receptionApi } from "../api/receptionApi";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import { useQuote } from "../model/useQuote";
import { CURRENCIES, type Currency, type ReservationDetail, type ReservationInput, type WaitlistInput } from "../model/types";
import { moneyIn, nightsBetween, shiftDay, todayStr } from "../lib";
import { resolveChoice, resolvedTotal } from "../model/quoteChoice";
import QuotePicker from "./QuotePicker";
import WaitlistFormDialog from "./WaitlistFormDialog";

interface FormState {
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  guestDocument: string;
  adults: number | null;
  children: number | null;
  arrivalDate: string;
  departureDate: string;
  roomTypeId: string;
  nightlyRate: number | null;
  currency: Currency;
  /** Elección de precio: "" = automática (primera tarifa), "manual", "rate:ID" o "package:ID". */
  choice: string;
}

const emptyForm = (): FormState => ({
  guestName: "",
  guestPhone: "",
  guestEmail: "",
  guestDocument: "",
  adults: 1,
  children: 0,
  arrivalDate: todayStr(),
  departureDate: shiftDay(todayStr(), 1),
  roomTypeId: "",
  nightlyRate: null,
  currency: "MXN",
  choice: "",
});

const fromReservation = (reservation: ReservationDetail): FormState => ({
  guestName: reservation.guestName,
  guestPhone: reservation.guestPhone ?? "",
  guestEmail: reservation.guestEmail ?? "",
  guestDocument: reservation.guestDocument ?? "",
  adults: reservation.adults,
  children: reservation.children,
  arrivalDate: reservation.arrivalDate.slice(0, 10),
  departureDate: reservation.departureDate.slice(0, 10),
  roomTypeId: reservation.roomType?.id ?? "",
  nightlyRate: reservation.nightlyRate,
  currency: reservation.currency ?? "MXN",
  // Una reserva existente conserva su precio: tarifa, paquete o tarifa manual.
  choice: reservation.rate
    ? `rate:${reservation.rate.id}`
    : reservation.package
      ? `package:${reservation.package.id}`
      : "manual",
});

interface Props {
  open: boolean;
  /** Reserva a editar; `null` = alta. */
  reservation: ReservationDetail | null;
  onClose: () => void;
  onSaved: (reservation: ReservationDetail) => void;
}

/**
 * Alta/edición de una reserva. Los campos son los del contrato; el total y las
 * noches los calcula el API (`noches × tarifa`), aquí solo se muestran.
 */
export default function ReservationFormDialog({ open, reservation, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const { types, error: typesError, loading: typesLoading } = useRoomTypeOptions(open);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Foto de los datos al pasar a lista de espera (así el diálogo no se reinicia al teclear).
  const [waitlistInitial, setWaitlistInitial] = useState<Partial<WaitlistInput> | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(reservation ? fromReservation(reservation) : emptyForm());
    setError(null);
  }, [open, reservation]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const nights = nightsBetween(form.arrivalDate, form.departureDate);
  const quoteParams =
    open && form.roomTypeId && nights > 0 && nights <= 60
      ? {
          roomTypeId: form.roomTypeId,
          arrivalDate: form.arrivalDate,
          departureDate: form.departureDate,
          adults: form.adults ?? 1,
          children: form.children ?? 0,
          excludeReservationId: reservation?.id,
        }
      : null;
  const { quote, loading: quoteLoading, error: quoteError } = useQuote(quoteParams);
  const resolved = resolveChoice(quote, form.choice);
  const priced = resolvedTotal(resolved);
  const manual = resolved.kind === "manual";
  // Con tarifa o paquete la moneda y el total vienen de la cotización.
  const currency: Currency = priced?.currency ?? form.currency;
  const total = priced ? priced.total : nights > 0 ? nights * (form.nightlyRate ?? 0) : 0;
  const guests = (form.adults ?? 0) + (form.children ?? 0);
  const capacity = types.find((roomType) => roomType.id === form.roomTypeId)?.capacity ?? 0;

  const validation = !form.guestName.trim()
    ? t("form.validation.guest")
    : !form.arrivalDate
      ? t("form.validation.arrival")
      : nights <= 0
        ? t("form.validation.departure")
        : nights > 60
          ? t("form.validation.maxNights")
          : (form.adults ?? 0) < 1
            ? t("form.validation.adults")
            : quote && !quote.available
              ? t("quote.soldOutBlock")
              : capacity > 0 && guests > capacity
              ? t("form.validation.capacity", { capacity })
              : null;

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    const input: ReservationInput = {
      guestName: form.guestName.trim(),
      guestPhone: form.guestPhone.trim() || null,
      guestEmail: form.guestEmail.trim() || null,
      guestDocument: form.guestDocument.trim() || null,
      adults: form.adults ?? 1,
      children: form.children ?? 0,
      arrivalDate: form.arrivalDate,
      departureDate: form.departureDate,
      roomTypeId: form.roomTypeId || null,
      ...(resolved.kind === "rate"
        ? { rateId: resolved.rate.rateId }
        : resolved.kind === "package"
          ? { packageId: resolved.pkg.packageId }
          : {
              nightlyRate: form.nightlyRate ?? 0,
              currency: form.currency,
              // Pasar de tarifa/paquete a manual exige limpiar ambos ids.
              ...(reservation && (reservation.rate || reservation.package) ? { rateId: null, packageId: null } : {}),
            }),
    };
    try {
      const saved = reservation
        ? await receptionApi.update(reservation.id, input)
        : await receptionApi.create(input);
      notify(t("form.saved"));
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl" padded>
      <DialogHeader
        icon={<FaConciergeBell />}
        tone={reservation ? "warning" : "primary"}
        title={reservation ? t("form.editTitle") : t("form.newTitle")}
        subtitle={reservation ? t("form.editSubtitle") : t("form.newSubtitle")}
      />

      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITInput
            name="reservationGuest"
            label={t("form.guest")}
            required
            value={form.guestName}
            onChange={(event) => setField("guestName", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="reservationPhone"
            label={t("form.phone")}
            value={form.guestPhone}
            onChange={(event) => setField("guestPhone", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="reservationEmail"
            type="email"
            label={t("form.email")}
            value={form.guestEmail}
            onChange={(event) => setField("guestEmail", event.target.value)}
          />
        </ITGrid>

        <ITGrid item xs={12} md={4}>
          <ITInput
            name="reservationDocument"
            label={t("form.document")}
            value={form.guestDocument}
            onChange={(event) => setField("guestDocument", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber
            name="reservationAdults"
            label={t("form.adults")}
            decimals={0}
            min={1}
            value={form.adults}
            onChange={(value) => setField("adults", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber
            name="reservationChildren"
            label={t("form.children")}
            decimals={0}
            min={0}
            value={form.children}
            onChange={(value) => setField("children", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITDatePicker
            name="reservationArrival"
            label={t("form.arrival")}
            value={parseLocalDay(form.arrivalDate)}
            onChange={(event) => {
              const value = event.target.value;
              setField("arrivalDate", value instanceof Date ? toDayString(value) : "");
            }}
          />
        </ITGrid>

        <ITGrid item xs={12} md={4}>
          <ITDatePicker
            name="reservationDeparture"
            label={t("form.departure")}
            value={parseLocalDay(form.departureDate)}
            onChange={(event) => {
              const value = event.target.value;
              setField("departureDate", value instanceof Date ? toDayString(value) : "");
            }}
          />
        </ITGrid>
        <ITGrid item xs={12} md={5}>
          <ITSelect
            name="reservationRoomType"
            label={t("form.roomType")}
            value={form.roomTypeId}
            onChange={(event) => setField("roomTypeId", event.target.value)}
            options={[
              { value: "", label: t("form.noRoomType") },
              ...types.map((roomType) => ({
                value: roomType.id,
                label:
                  roomType.capacity && roomType.capacity > 0
                    ? `${roomType.name} · ${t("checkIn.capacity", { count: roomType.capacity })}`
                    : roomType.name,
              })),
            ]}
          />
        </ITGrid>
        {manual && (
          <>
            <ITGrid item xs={6} md={2}>
              <ITSelect
                name="reservationCurrency"
                label={t("form.currency")}
                value={form.currency}
                onChange={(event) => setField("currency", event.target.value as Currency)}
                options={CURRENCIES.map((item) => ({ value: item, label: item }))}
              />
            </ITGrid>
            <ITGrid item xs={6} md={3}>
              <ITInputNumber
                name="reservationRate"
                label={t("form.nightlyRate")}
                decimals={2}
                min={0}
                prefix="$"
                value={form.nightlyRate}
                onChange={(value) => setField("nightlyRate", value ?? null)}
              />
            </ITGrid>
          </>
        )}
      </ITGrid>

      {typesLoading && (
        <ITText muted className="mt-2 !text-[11.5px]">
          {t("form.roomTypesLoading")}
        </ITText>
      )}
      {!typesLoading && typesError && (
        <ITText muted className="mt-2 !text-[11.5px]">
          {t("form.roomTypesError")}
        </ITText>
      )}

      <QuotePicker
        prefix="reservationQuote"
        quote={quote}
        loading={quoteLoading}
        error={quoteError}
        choice={form.choice}
        onChoose={(choice) => setField("choice", choice)}
        onWaitlist={
          reservation
            ? undefined
            : () =>
                setWaitlistInitial({
                  roomTypeId: form.roomTypeId,
                  arrivalDate: form.arrivalDate,
                  departureDate: form.departureDate,
                  guestName: form.guestName.trim(),
                  guestPhone: form.guestPhone.trim(),
                  guestEmail: form.guestEmail.trim(),
                  adults: form.adults ?? 1,
                  children: form.children ?? 0,
                })
        }
      />

      <ITText className="mt-4 !text-[12.5px] font-semibold text-slate-700">
        {t("form.summary", { nights, total: moneyIn(total, currency) })}
      </ITText>
      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("form.save")}
        busy={busy}
      />

      <WaitlistFormDialog
        open={waitlistInitial !== null}
        initial={waitlistInitial ?? undefined}
        onClose={() => setWaitlistInitial(null)}
        onSaved={() => {
          setWaitlistInitial(null);
          onClose();
        }}
      />
    </ITDialog>
  );
}
