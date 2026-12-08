import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITDialog, ITToast } from "@axzydev/axzy_ui_system";
import { FaBullhorn, FaImage, FaChevronLeft, FaChevronRight, FaPen, FaPlus, FaRegBell, FaThumbtack, FaTrash } from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import {
  muelleApi,
  fileToBase64,
  type MuelleAnnouncement,
  type MuelleAnnouncementImage,
  type MuelleAnnouncementImageInput,
  resolveImageUrl,
  type MuelleAnnouncementPage,
  type MuelleAnnouncementScope,
  type MuelleMe,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { dyn } from "@shared/i18n/dyn";
import {
  ANNOUNCEMENT_IMAGE_MAX_BYTES,
  ANNOUNCEMENT_IMAGE_MIMES,
  AnnouncementImage,
  MUELLE_PAGE_CLASS, MuelleSearchBox, errorMessage, formatDate, formatDateTime, localeOf,
} from "./shared";

interface FormState {
  title: string;
  body: string;
  pinned: boolean;
  departmentId: string;
  /** Imagen nueva elegida (aún sin enviar). */
  newImage: PickedImage | null;
  /** Imagen que ya tiene el aviso al editar. */
  currentImage: MuelleAnnouncementImage | null;
  /** Se pidió quitar la imagen actual. */
  removeImage: boolean;
}

interface PickedImage {
  file: File;
  previewUrl: string;
  width: number | null;
  height: number | null;
}

const EMPTY_FORM: FormState = {
  title: "",
  body: "",
  pinned: false,
  departmentId: "",
  newImage: null,
  currentImage: null,
  removeImage: false,
};

/** Ancho y alto reales de la imagen (null si el navegador no la puede leer). */
const readImageSize = (url: string): Promise<{ width: number | null; height: number | null }> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || null, height: img.naturalHeight || null });
    img.onerror = () => resolve({ width: null, height: null });
    img.src = url;
  });
const TITLE_MAX = 160;
const BODY_MAX = 5000;
const PAGE_SIZE = 20;
const DAY = 24 * 60 * 60 * 1000;

/** Color fijo por área para el renglón de cada aviso (como en el diseño). */
const AREA_COLORS = ["#2a8a8f", "#7048a8", "#3b5bdb", "#2f7d4f", "#b4405a", "#c77d16", "#1f5a73", "#8a5a2b"];
const areaColor = (name: string | null): string => {
  if (!name) return "#152b4a";
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AREA_COLORS[hash % AREA_COLORS.length];
};

const isNew = (row: MuelleAnnouncement) => Date.now() - new Date(row.createdAt).getTime() < 7 * DAY;

/** Fecha corta para la lista: hora si es de hoy, "ayer", o día y mes. */
const shortDate = (value: string, language: string): string => {
  const date = new Date(value);
  const today = new Date();
  const locale = localeOf(language);
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  }
  const yesterday = new Date(today.getTime() - DAY);
  if (date.toDateString() === yesterday.toDateString()) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-1, "day");
  }
  return date.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
  });
};

/** Espera a que dejen de escribir antes de buscar en el servidor. */
function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function AnnouncementsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [data, setData] = useState<MuelleAnnouncementPage | null>(null);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MuelleAnnouncement | null>(null);
  const [scope, setScope] = useState<MuelleAnnouncementScope>("all");
  const [area, setArea] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [params, setParams] = useSearchParams();
  const search = useDebounced(query.trim());

  useEffect(() => {
    muelleApi
      .me()
      .then(setMe)
      .catch((err) => setError(errorMessage(err)));
    departmentsApi
      .list()
      .then((list) => setDepartments(list.filter((d) => d.active).map((d) => ({ id: d.id, name: d.name }))))
      .catch(() => undefined);
  }, []);

  // Cualquier filtro nuevo regresa a la primera página.
  useEffect(() => setPage(1), [scope, area, search]);

  // La lista viene del servidor por páginas: aguanta cientos de avisos.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    muelleApi
      .announcements({ q: search || undefined, scope, departmentId: area ?? undefined, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!alive) return;
        setData(result);
        setSelectedId((current) =>
          current && result.items.some((row) => row.id === current) ? current : result.items[0]?.id ?? null
        );
      })
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [search, scope, area, page, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const rows = data?.items ?? [];
  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
    setForm({
      ...EMPTY_FORM,
      title: row.title,
      body: row.body,
      pinned: row.pinned,
      departmentId: row.departmentId ?? "",
      currentImage: row.image,
    });
  };

  const setFormImage = (next: PickedImage | null, removeImage: boolean) =>
    setForm((current) => {
      if (!current) return current;
      if (current.newImage) URL.revokeObjectURL(current.newImage.previewUrl);
      return { ...current, newImage: next, removeImage };
    });

  /** Valida tipo y tamaño en el cliente y lee ancho/alto antes de aceptar la imagen. */
  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    if (!ANNOUNCEMENT_IMAGE_MIMES.includes(file.type)) {
      setError(t("announcements.image.invalidType"));
      return;
    }
    if (file.size > ANNOUNCEMENT_IMAGE_MAX_BYTES) {
      setError(t("announcements.image.tooLarge", { max: ANNOUNCEMENT_IMAGE_MAX_BYTES / 1024 / 1024 }));
      return;
    }
    setError(null);
    const previewUrl = URL.createObjectURL(file);
    const size = await readImageSize(previewUrl);
    setFormImage({ file, previewUrl, ...size }, false);
  };

  const closeForm = () => {
    if (form?.newImage) URL.revokeObjectURL(form.newImage.previewUrl);
    setForm(null);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      // Imagen: nueva = reemplaza, quitar = null, sin cambios = no se manda.
      let image: MuelleAnnouncementImageInput | null | undefined;
      if (form.newImage) {
        image = {
          base64: await fileToBase64(form.newImage.file),
          name: form.newImage.file.name,
          mime: form.newImage.file.type,
          width: form.newImage.width,
          height: form.newImage.height,
        };
      } else if (form.removeImage) {
        image = null;
      }
      const payload = {
        title: form.title.trim(),
        body: form.body.trim(),
        pinned: form.pinned,
        departmentId: form.departmentId || null,
        ...(image !== undefined ? { image } : {}),
      };
      const saved = editingId
        ? await muelleApi.updateAnnouncement(editingId, payload)
        : await muelleApi.createAnnouncement(payload);
      closeForm();
      setEditingId(null);
      setToast(t("announcements.saved"));
      setSelectedId(saved.id);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (row: MuelleAnnouncement) => {
    try {
      const updated = await muelleApi.updateAnnouncement(row.id, { pinned: !row.pinned });
      setToast(updated.pinned ? t("announcements.pinnedNow") : t("announcements.unpinnedNow"));
      reload();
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
      reload();
    } catch (err) {
      setError(errorMessage(err));
      setToDelete(null);
    }
  };

  const SCOPES: MuelleAnnouncementScope[] = ["all", "pinned", "hotel", ...(myDepartment ? (["mine"] as const) : [])];
  const audienceOf = (row: MuelleAnnouncement) => row.departmentName ?? t("home.allHotel");

  const actions = (row: MuelleAnnouncement) =>
    (row.canEdit || row.canDelete) && (
      <div className="flex gap-1">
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
    );

  /** Aviso completo: panel derecho en computadora, debajo del renglón en celular. */
  const detail = (row: MuelleAnnouncement) => (
    <>
      <div className="flex items-start justify-between gap-3">
        <p
          className="text-[10.5px] font-bold uppercase tracking-[0.08em]"
          style={{ color: row.pinned ? "#b7791f" : areaColor(row.departmentName) }}
        >
          {row.pinned ? `${t("home.pinned")} · ${audienceOf(row)}` : audienceOf(row)}
        </p>
        {actions(row)}
      </div>
      <h3 className="mt-1 text-[18px]! font-bold leading-snug text-slate-900!">{row.title}</h3>
      <p className="mt-1 text-[11.5px] text-slate-400" title={formatDateTime(row.createdAt, i18n.language)}>
        {row.authorName} · {formatDateTime(row.createdAt, i18n.language)}
        {row.updatedAt !== row.createdAt
          ? ` · ${t("announcements.updated", { date: formatDate(row.updatedAt, i18n.language) })}`
          : ""}
      </p>
      {row.image && (
        <div className="mt-3">
          <AnnouncementImage image={row.image} title={row.title} maxHeightClass="max-h-80" />
        </div>
      )}
      <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-slate-700">{row.body}</p>
    </>
  );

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
            {SCOPES.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={scope === option}
                onClick={() => setScope(option)}
                className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                  scope === option
                    ? "bg-[#152b4a]! text-white!"
                    : "border border-slate-200! bg-white! text-slate-700! hover:bg-slate-50!"
                }`}
              >
                {tr(`announcements.filters.${option}`)}
                {data && <span className="ml-1.5 opacity-60">{data.counts[option]}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data && (data.areas.length > 1 || area) && (
              <select
                value={area ?? ""}
                onChange={(event) => setArea(event.target.value || null)}
                aria-label={t("announcements.byArea")}
                className="rounded-xl border border-slate-200! bg-white! px-3 py-2.5 text-[13px] text-slate-700"
              >
                <option value="">{t("announcements.allAreas")}</option>
                {data.areas.map((option) => (
                  <option key={option.departmentId} value={option.departmentId}>
                    {option.name} ({option.count})
                  </option>
                ))}
              </select>
            )}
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

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* Lista compacta: un renglón por aviso. */}
          <div className="overflow-hidden rounded-xl border border-slate-200! bg-white">
            {loading && !data && <p className="px-4 py-6 text-[13px] text-slate-400">{t("common:actions.loading")}</p>}
            {!loading && rows.length === 0 && (
              <div className="px-5 py-10 text-center">
                <p className="text-[13px] text-slate-500">
                  {search || scope !== "all" || area ? t("announcements.noMatch") : t("announcements.empty")}
                </p>
                {canPublish && !search && scope === "all" && !area && (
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
            <ul className={loading ? "opacity-60 transition" : "transition"}>
              {rows.map((row) => {
                const active = row.id === selectedId;
                return (
                  <li key={row.id} className="border-b border-slate-100! last:border-b-0">
                    <button
                      type="button"
                      onClick={() => setSelectedId(active ? null : row.id)}
                      aria-expanded={active}
                      className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ${
                        active ? "bg-[#eef4f6]!" : row.pinned ? "bg-[#fdf6ea]! hover:bg-[#fbefd9]!" : "bg-white! hover:bg-slate-50!"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.pinned ? "#d69e2e" : areaColor(row.departmentName) }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          {row.pinned && <FaThumbtack size={10} className="shrink-0 text-[#b7791f]" aria-label={t("home.pinned")} />}
                          <span className="truncate text-[13.5px] font-bold text-slate-900">{row.title}</span>
                          {isNew(row) && (
                            <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 text-[10px] font-bold text-emerald-700">
                              {t("announcements.newBadge")}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-slate-500">
                          <span className="font-semibold" style={{ color: areaColor(row.departmentName) }}>
                            {audienceOf(row)}
                          </span>
                          {" · "}
                          {row.body.replace(/\s+/g, " ")}
                        </span>
                      </span>
                      {row.image && (
                        <img
                          src={resolveImageUrl(row.image.url)}
                          alt=""
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded-md border border-slate-200! bg-slate-50 object-cover"
                        />
                      )}
                      <span className="shrink-0 text-[11.5px] text-slate-400">{shortDate(row.createdAt, i18n.language)}</span>
                    </button>
                    {/* En celular el aviso se abre aquí mismo. */}
                    {active && <div className="border-t border-slate-100! px-4 py-4 lg:hidden">{detail(row)}</div>}
                  </li>
                );
              })}
            </ul>
            {total > 0 && (
              <div className="flex items-center justify-between gap-3 border-t border-slate-100! px-4 py-2.5 text-[12px] text-slate-500">
                <span>
                  {t("announcements.range", {
                    from: (page - 1) * PAGE_SIZE + 1,
                    to: Math.min(page * PAGE_SIZE, total),
                    total,
                  })}
                </span>
                {pages > 1 && (
                  <span className="flex items-center gap-1">
                    <IconAction label={t("announcements.prev")} onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>
                      <FaChevronLeft size={10} />
                    </IconAction>
                    <span className="px-1 font-semibold text-slate-700">
                      {page} / {pages}
                    </span>
                    <IconAction label={t("announcements.next")} onClick={() => setPage((current) => Math.min(pages, current + 1))} disabled={page >= pages}>
                      <FaChevronRight size={10} />
                    </IconAction>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Aviso abierto (computadora). */}
          <aside className="hidden rounded-xl border border-slate-200! bg-white p-5 lg:sticky lg:top-4 lg:block">
            {selected ? (
              detail(selected)
            ) : (
              <p className="text-[13px] text-slate-400">{rows.length ? t("announcements.pickOne") : t("announcements.empty")}</p>
            )}
          </aside>
        </div>
      </div>

      <ITDialog
        isOpen={form !== null}
        onClose={() => !saving && closeForm()}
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
              <ImagePicker
                shownUrl={
                  form.newImage?.previewUrl ??
                  (form.currentImage && !form.removeImage ? resolveImageUrl(form.currentImage.url) : null)
                }
                onPick={(file) => void pickImage(file)}
                onRemove={() => setFormImage(null, form.currentImage !== null)}
              />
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
                {(form.newImage?.previewUrl || (form.currentImage && !form.removeImage)) && (
                  <img
                    src={form.newImage?.previewUrl ?? resolveImageUrl(form.currentImage!.url)}
                    alt=""
                    className="mt-2 max-h-40 w-full rounded-lg object-contain"
                  />
                )}
                <p className="mt-1 line-clamp-[10] whitespace-pre-wrap text-[13px] leading-relaxed text-slate-600">
                  {form.body.trim() || t("announcements.form.previewBody")}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 md:col-span-2">
              <button
                type="button"
                disabled={saving}
                onClick={closeForm}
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
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md! bg-transparent! transition disabled:cursor-default disabled:opacity-30 ${
        danger ? "text-slate-400! hover:bg-rose-50! hover:text-rose-600!" : "text-slate-400! hover:bg-black/5! hover:text-slate-800!"
      }`}
    >
      {children}
    </button>
  );
}

/** Zona para arrastrar y soltar o elegir con clic una sola imagen, con vista previa y «Quitar». */
function ImagePicker({
  shownUrl,
  onPick,
  onRemove,
}: {
  shownUrl: string | null;
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation("muelle");
  const [dragging, setDragging] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold text-slate-500">{t("announcements.image.label")}</span>
      {shownUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200! bg-white p-2">
          <img src={shownUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-slate-50 object-contain" />
          <div className="flex flex-1 flex-wrap gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-200! bg-white! px-3 py-1.5 text-[12px] font-semibold text-slate-700">
              {t("announcements.image.replace")}
              <input
                type="file"
                accept={ANNOUNCEMENT_IMAGE_MIMES.join(",")}
                className="hidden"
                onChange={(e) => {
                  onPick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              onClick={onRemove}
              className="cursor-pointer rounded-lg border border-rose-200! bg-white! px-3 py-1.5 text-[12px] font-semibold text-rose-600!"
            >
              {t("announcements.image.remove")}
            </button>
          </div>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onPick(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-3 py-5 text-center transition ${
            dragging ? "border-[#1f5a73]! bg-[#eef4f6]" : "border-slate-200! bg-white"
          }`}
        >
          <FaImage size={18} className="text-slate-400" aria-hidden />
          <span className="text-[12.5px] font-semibold text-slate-700">{t("announcements.image.drop")}</span>
          <span className="text-[11px] text-slate-400">{t("announcements.image.hint")}</span>
          <input
            type="file"
            name="muelleAnnouncementImage"
            accept={ANNOUNCEMENT_IMAGE_MIMES.join(",")}
            className="hidden"
            onChange={(e) => {
              onPick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
