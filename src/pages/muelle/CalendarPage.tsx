import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaCalendarAlt, FaTrash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import {
  canAddCalendarEvent,
  muelleApi,
  muelleV3Api,
  type MuelleCalendarEvent,
  type MuelleCalendarEventInput,
  type MuelleEventType,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { FIELD_INPUT, FIELD_LABEL, MUELLE_PAGE_CLASS, errorMessage, formatDateTime, localDay, localTime } from "./shared";

const TYPES: MuelleEventType[] = ["event", "group", "training", "meeting", "maintenance", "other"];

/** Color por tipo (v3: cada tipo con su color). */
const TYPE_CLASS: Record<MuelleEventType, string> = {
  event: "bg-sky-50 text-sky-800 border-sky-200",
  group: "bg-rose-50 text-rose-800 border-rose-200",
  training: "bg-emerald-50 text-emerald-800 border-emerald-200",
  meeting: "bg-amber-50 text-amber-800 border-amber-200",
  maintenance: "bg-slate-100 text-slate-700 border-slate-300",
  other: "bg-violet-50 text-violet-800 border-violet-200",
};

const monthRange = (base: Date) => ({
  from: localDay(new Date(base.getFullYear(), base.getMonth(), 1)),
  to: localDay(new Date(base.getFullYear(), base.getMonth() + 1, 0)),
});

/** Celdas del mes de lunes a domingo; `null` = hueco de otro mes. */
const monthCells = (base: Date): (Date | null)[] => {
  const year = base.getFullYear();
  const month = base.getMonth();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(new Date(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
};

/** ¿El evento toca ese día? Un grupo de tres días sale en los tres. */
const isOnDay = (event: MuelleCalendarEvent, day: string) =>
  localDay(new Date(event.startsAt)) <= day && localDay(new Date(event.endsAt)) >= day;

interface EventForm {
  title: string;
  type: MuelleEventType;
  startDay: string;
  startTime: string;
  endDay: string;
  endTime: string;
  allDay: boolean;
  location: string;
  description: string;
}

const emptyForm = (day = localDay(new Date())): EventForm => ({
  title: "",
  type: "event",
  startDay: day,
  startTime: "10:00",
  endDay: day,
  endTime: "11:00",
  allDay: false,
  location: "",
  description: "",
});

export default function CalendarPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [month, setMonth] = useState(() => new Date());
  const [events, setEvents] = useState<MuelleCalendarEvent[]>([]);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canAdd, setCanAdd] = useState(false);
  /** Día elegido en la cuadrícula; `null` = todo el mes. */
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    muelleApi
      .me()
      .then((me) => setCanAdd(canAddCalendarEvent(me.roles)))
      .catch(() => setCanAdd(false));
  }, []);

  const load = () => {
    const { from, to } = monthRange(month);
    return muelleV3Api
      .events(from, to)
      .then(setEvents)
      .catch((err) => setError(errorMessage(err)));
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const cells = useMemo(() => monthCells(month), [month]);
  const byDay = useMemo(() => {
    if (selectedDay) {
      const items = events.filter((event) => isOnDay(event, selectedDay));
      return items.length > 0 ? [[selectedDay, items] as const] : [];
    }
    const groups = new Map<string, MuelleCalendarEvent[]>();
    for (const event of events) {
      const key = localDay(new Date(event.startsAt));
      groups.set(key, [...(groups.get(key) ?? []), event]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [events, selectedDay]);

  const set = (key: "title" | "location" | "description" | "startTime" | "endDay" | "endTime") => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  /** El último día acompaña al primero, salvo que el evento ya dure varios días. */
  const setStartDay = (day: string) =>
    setForm((prev) => ({ ...prev, startDay: day, endDay: prev.endDay === prev.startDay || prev.endDay < day ? day : prev.endDay }));

  const pickDay = (day: string) => {
    setSelectedDay((prev) => (prev === day ? null : day));
    if (!editingId) setStartDay(day);
  };

  const goToMonth = (offset: number) => {
    setSelectedDay(null);
    setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  };

  const save = async () => {
    setError(null);
    setWarning(null);
    const startsAt = form.allDay ? form.startDay : `${form.startDay}T${form.startTime}`;
    const endsAt = form.allDay ? form.endDay : `${form.endDay}T${form.endTime}`;
    if (endsAt < startsAt) {
      setError(t("v3.calendar.endBeforeStart"));
      return;
    }
    setBusy(true);
    try {
      const payload: MuelleCalendarEventInput = {
        title: form.title.trim(),
        type: form.type,
        startsAt,
        endsAt,
        allDay: form.allDay,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
      };
      const saved = editingId
        ? await muelleV3Api.updateEvent(editingId, payload)
        : await muelleV3Api.createEvent(payload);
      if (saved.overlaps.length > 0) {
        setWarning(
          t("v3.calendar.overlapWarning", {
            count: saved.overlaps.length,
            titles: saved.overlaps.map((item) => item.title).join(", "),
          })
        );
      }
      setForm(emptyForm(selectedDay ?? undefined));
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const edit = (event: MuelleCalendarEvent) => {
    const startsAt = new Date(event.startsAt);
    const endsAt = new Date(event.endsAt);
    setEditingId(event.id);
    setForm({
      title: event.title,
      type: event.type,
      startDay: localDay(startsAt),
      startTime: event.allDay ? "10:00" : localTime(startsAt),
      endDay: localDay(endsAt),
      endTime: event.allDay ? "11:00" : localTime(endsAt),
      allDay: event.allDay,
      location: event.location ?? "",
      description: event.description ?? "",
    });
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await muelleV3Api.removeEvent(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const rawMonth = month.toLocaleDateString(i18n.language, { month: "long", year: "numeric" });
  const monthLabel = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  const longDay = (day: string) =>
    new Date(`${day}T12:00:00`).toLocaleDateString(i18n.language, { weekday: "long", day: "numeric", month: "long" });
  // 1 de enero de 2024 fue lunes: de ahí salen los nombres de lunes a domingo.
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(i18n.language, { weekday: "short" }).replace(".", ""),
  );
  const today = localDay(new Date());

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.calendar.title")}
      description={t("v3.calendar.description")}
      icon={<FaCalendarAlt size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        {warning && (
          <ITAlert variant="warning" dismissible onDismiss={() => setWarning(null)}>
            {warning}
          </ITAlert>
        )}

        <PanelCard>
          <ITFlex justify="between" align="center" gap={3} className="mb-3">
            <ITButton variant="outlined" color="primary" label="‹" ariaLabel={t("v3.calendar.previousMonth")} onClick={() => goToMonth(-1)} />
            <ITText as="h2" className="!text-[18px] font-bold text-slate-800">{monthLabel}</ITText>
            <ITButton variant="outlined" color="primary" label="›" ariaLabel={t("v3.calendar.nextMonth")} onClick={() => goToMonth(1)} />
          </ITFlex>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {weekdays.map((name) => (
              <span key={name} className="px-1 py-1 text-center text-[14px] font-semibold capitalize text-slate-600 sm:text-left">
                {name}
              </span>
            ))}
            {cells.map((date, index) => {
              if (!date) return <span key={`gap-${index}`} aria-hidden />;
              const day = localDay(date);
              const items = events.filter((event) => isOnDay(event, day));
              const label = [longDay(day), items.length > 0 ? t("v3.calendar.dayCount", { count: items.length }) : null]
                .filter(Boolean)
                .join(", ");
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={label}
                  aria-pressed={selectedDay === day}
                  onClick={() => pickDay(day)}
                  className={`flex min-h-[52px] min-w-0 cursor-pointer flex-col items-center gap-1 overflow-hidden rounded-lg border-2 p-1.5 text-left sm:min-h-[88px] sm:items-stretch ${
                    selectedDay === day ? "border-[#1f5a73] bg-sky-50" : day === today ? "border-[#1f5a73]/40 bg-white" : "border-slate-100 bg-white"
                  }`}
                >
                  <span className={`text-[15px] font-bold ${day === today ? "text-[#1f5a73]" : "text-slate-800"}`}>{date.getDate()}</span>
                  {items.length > 0 && <span aria-hidden className="h-2 w-2 rounded-full bg-[#1f5a73] sm:hidden" />}
                  {items.slice(0, 2).map((event) => (
                    <span key={event.id} className={`hidden truncate rounded border px-1 text-[14px] font-semibold leading-snug sm:block ${TYPE_CLASS[event.type]}`}>
                      {event.title}
                    </span>
                  ))}
                  {items.length > 2 && <span className="hidden text-[14px] text-slate-600 sm:block">+{items.length - 2}</span>}
                </button>
              );
            })}
          </div>
        </PanelCard>

        <PanelCard
          title={selectedDay ? longDay(selectedDay) : t("v3.calendar.monthEvents")}
          actions={
            selectedDay ? (
              <ITButton variant="text" color="primary" size="sm" label={t("v3.calendar.showMonth")} onClick={() => setSelectedDay(null)} />
            ) : undefined
          }
        >
          {byDay.length === 0 && (
            <ITText className="text-[14px] text-slate-500">{selectedDay ? t("v3.calendar.emptyDay") : t("v3.calendar.empty")}</ITText>
          )}
          {byDay.map(([day, items]) => (
            <div key={day} className="border-t border-slate-100 py-2 first:border-t-0">
              {!selectedDay && (
                <ITText className="mb-1 text-[14px] font-bold text-slate-600">{longDay(day)}</ITText>
              )}
              <ul className="space-y-2">
                {items.map((event) => (
                  <li key={event.id} className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border p-2 ${TYPE_CLASS[event.type]}`}>
                    <div>
                      <div className="font-semibold">
                        {event.title}
                        <span className="ml-2 text-[14px] font-normal">{t(`v3.calendar.types.${event.type}`)}</span>
                      </div>
                      <div className="text-[14px]">
                        {event.allDay ? t("v3.calendar.allDay") : `${formatDateTime(event.startsAt, i18n.language)} – ${formatDateTime(event.endsAt, i18n.language)}`}
                        {event.location && ` · ${event.location}`}
                        {event.departmentName && ` · ${event.departmentName}`}
                      </div>
                      <div className="text-[14px] opacity-80">{t("v3.calendar.addedBy", { name: event.authorName })}</div>
                      {event.overlaps.length > 0 && (
                        <div className="mt-1 text-[14px] font-semibold text-rose-700">
                          {t("v3.calendar.overlapsWith", { titles: event.overlaps.map((o) => o.title).join(", ") })}
                        </div>
                      )}
                    </div>
                    {event.canEdit && (
                      <ITFlex gap={2}>
                        <ITButton variant="outlined" color="primary" label={t("common:actions.edit")} onClick={() => edit(event)} />
                        <ITButton variant="outlined" color="danger" icon={<FaTrash size={10} />} label={t("common:actions.delete")} onClick={() => void remove(event.id)} />
                      </ITFlex>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </PanelCard>

        {canAdd && (
          <PanelCard>
            <ITText className="mb-3 text-[14px] font-bold text-slate-800">
              {editingId ? t("v3.calendar.edit") : t("v3.calendar.add")}
            </ITText>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <ITInput name="eventTitle" label={t("v3.calendar.fieldTitle")} value={form.title} onChange={set("title")} />
              <label className={FIELD_LABEL}>
                {t("v3.calendar.type")}
                <select
                  className={FIELD_INPUT}
                  value={form.type}
                  onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as MuelleEventType }))}
                >
                  {TYPES.map((type) => (
                    <option key={type} value={type}>{t(`v3.calendar.types.${type}`)}</option>
                  ))}
                </select>
              </label>
              <ITInput name="eventLocation" label={t("v3.calendar.location")} value={form.location} onChange={set("location")} />
              <label className="flex items-center gap-2 text-[14px] text-slate-700">
                <input type="checkbox" checked={form.allDay} onChange={(event) => setForm((prev) => ({ ...prev, allDay: event.target.checked }))} />
                {t("v3.calendar.allDay")}
              </label>
              <label className={FIELD_LABEL}>
                {t("v3.calendar.startDay")}
                <input type="date" name="eventStartDay" className={FIELD_INPUT} value={form.startDay} onChange={(event) => setStartDay(event.target.value)} />
              </label>
              {!form.allDay && (
              <label className={FIELD_LABEL}>
                {t("v3.calendar.startTime")}
                <input type="time" name="eventStartTime" className={FIELD_INPUT} value={form.startTime} onChange={set("startTime")} />
              </label>
              )}
              <label className={FIELD_LABEL}>
                {t("v3.calendar.endDay")}
                <input type="date" name="eventEndDay" className={FIELD_INPUT} min={form.startDay} value={form.endDay} onChange={set("endDay")} />
              </label>
              {!form.allDay && (
              <label className={FIELD_LABEL}>
                {t("v3.calendar.endTime")}
                <input type="time" name="eventEndTime" className={FIELD_INPUT} value={form.endTime} onChange={set("endTime")} />
              </label>
              )}
              <div className="md:col-span-3">
                <ITInput name="eventDescription" label={t("v3.calendar.fieldDescription")} value={form.description} onChange={set("description")} />
              </div>
            </div>
            <ITFlex gap={2} className="mt-3">
              <ITButton
                variant="filled"
                color="primary"
                label={editingId ? t("common:actions.save") : t("v3.calendar.add")}
                disabled={busy || !form.title.trim() || !form.startDay || !form.endDay || (!form.allDay && (!form.startTime || !form.endTime))}
                onClick={() => void save()}
              />
              {editingId && (
                <ITButton variant="outlined" color="primary" label={t("common:actions.cancel")} onClick={() => { setEditingId(null); setForm(emptyForm(selectedDay ?? undefined)); }} />
              )}
            </ITFlex>
          </PanelCard>
        )}
      </ITFlex>
    </AppPage>
  );
}
