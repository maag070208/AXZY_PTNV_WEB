import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITDialog, ITToast } from "@axzydev/axzy_ui_system";
import { FaBullhorn, FaPen, FaPlus, FaRegBell, FaThumbtack, FaTrash } from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import { muelleApi, type MuelleAnnouncement, type MuelleMe } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { dyn } from "@shared/i18n/dyn";
import { MUELLE_PAGE_CLASS, MuelleSearchBox, errorMessage, formatDate, formatDateTime, localeOf } from "./shared";

interface FormState {
  title: string;
  body: string;
  pinned: boolean;
  departmentId: string;
}

type Filter = "all" | "pinned" | "hotel" | "mine";

const EMPTY_FORM: FormState = { title: "", body: "", pinned: false, departmentId: "" };
const TITLE_MAX = 160;
const BODY_MAX = 5000;
const LONG_BODY = 280;
const DAY = 24 * 60 * 60 * 1000;

/** Color fijo por área para el renglón superior de cada aviso (como en el diseño). */
const AREA_COLORS = ["#2a8a8f", "#7048a8", "#3b5bdb", "#2f7d4f", "#b4405a", "#c77d16", "#1f5a73", "#8a5a2b"];
const areaColor = (name: string | null): string => {
  if (!name) return "#152b4a";
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AREA_COLORS[hash % AREA_COLORS.length];
};

const isNew = (row: MuelleAnnouncement) => Date.now() - new Date(row.createdAt).getTime() < 7 * DAY;

/** "hace 3 h", "ayer", "hace 5 días"; después de un mes, la fecha. */
const relativeTime = (value: string, language: string): string => {
  const diff = new Date(value).getTime() - Date.now();
  const rtf = new Intl.RelativeTimeFormat(localeOf(language), { numeric: "auto" });
  const minutes = Math.round(diff / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  return formatDate(value, language);
};

export default function AnnouncementsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [rows, setRows] = useState<MuelleAnnouncement[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MuelleAnnouncement | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [area, setArea] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [params, setParams] = useSearchParams();

  const load = () => {
    setError(null);
    Promise.all([muelleApi.announcements(), muelleApi.me()])
      .then(([list, person]) => {
        setRows(list);
        setMe(person);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    departmentsApi
      .list()
      .then((list) => setDepartments(list.filter((d) => d.active).map((d) => ({ id: d.id, name: d.name }))))
      .catch(() => undefined);
  }, []);

  const canPublish = me?.permissions.canPublishArea ?? false;
  const canPublishAll = me?.permissions.canPublishAll ?? false;
  const myDepartment = me?.person.departmentId ?? null;

  const departmentOptions = useMemo(() => {
    const options = departments.map((d) => ({ value: d.id, label: d.name }));
    if (canPublishAll) return [{ value: "", label: t("announcements.form.allHotel") }, ...options];
    if (myDepartment) {
      const own = options.filter((option) => option.value === myDepartment);
      return own.length > 0 ? own : options;
    }
    return options;
  }, [departments, canPublishAll, myDepartment, t]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, departmentId: canPublishAll ? "" : myDepartment ?? "" });
  };

  // "Publicar aviso" del portal llega con ?new=1: abre el formulario una vez
  // que se sabe si la persona puede publicar.
  useEffect(() => {
    if (!me || params.get("new") !== "1") return;
    setParams({}, { replace: true });
    if (canPublish) openNew();
    // Solo reacciona a la llegada con ?new=1 y a cargar la persona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const openEdit = (row: MuelleAnnouncement) => {
    setEditingId(row.id);
    setForm({ title: row.title, body: row.body, pinned: row.pinned, departmentId: row.departmentId ?? "" });
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: form.title.trim(),
        body: form.body.trim(),
        pinned: form.pinned,
        departmentId: form.departmentId || null,
      };
      if (editingId) await muelleApi.updateAnnouncement(editingId, payload);
      else await muelleApi.createAnnouncement(payload);
      setForm(null);
      setEditingId(null);
      setToast(t("announcements.saved"));
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (row: MuelleAnnouncement) => {
    try {
      const updated = await muelleApi.updateAnnouncement(row.id, { pinned: !row.pinned });
      setRows((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setToast(updated.pinned ? t("announcements.pinnedNow") : t("announcements.unpinnedNow"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await muelleApi.deleteAnnouncement(toDelete.id);
      setToDelete(null);
      setToast(t("announcements.deleted"));
      load();
    } catch (err) {
      setError(errorMessage(err));
      setToDelete(null);
    }
  };

  const areas = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) if (row.departmentName) counts.set(row.departmentName, (counts.get(row.departmentName) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (filter === "pinned" && !row.pinned) return false;
        if (filter === "hotel" && row.departmentId !== null) return false;
        if (filter === "mine" && (row.departmentId === null || row.departmentId !== myDepartment)) return false;
        if (area && row.departmentName !== area) return false;
        if (!q) return true;
        return [row.title, row.body, row.authorName, row.departmentName ?? ""].some((value) =>
          value.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [rows, filter, area, query, myDepartment]);

  // Como en el diseño: fijados primero, luego del más nuevo al más viejo.
  const ordered = [...visible.filter((row) => row.pinned), ...visible.filter((row) => !row.pinned)];
  const FILTERS: Filter[] = ["all", "pinned", "hotel", ...(myDepartment ? (["mine"] as Filter[]) : [])];

  const renderCard = (row: MuelleAnnouncement) => {
    const long = row.body.length > LONG_BODY;
    const open = expanded.has(row.id);
    const audience = row.departmentName ?? t("home.allHotel");
    const color = row.pinned ? "#b7791f" : areaColor(row.departmentName);
    return (
      <article
        key={row.id}
        className={`group rounded-xl border px-5 py-4 ${
          row.pinned ? "border-[#f0d9b5]! bg-[#fdf6ea]" : "border-slate-200! bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em]" style={{ color }}>
            {row.pinned ? `${t("home.pinned")} · ${audience}` : audience}
            {isNew(row) && <span className="ml-2 font-semibold normal-case tracking-normal text-slate-400">· {t("announcements.newBadge")}</span>}
          </p>
          {(row.canEdit || row.canDelete) && (
            <div className="-mr-2 -mt-1 flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              {row.canEdit && (
                <IconAction label={row.pinned ? t("announcements.unpin") : t("announcements.pin")} onClick={() => void togglePin(row)}>
                  <FaThumbtack size={11} />
                </IconAction>
              )}
              {row.canEdit && (
                <IconAction label={t("common:actions.edit")} onClick={() => openEdit(row)}>
                  <FaPen size={11} />
                </IconAction>
              )}
              {row.canDelete && (
                <IconAction label={t("common:actions.delete")} danger onClick={() => setToDelete(row)}>
                  <FaTrash size={11} />
                </IconAction>
              )}
            </div>
          )}
        </div>
        <h3 className="mt-1 text-[15px]! font-bold leading-snug text-slate-900!">{row.title}</h3>
        <p className={`mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-600 ${long && !open ? "line-clamp-3" : ""}`}>
          {row.body}
        </p>
        {long && (
          <button
            type="button"
            onClick={() =>
              setExpanded((current) => {
                const next = new Set(current);
                if (next.has(row.id)) next.delete(row.id);
                else next.add(row.id);
                return next;
              })
            }
            className="mt-0.5 cursor-pointer bg-transparent! p-0 text-[12px] font-semibold text-[#1f5a73]! hover:underline"
          >
            {open ? t("announcements.showLess") : t("announcements.showMore")}
          </button>
        )}
        <p className="mt-2 text-[11px] text-slate-400" title={formatDateTime(row.createdAt, i18n.language)}>
          {row.authorName} · {relativeTime(row.createdAt, i18n.language)}
          {row.updatedAt !== row.createdAt
            ? ` · ${t("announcements.updated", { date: formatDate(row.updatedAt, i18n.language) })}`
            : ""}
        </p>
      </article>
    );
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("announcements.title")}
      description={t("announcements.description")}
      icon={<FaRegBell size={20} />}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist">
            {FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={filter === option}
                onClick={() => setFilter(option)}
                className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                  filter === option
                    ? "bg-[#152b4a]! text-white!"
                    : "border border-slate-200! bg-white! text-slate-700! hover:bg-slate-50!"
                }`}
              >
                {tr(`announcements.filters.${option}`)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MuelleSearchBox name="muelleAnnouncementSearch" value={query} placeholder={t("announcements.search")} onChange={setQuery} />
            {canPublish && (
              <button
                type="button"
                onClick={openNew}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#152b4a]! px-4 py-2.5 text-[13px] font-bold text-white! hover:opacity-90"
              >
                <FaPlus size={10} /> {t("announcements.new")}
              </button>
            )}
          </div>
        </div>

        {loading && <p className="text-[13px] text-slate-400">{t("common:actions.loading")}</p>}

        {!loading && ordered.length === 0 && (
          <div className="rounded-xl border border-slate-200! bg-white px-5 py-10 text-center">
            <p className="text-[13px] text-slate-500">
              {rows.length === 0 ? t("announcements.empty") : t("announcements.noMatch")}
            </p>
            {canPublish && rows.length === 0 && (
              <button
                type="button"
                onClick={openNew}
                className="mt-3 cursor-pointer rounded-xl bg-[#152b4a]! px-4 py-2 text-[13px] font-bold text-white!"
              >
                {t("announcements.publishFirst")}
              </button>
            )}
          </div>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex flex-col gap-2.5">{ordered.map((row) => renderCard(row))}</div>

          {/* Áreas con avisos: un clic filtra la lista. */}
          {areas.length > 0 && (
            <aside className="rounded-xl border border-slate-200! bg-white px-4 py-3.5 lg:sticky lg:top-4">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[13px] font-bold text-slate-900">{t("announcements.byArea")}</p>
                {area && (
                  <button
                    type="button"
                    onClick={() => setArea(null)}
                    className="cursor-pointer bg-transparent! p-0 text-[12px] font-semibold text-[#1f5a73]!"
                  >
                    {t("announcements.filters.all")}
                  </button>
                )}
              </div>
              {areas.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={area === name}
                  onClick={() => setArea(area === name ? null : name)}
                  className={`flex w-full cursor-pointer items-center gap-2 border-t border-slate-100! py-2 text-left text-[12.5px] first-of-type:border-t-0 ${
                    area === name ? "bg-transparent! font-bold text-slate-900!" : "bg-transparent! text-slate-600! hover:text-slate-900!"
                  }`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: areaColor(name) }} aria-hidden />
                  <span className="flex-1 truncate">{name}</span>
                  <span className="text-[11px] text-slate-400">{count}</span>
                </button>
              ))}
            </aside>
          )}
        </div>
      </div>

      <ITDialog
        isOpen={form !== null}
        onClose={() => !saving && setForm(null)}
        title={editingId ? t("announcements.edit") : t("announcements.new")}
        className="max-w-3xl"
      >
        {form && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="flex justify-between text-[11px] font-semibold text-slate-500">
                  {t("announcements.form.title")}
                  <span>{form.title.length}/{TITLE_MAX}</span>
                </span>
                <input
                  name="muelleAnnouncementTitle"
                  value={form.title}
                  maxLength={TITLE_MAX}
                  autoFocus
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="rounded-xl border border-slate-200! bg-white! px-3 py-2.5 text-[14px] font-semibold text-slate-900 outline-none focus:border-[#1f5a73]!"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-500">{t("announcements.form.audience")}</span>
                <select
                  name="muelleAnnouncementDepartment"
                  value={form.departmentId}
                  disabled={!canPublishAll}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className="rounded-xl border border-slate-200! bg-white! px-3 py-2.5 text-[13px] text-slate-800 disabled:bg-slate-50!"
                >
                  {departmentOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="flex justify-between text-[11px] font-semibold text-slate-500">
                  {t("announcements.form.body")}
                  <span>{form.body.length}/{BODY_MAX}</span>
                </span>
                <textarea
                  name="muelleAnnouncementBody"
                  value={form.body}
                  rows={8}
                  maxLength={BODY_MAX}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="resize-y rounded-xl border border-slate-200! bg-white! px-3 py-2.5 text-[14px] leading-relaxed text-slate-800 outline-none focus:border-[#1f5a73]!"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-amber-200! bg-amber-50 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                />
                <span>
                  <span className="block text-[13px] font-semibold text-amber-900">{t("announcements.form.pinned")}</span>
                  <span className="block text-[11px] text-amber-800/80">{t("announcements.form.pinnedHint")}</span>
                </span>
              </label>
            </div>

            {/* Vista previa: así lo verá el personal. */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-slate-500">{t("announcements.form.preview")}</span>
              <div className="rounded-2xl border border-slate-200! bg-slate-50 p-4">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    form.departmentId ? "bg-[#5fb4bf]/15 text-[#1f5a73]" : "bg-[#152b4a]/10 text-[#152b4a]"
                  }`}
                >
                  {departmentOptions.find((option) => option.value === form.departmentId)?.label ?? t("home.allHotel")}
                </span>
                <p className="mt-2 text-[15px] font-bold leading-snug text-slate-900">
                  {form.title.trim() || t("announcements.form.previewTitle")}
                </p>
                <p className="mt-1 line-clamp-[10] whitespace-pre-wrap text-[13px] leading-relaxed text-slate-600">
                  {form.body.trim() || t("announcements.form.previewBody")}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 md:col-span-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setForm(null)}
                className="cursor-pointer rounded-xl border border-slate-200! bg-white! px-4 py-2.5 text-[13px] font-semibold text-slate-700!"
              >
                {t("common:actions.cancel")}
              </button>
              <button
                type="button"
                disabled={saving || !form.title.trim() || !form.body.trim()}
                onClick={() => void save()}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#152b4a]! px-5 py-2.5 text-[13px] font-bold text-white! disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FaBullhorn size={11} />
                {saving
                  ? t("common:actions.saving")
                  : editingId
                    ? t("announcements.form.update")
                    : t("announcements.form.publish")}
              </button>
            </div>
          </div>
        )}
      </ITDialog>

      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void remove()}
        title={t("announcements.deleteTitle")}
        message={t("announcements.deleteHint", { title: toDelete?.title ?? "" })}
        confirmLabel={t("common:actions.delete")}
        cancelLabel={t("common:actions.cancel")}
        variant="danger"
      />

      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
    </AppPage>
  );
}

function IconAction({
  label,
  onClick,
  children,
  danger = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md! bg-transparent! transition ${
        danger ? "text-slate-400! hover:bg-rose-50! hover:text-rose-600!" : "text-slate-400! hover:bg-black/5! hover:text-slate-800!"
      }`}
    >
      {children}
    </button>
  );
}
