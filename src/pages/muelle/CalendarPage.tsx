import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaCalendarAlt, FaTrash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import {
  muelleV3Api,
  type MuelleCalendarEvent,
  type MuelleCalendarEventInput,
  type MuelleEventType,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDateTime } from "./shared";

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

const monthRange = (base: Date) => {
  const from = new Date(base.getFullYear(), base.getMonth(), 1);
  const to = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { from: iso(from), to: iso(to) };
};

const EMPTY: MuelleCalendarEventInput = {
  title: "",
  type: "event",
  startsAt: "",
  endsAt: "",
  allDay: false,
  location: "",
  description: "",
};

export default function CalendarPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [month, setMonth] = useState(() => new Date());
  const [events, setEvents] = useState<MuelleCalendarEvent[]>([]);
  const [form, setForm] = useState<MuelleCalendarEventInput>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canAdd, setCanAdd] = useState(true);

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

  const byDay = useMemo(() => {
    const groups = new Map<string, MuelleCalendarEvent[]>();
    for (const event of events) {
      const key = event.startsAt.slice(0, 10);
      groups.set(key, [...(groups.get(key) ?? []), event]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [events]);

  const set = (key: keyof MuelleCalendarEventInput) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    setWarning(null);
    try {
      const payload: MuelleCalendarEventInput = {
        ...form,
        title: form.title.trim(),
        location: form.location?.trim() || null,
        description: form.description?.trim() || null,
        allDay: form.allDay === true,
        endsAt: form.endsAt,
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
      setForm(EMPTY);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
      setCanAdd(!errorMessage(err).includes("NOT_ALLOWED"));
    } finally {
      setBusy(false);
    }
  };

  const edit = (event: MuelleCalendarEvent) => {
    setEditingId(event.id);
    setForm({
      title: event.title,
      type: event.type,
      startsAt: event.allDay ? event.startsAt.slice(0, 10) : event.startsAt.slice(0, 16),
      endsAt: event.allDay ? event.endsAt.slice(0, 10) : event.endsAt.slice(0, 16),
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

  const monthLabel = month.toLocaleDateString(i18n.language, { month: "long", year: "numeric" });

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

        <ITFlex justify="between" align="center" gap={3}>
          <ITButton variant="outlined" color="primary" label="‹" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
          <ITText className="text-[15px] font-bold capitalize text-slate-800">{monthLabel}</ITText>
          <ITButton variant="outlined" color="primary" label="›" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
        </ITFlex>

        <PanelCard>
          {byDay.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.calendar.empty")}</ITText>}
          {byDay.map(([day, items]) => (
            <div key={day} className="border-t border-slate-100 py-2 first:border-t-0">
              <ITText className="mb-1 text-[14px] font-bold uppercase text-slate-500">
                {new Date(`${day}T12:00:00`).toLocaleDateString(i18n.language, { weekday: "long", day: "numeric", month: "long" })}
              </ITText>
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
              <label className="flex flex-col gap-1 text-[14px] text-slate-700">
                {t("v3.calendar.type")}
                <select
                  className="rounded-md border border-slate-300 px-2 py-2"
                  value={form.type}
                  onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as MuelleEventType }))}
                >
                  {TYPES.map((type) => (
                    <option key={type} value={type}>{t(`v3.calendar.types.${type}`)}</option>
                  ))}
                </select>
              </label>
              <ITInput name="eventLocation" label={t("v3.calendar.location")} value={form.location ?? ""} onChange={set("location")} />
              <label className="flex items-center gap-2 text-[14px] text-slate-700">
                <input type="checkbox" checked={form.allDay === true} onChange={(event) => setForm((prev) => ({ ...prev, allDay: event.target.checked }))} />
                {t("v3.calendar.allDay")}
              </label>
              <ITInput
                name="eventStart"
                label={t("v3.calendar.starts")}
                placeholder={form.allDay ? "2026-12-20" : "2026-12-20T17:00"}
                value={form.startsAt}
                onChange={set("startsAt")}
              />
              <ITInput
                name="eventEnd"
                label={t("v3.calendar.ends")}
                placeholder={form.allDay ? "2026-12-20" : "2026-12-20T19:00"}
                value={form.endsAt}
                onChange={set("endsAt")}
              />
              <div className="md:col-span-3">
                <ITInput name="eventDescription" label={t("v3.calendar.description")} value={form.description ?? ""} onChange={set("description")} />
              </div>
            </div>
            <ITFlex gap={2} className="mt-3">
              <ITButton
                variant="filled"
                color="primary"
                label={editingId ? t("common:actions.save") : t("v3.calendar.add")}
                disabled={busy || !form.title.trim() || !form.startsAt || !form.endsAt}
                onClick={() => void save()}
              />
              {editingId && (
                <ITButton variant="outlined" color="primary" label={t("common:actions.cancel")} onClick={() => { setEditingId(null); setForm(EMPTY); }} />
              )}
            </ITFlex>
          </PanelCard>
        )}
      </ITFlex>
    </AppPage>
  );
}
