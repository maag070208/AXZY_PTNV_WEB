import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITDialog, ITToast } from "@axzydev/axzy_ui_system";
import { FaBullhorn, FaGlobeAmericas, FaPen, FaPlus, FaRegBell, FaThumbtack, FaTrash, FaUsers } from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import { muelleApi, type MuelleAnnouncement, type MuelleMe } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { ProfileAvatar } from "@shared/ui/profile-avatar";
import { dyn } from "@shared/i18n/dyn";
import { MUELLE_PAGE_CLASS, MuelleSearchBox, errorMessage, formatDate, formatDateTime, localeOf } from "./shared";

interface FormState {
  title: string;
  body: string;
  pinned: boolean;
  departmentId: string;
}

type Filter = "all" | "pinned" | "hotel" | "mine";
type Group = "today" | "week" | "older";

const EMPTY_FORM: FormState = { title: "", body: "", pinned: false, departmentId: "" };
const TITLE_MAX = 160;
const BODY_MAX = 5000;
const LONG_BODY = 280;
const DAY = 24 * 60 * 60 * 1000;

const isNew = (row: MuelleAnnouncement) => Date.now() - new Date(row.createdAt).getTime() < 7 * DAY;

const groupOf = (row: MuelleAnnouncement): Group => {
  const created = new Date(row.createdAt);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (created >= today) return "today";
  return Date.now() - created.getTime() < 7 * DAY ? "week" : "older";
};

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

  const pinned = visible.filter((row) => row.pinned);
  const feed = filter === "pinned" ? [] : visible.filter((row) => !row.pinned);
  const groups = (["today", "week", "older"] as Group[])
    .map((group) => ({ group, items: feed.filter((row) => groupOf(row) === group) }))
    .filter((entry) => entry.items.length > 0);

  const stats = {
    total: rows.length,
    week: rows.filter(isNew).length,
    pinned: rows.filter((row) => row.pinned).length,
  };

  const FILTERS: Filter[] = ["all", "pinned", "hotel", ...(myDepartment ? (["mine"] as Filter[]) : [])];

  const renderCard = (row: MuelleAnnouncement, highlight = false) => {
    const long = row.body.length > LONG_BODY;
    const open = expanded.has(row.id);
    const forAll = row.departmentId === null;
    return (
      <article
        key={row.id}
        className={`group relative overflow-hidden rounded-2xl border bg-white p-5 transition hover:shadow-md ${
          highlight ? "border-amber-200! bg-[linear-gradient(180deg,#fffaf0,white_60%)]" : "border-slate-200!"
        }`}
      >
        <span
          className={`absolute inset-y-0 left-0 w-1 ${highlight ? "bg-amber-400" : forAll ? "bg-[#152b4a]" : "bg-[#5fb4bf]"}`}
          aria-hidden
        />
        <div className="flex items-start gap-3">
          <ProfileAvatar name={row.authorName} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-700">{row.authorName}</span>
              <span className="text-slate-400" title={formatDateTime(row.createdAt, i18n.language)}>
                · {relativeTime(row.createdAt, i18n.language)}
              </span>
              {row.updatedAt !== row.createdAt && (
                <span className="text-slate-400">
                  · {t("announcements.updated", { date: formatDate(row.updatedAt, i18n.language) })}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  forAll ? "bg-[#152b4a]/10 text-[#152b4a]" : "bg-[#5fb4bf]/15 text-[#1f5a73]"
                }`}
              >
                {forAll ? <FaGlobeAmericas size={9} /> : <FaUsers size={9} />}
                {row.departmentName ?? t("home.allHotel")}
              </span>
              {row.pinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                  <FaThumbtack size={9} /> {t("home.pinned")}
                </span>
              )}
              {isNew(row) && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                  {t("announcements.newBadge")}
                </span>
              )}
            </div>
            <h3 className="mt-2 text-[17px]! font-bold leading-snug text-slate-900!">{row.title}</h3>
            <p className={`mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed text-slate-600 ${long && !open ? "line-clamp-4" : ""}`}>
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
                className="mt-1 cursor-pointer bg-transparent! p-0 text-[12px] font-semibold text-[#1f5a73]! hover:underline"
              >
                {open ? t("announcements.showLess") : t("announcements.showMore")}
              </button>
            )}
          </div>
          {(row.canEdit || row.canDelete) && (
            <div className="flex shrink-0 gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              {row.canEdit && (
                <IconAction
                  label={row.pinned ? t("announcements.unpin") : t("announcements.pin")}
                  active={row.pinned}
                  onClick={() => void togglePin(row)}
                >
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
            <MuelleSearchBox
              name="muelleAnnouncementSearch"
              value={query}
              placeholder={t("announcements.search")}
              onChange={setQuery}
            />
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

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex flex-col gap-6">
            {loading && <p className="text-[13px] text-slate-400">{t("common:actions.loading")}</p>}

            {!loading && visible.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300! bg-white px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#5fb4bf]/15 text-[#1f5a73]">
                  <FaBullhorn size={18} />
                </span>
                <p className="text-[14px] font-semibold text-slate-700">
                  {rows.length === 0 ? t("announcements.empty") : t("announcements.noMatch")}
                </p>
                {canPublish && rows.length === 0 && (
                  <button
                    type="button"
                    onClick={openNew}
                    className="cursor-pointer rounded-xl bg-[#152b4a]! px-4 py-2 text-[13px] font-bold text-white!"
                  >
                    {t("announcements.publishFirst")}
                  </button>
                )}
              </div>
            )}

            {pinned.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="flex items-center gap-2 text-[12px]! font-bold uppercase tracking-[0.12em] text-amber-700!">
                  <FaThumbtack size={11} /> {t("announcements.pinnedSection")}
                </h2>
                {pinned.map((row) => renderCard(row, true))}
              </section>
            )}

            {groups.map(({ group, items }) => (
              <section key={group} className="flex flex-col gap-3">
                <h2 className="text-[12px]! font-bold uppercase tracking-[0.12em] text-slate-500!">
                  {tr(`announcements.groups.${group}`)}
                </h2>
                {items.map((row) => renderCard(row))}
              </section>
            ))}
          </div>

          {/* Resumen y áreas: un clic en un área filtra el muro. */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200! bg-white p-4 text-center">
              {(
                [
                  ["total", stats.total],
                  ["week", stats.week],
                  ["pinned", stats.pinned],
                ] as const
              ).map(([key, value]) => (
                <div key={key}>
                  <p className="text-[22px] font-bold leading-none text-slate-900">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">{tr(`announcements.stats.${key}`)}</p>
                </div>
              ))}
            </div>

            {areas.length > 0 && (
              <div className="rounded-2xl border border-slate-200! bg-white p-4">
                <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">
                  {t("announcements.byArea")}
                </p>
                <div className="flex flex-col">
                  {areas.map(([name, count]) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={area === name}
                      onClick={() => setArea(area === name ? null : name)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] ${
                        area === name ? "bg-[#152b4a]! text-white!" : "bg-transparent! text-slate-700! hover:bg-slate-50!"
                      }`}
                    >
                      <span className="truncate">{name}</span>
                      <span className={`text-[12px] font-bold ${area === name ? "text-white/80" : "text-slate-400"}`}>{count}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canPublish && (
              <div className="rounded-2xl bg-[#173f52] p-4 text-white">
                <p className="text-[14px] font-bold">{t("announcements.tipTitle")}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-white/75">
                  {canPublishAll ? t("announcements.tipAll") : t("announcements.tipArea")}
                </p>
              </div>
            )}
          </aside>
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
  active = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg! border transition ${
        danger
          ? "border-slate-200! bg-white! text-slate-400! hover:border-rose-200! hover:bg-rose-50! hover:text-rose-600!"
          : active
            ? "border-amber-200! bg-amber-50! text-amber-600!"
            : "border-slate-200! bg-white! text-slate-500! hover:bg-slate-50! hover:text-slate-800!"
      }`}
    >
      {children}
    </button>
  );
}
