import { useEffect, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCheckbox,
  ITDatePicker,
  ITDialog,
  ITFlex,
  ITGrid,
  ITInput,
  ITInputNumber,
  ITSelect,
  ITText,
  ITTextarea,
} from "@axzydev/axzy_ui_system";
import { FaPlus, FaTrash, FaWalking } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { parseLocalDay, toDayString } from "@shared/utils/dates";
import { receptionApi } from "../api/receptionApi";
import { useAvailableRooms } from "../model/useAvailableRooms";
import { useQuote } from "../model/useQuote";
import { newId } from "@shared/lib/newId";
import { CURRENCIES, type Currency, type ReservationDetail } from "../model/types";
import PaymentFields, { type PaymentDraft } from "./PaymentFields";
import { resolveChoice, resolvedTotal } from "../model/quoteChoice";
import QuotePicker from "./QuotePicker";
import { moneyIn, labelOf, nightsBetween, shiftDay, todayStr } from "../lib";

interface CompanionDraft {
  fullName: string;
  document: string;
  isMinor: boolean;
}

interface FormState {
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  guestDocument: string;
  adults: number | null;
  children: number | null;
  departureDate: string;
  roomId: string;
  nightlyRate: number | null;
  currency: Currency;
  /** Elección de precio: "" = automática (primera tarifa), "manual", "rate:ID" o "package:ID". */
  choice: string;
  notes: string;
  companions: CompanionDraft[];
}

const emptyForm = (): FormState => ({
  guestName: "",
  guestPhone: "",
  guestEmail: "",
  guestDocument: "",
  adults: 1,
  children: 0,
  departureDate: shiftDay(todayStr(), 1),
  roomId: "",
  nightlyRate: null,
  currency: "MXN",
  choice: "",
  notes: "",
  companions: [],
});

interface Props {
  open: boolean;
  onClose: () => void;
  /** Recibe la reserva ya en casa para navegar a su detalle. */
  onCreated: (reservation: ReservationDetail) => void;
}

/**
 * Walk-in: huésped sin reserva previa. Llega hoy, se asigna una habitación
 * libre de hoy a la salida y `POST /walk-in` la deja CHECKED_IN (sin cobro).
 */
export default function WalkInDialog({ open, onClose, onCreated }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [form, setForm] = useState<FormState>(emptyForm);
  // Cobro inicial opcional; la clave de idempotencia nace al abrir el diálogo.
  const [payNow, setPayNow] = useState(false);
  const [payment, setPayment] = useState<PaymentDraft>({ method: "CASH", currency: "MXN", amount: null, reference: "" });
  const [requestKey, setRequestKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = todayStr();
  const nights = nightsBetween(today, form.departureDate);
  const { rooms, error: roomsError, loading } = useAvailableRooms(
    today,
    form.departureDate,
    open && nights > 0
  );

  useEffect(() => {
    if (!open) return;
    setForm(emptyForm());
    setPayNow(false);
    setPayment({ method: "CASH", currency: "MXN", amount: null, reference: "" });
    setRequestKey(newId());
    setError(null);
  }, [open]);

  // Si la habitación elegida ya no está libre al cambiar la salida, se limpia.
  useEffect(() => {
    if (form.roomId && !loading && !rooms.some((room) => room.id === form.roomId)) {
      setForm((current) => ({ ...current, roomId: "" }));
    }
  }, [rooms, loading, form.roomId]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const maxCompanions = Math.max(0, (form.adults ?? 0) + (form.children ?? 0) - 1);
  const roomTypeId = rooms.find((room) => room.id === form.roomId)?.type.id ?? "";
  const { quote, loading: quoteLoading, error: quoteError } = useQuote(
    open && roomTypeId && nights > 0 && nights <= 60
      ? {
          roomTypeId,
          arrivalDate: today,
          departureDate: form.departureDate,
          adults: form.adults ?? 1,
          children: form.children ?? 0,
        }
      : null
  );
  const resolved = resolveChoice(quote, form.choice);
  const priced = resolvedTotal(resolved);
  const manual = resolved.kind === "manual";
  // Con tarifa o paquete la moneda y el total vienen de la cotización.
  const currency: Currency = priced?.currency ?? form.currency;
  const total = priced ? priced.total : nights > 0 ? nights * (form.nightlyRate ?? 0) : 0;

  const updateCompanion = (index: number, patch: Partial<CompanionDraft>) =>
    setForm((current) => ({
      ...current,
      companions: current.companions.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));

  const validation = !form.guestName.trim()
    ? t("form.validation.guest")
    : nights <= 0
      ? t("form.validation.departure")
      : nights > 60
        ? t("form.validation.maxNights")
        : (form.adults ?? 0) < 1
          ? t("form.validation.adults")
          : !form.roomId
            ? t("walkIn.validation.room")
            : quote && !quote.available
              ? t("quote.soldOutBlock")
              : form.companions.length > maxCompanions
              ? t("walkIn.validation.companions", { max: maxCompanions })
              : form.companions.some((item) => !item.fullName.trim())
                ? t("guests.validation.name")
                : null;

  const submit = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await receptionApi.walkIn({
        guestName: form.guestName.trim(),
        guestPhone: form.guestPhone.trim() || null,
        guestEmail: form.guestEmail.trim() || null,
        guestDocument: form.guestDocument.trim() || null,
        adults: form.adults ?? 1,
        children: form.children ?? 0,
        departureDate: form.departureDate,
        roomId: form.roomId,
        ...(resolved.kind === "rate"
          ? { rateId: resolved.rate.rateId }
          : resolved.kind === "package"
            ? { packageId: resolved.pkg.packageId }
            : { nightlyRate: form.nightlyRate ?? 0, currency: form.currency }),
        notes: form.notes.trim() || null,
        companions: form.companions.map((item) => ({
          fullName: item.fullName.trim(),
          document: item.document.trim() || null,
          isMinor: item.isMinor,
        })),
        ...(payNow && (payment.amount ?? 0) > 0
          ? {
              payment: {
                method: payment.method,
                amount: payment.amount ?? 0,
                currency: payment.currency,
                reference: payment.reference.trim() || null,
              },
            }
          : {}),
      }, payNow && (payment.amount ?? 0) > 0 ? requestKey : undefined);
      notify(t("walkIn.done"));
      onCreated(created);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const shownError = error ?? roomsError;

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl" padded>
      <DialogHeader
        icon={<FaWalking />}
        tone="success"
        title={t("walkIn.title")}
        subtitle={t("walkIn.subtitle")}
      />

      {shownError && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {shownError}
        </ITAlert>
      )}

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITInput
            name="walkInGuest"
            label={t("form.guest")}
            required
            value={form.guestName}
            onChange={(event) => setField("guestName", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="walkInPhone"
            label={t("form.phone")}
            value={form.guestPhone}
            onChange={(event) => setField("guestPhone", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={3}>
          <ITInput
            name="walkInEmail"
            type="email"
            label={t("form.email")}
            value={form.guestEmail}
            onChange={(event) => setField("guestEmail", event.target.value)}
          />
        </ITGrid>

        <ITGrid item xs={12} md={4}>
          <ITInput
            name="walkInDocument"
            label={t("form.document")}
            value={form.guestDocument}
            onChange={(event) => setField("guestDocument", event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber
            name="walkInAdults"
            label={t("form.adults")}
            decimals={0}
            min={1}
            value={form.adults}
            onChange={(value) => setField("adults", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={2}>
          <ITInputNumber
            name="walkInChildren"
            label={t("form.children")}
            decimals={0}
            min={0}
            value={form.children}
            onChange={(value) => setField("children", value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITDatePicker
            name="walkInDeparture"
            label={t("form.departure")}
            value={parseLocalDay(form.departureDate)}
            onChange={(event) => {
              const value = event.target.value;
              setField("departureDate", value instanceof Date ? toDayString(value) : "");
            }}
          />
        </ITGrid>

        <ITGrid item xs={12} md={8}>
          <ITSelect
            name="walkInRoom"
            label={t("walkIn.room")}
            placeholder={loading ? t("checkIn.loading") : t("checkIn.select")}
            value={form.roomId}
            onChange={(event) => setField("roomId", event.target.value)}
            options={rooms.map((room) => ({
              value: room.id,
              label: `${t("home.room", { number: room.number })} · ${labelOf(room.type)} · ${labelOf(room.zone)} · ${t(
                "checkIn.capacity",
                { count: room.capacity }
              )}`,
            }))}
          />
          {!loading && nights > 0 && rooms.length === 0 && (
            <ITText muted className="mt-1 !text-[11.5px]">
              {t("checkIn.empty")}
            </ITText>
          )}
        </ITGrid>
        {manual && (
          <>
            <ITGrid item xs={6} md={2}>
              <ITSelect
                name="walkInCurrency"
                label={t("form.currency")}
                value={form.currency}
                onChange={(event) => {
                  const next = event.target.value as Currency;
                  setField("currency", next);
                  if (!payNow) setPayment((current) => ({ ...current, currency: next }));
                }}
                options={CURRENCIES.map((item) => ({ value: item, label: item }))}
              />
            </ITGrid>
            <ITGrid item xs={6} md={2}>
              <ITInputNumber
                name="walkInRate"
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

        <ITGrid item xs={12}>
          <ITTextarea
            name="walkInNotes"
            label={t("detail.notes")}
            rows={2}
            value={form.notes}
            onChange={(value) => setField("notes", value)}
          />
        </ITGrid>
      </ITGrid>

      <QuotePicker
        prefix="walkInQuote"
        quote={quote}
        loading={quoteLoading}
        error={quoteError}
        choice={form.choice}
        onChoose={(choice) => setField("choice", choice)}
      />

      <ITFlex align="center" justify="between" gap={2} className="mt-4">
        <ITText className="!text-[12.5px] font-semibold text-slate-700">{t("walkIn.companions")}</ITText>
        <ITButton
          size="sm"
          variant="outlined"
          color="primary"
          icon={<FaPlus size={11} />}
          label={t("guests.add")}
          disabled={form.companions.length >= maxCompanions}
          onClick={() =>
            setField("companions", [...form.companions, { fullName: "", document: "", isMinor: false }])
          }
        />
      </ITFlex>
      {form.companions.map((item, index) => (
        <ITFlex key={index} align="end" gap={2} className="mt-2">
          <ITInput
            name={`walkInCompanionName${index}`}
            label={t("guests.fullName")}
            value={item.fullName}
            onChange={(event) => updateCompanion(index, { fullName: event.target.value })}
          />
          <ITInput
            name={`walkInCompanionDocument${index}`}
            label={t("form.document")}
            value={item.document}
            onChange={(event) => updateCompanion(index, { document: event.target.value })}
          />
          <ITCheckbox
            checked={item.isMinor}
            onChange={() => updateCompanion(index, { isMinor: !item.isMinor })}
            label={t("guests.isMinor")}
          />
          <ITButton
            size="sm"
            variant="outlined"
            color="danger"
            icon={<FaTrash size={11} />}
            label={t("guests.remove")}
            onClick={() => setField("companions", form.companions.filter((_, i) => i !== index))}
          />
        </ITFlex>
      ))}

      <ITCheckbox
        checked={payNow}
        onChange={() => {
          if (!payNow) {
            setPayment((current) => ({ ...current, currency, amount: total > 0 ? total : null }));
          }
          setPayNow(!payNow);
        }}
        label={t("walkIn.payNow")}
        className="mt-4"
      />
      {payNow && (
        <ITFlex direction="column" className="mt-3">
          <PaymentFields prefix="walkInPayment" value={payment} onChange={setPayment} />
        </ITFlex>
      )}

      <ITText className="mt-4 !text-[12.5px] font-semibold text-slate-700">
        {t("form.summary", { nights: Math.max(nights, 0), total: moneyIn(total, currency) })}
      </ITText>
      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("walkIn.confirm")}
        busy={busy}
      />
    </ITDialog>
  );
}
