import { useEffect, useMemo, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITCheckbox,
  ITDialog,
  ITDropdownMenu,
  ITFlex,
  ITInput,
  ITSelect,
  ITText,
  ITToast,
} from "@axzydev/axzy_ui_system";
import { FaBook, FaDownload, FaEllipsisH, FaEye, FaPlus, FaTrash, FaUpload } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import {
  muelleApi,
  saveBlob,
  toFilePayload,
  type MuelleKind,
  type MuelleManual,
  type MuelleMe,
  type MuelleTopic,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { normalizeText } from "@shared/lib/normalizeText";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  MuelleSearchBox,
  errorMessage,
  formatBytes,
  formatDate,
} from "./shared";
import { MANUAL_TOPICS, guessTopic, titleFromFile } from "./manualTopics";
import { MuelleFileViewer, type ViewerFile } from "./FileViewer";

const KINDS: MuelleKind[] = ["Manual", "Procedimiento", "Política", "Guía", "Formato"];
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*";

interface PendingFile {
  key: string;
  file: File;
  title: string;
  /** Se propone según el nombre del archivo. */
  topic: MuelleTopic;
}

export default function ManualsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [rows, setRows] = useState<MuelleManual[]>([]);
  const [view, setView] = useState<string>("all");
  const [query, setQuery] = useState("");
  /** Filtro por área (nombre del departamento); vacío = todas. */
  const [area, setArea] = useState("");
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MuelleManual | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MuelleManual | null>(null);
  const [viewing, setViewing] = useState<ViewerFile | null>(null);

  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<MuelleKind>("Procedimiento");
  const [departmentId, setDepartmentId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  // Varios archivos de un jalón: cada uno con su título (por defecto, el nombre del archivo).
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const saving = progress !== null;

  const load = () => {
    setError(null);
    Promise.all([muelleApi.manuals(), muelleApi.me()])
      .then(([list, person]) => {
        setRows(list);
        setMe(person);
      })
      .catch((err) => setError(errorMessage(err)));
  };

  useEffect(() => {
    load();
    departmentsApi
      .list()
      .then((list) => setDepartments(list.filter((d) => d.active).map((d) => ({ id: d.id, name: d.name }))))
      .catch(() => undefined);
  }, []);

  const canPublish = me?.permissions.canPublishArea ?? false;
  const isAdmin = me?.permissions.canManage ?? false;
  const myDepartment = me?.person.departmentId ?? null;

  // Vistas del zip: Todos / Para todo el hotel / De mi área / Otras áreas (admin).
  const VIEWS = ["all", "public", "mine", ...(isAdmin ? ["others"] : [])] as const;
  const isForEveryone = (row: MuelleManual) => row.isPublic || row.departmentId === null;
  // Áreas con documentos, para los chips del encabezado (como en el diseño).
  const areas = useMemo(
    () =>
      [...new Set(rows.map((row) => row.departmentName).filter((name): name is string => Boolean(name)))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [rows]
  );
  const visible = rows.filter((row) => {
    if (area && row.departmentName !== area) return false;
    if (view === "public" && !isForEveryone(row)) return false;
    if (view === "mine" && (row.departmentId !== myDepartment || myDepartment === null)) return false;
    if (view === "others" && (isForEveryone(row) || row.departmentId === myDepartment)) return false;
    const q = normalizeText(query);
    if (!q) return true;
    return [row.title, row.description, tr(`kind.${row.kind}`), tr(`manuals.topics.${row.topic}`), row.departmentName].some((value) =>
      normalizeText(value ?? "").includes(q)
    );
  });

  const sections = MANUAL_TOPICS.map((topic) => ({
    topic,
    rows: visible.filter((row) => row.topic === topic).sort((a, b) => a.title.localeCompare(b.title)),
  })).filter((section) => section.rows.length > 0);

  const saveEdit = async () => {
    if (!editing?.title.trim()) return;
    try {
      const updated = await muelleApi.updateManual(editing.id, {
        title: editing.title.trim(),
        topic: editing.topic,
        kind: editing.kind,
      });
      setRows((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setEditing(null);
      setToast(t("manuals.saved"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const togglePublic = async (row: MuelleManual) => {
    try {
      const updated = await muelleApi.updateManual(row.id, { isPublic: !row.isPublic });
      setRows((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setToast(updated.isPublic ? t("manuals.madePublic") : t("manuals.madeArea"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const departmentOptions = useMemo(() => {
    const options = departments.map((d) => ({ value: d.id, label: d.name }));
    if (me?.permissions.canPublishAll) {
      return [{ value: "", label: t("manuals.form.allHotel") }, ...options];
    }
    if (me?.person.departmentId) {
      const own = options.filter((option) => option.value === me.person.departmentId);
      if (own.length > 0) return own;
    }
    return options;
  }, [departments, me, t]);

  const openDialog = () => {
    setDescription("");
    setKind("Procedimiento");
    setDepartmentId(me?.permissions.canPublishAll ? "" : me?.person.departmentId ?? "");
    setFiles([]);
    setOpen(true);
  };

  const addFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const picked = [...list];
    const tooLarge = picked.filter((file) => file.size > MAX_FILE_BYTES);
    if (tooLarge.length > 0) {
      setError(t("manuals.form.tooLarge", { names: tooLarge.map((file) => file.name).join(", ") }));
    }
    setFiles((current) => [
      ...current,
      ...picked
        .filter((file) => file.size <= MAX_FILE_BYTES)
        .map((file) => ({ key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, title: titleFromFile(file.name), topic: guessTopic(file.name) })),
    ]);
  };

  // Se suben uno por uno: si uno falla, los demás siguen y el que falló se queda en la lista.
  const upload = async () => {
    if (files.length === 0) return;
    setError(null);
    setProgress({ done: 0, total: files.length });
    const failed: PendingFile[] = [];
    const errors: string[] = [];
    for (const [index, pending] of files.entries()) {
      try {
        await muelleApi.uploadManual({
          title: pending.title.trim() || titleFromFile(pending.file.name),
          description: description.trim() || null,
          kind,
          topic: pending.topic,
          departmentId: departmentId || null,
          isPublic,
          file: await toFilePayload(pending.file),
        });
      } catch (err) {
        failed.push(pending);
        errors.push(`${pending.file.name}: ${errorMessage(err)}`);
      }
      setProgress({ done: index + 1, total: files.length });
    }
    const uploaded = files.length - failed.length;
    setProgress(null);
    setFiles(failed);
    if (uploaded > 0) {
      setToast(t("manuals.form.uploaded", { count: uploaded }));
      load();
    }
    if (failed.length > 0) setError(errors.join(" · "));
    else setOpen(false);
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await muelleApi.deleteManual(toDelete.id);
      setToDelete(null);
      setToast(t("manuals.deleted"));
      load();
    } catch (err) {
      setError(errorMessage(err));
      setToDelete(null);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("manuals.title")}
      description={t("manuals.description")}
      icon={<FaBook size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <ITFlex gap={2} wrap="wrap">
            {VIEWS.map((option) => (
              <ITButton
                key={option}
                variant={view === option ? "filled" : "outlined"}
                color={view === option ? "primary" : "secondary"}
                size="sm"
                label={tr(`manuals.views.${option}`)}
                onClick={() => setView(option)}
              />
            ))}
          </ITFlex>
          <ITFlex gap={2} align="center" wrap="wrap">
            <MuelleSearchBox
              name="muelleManualSearch"
              value={query}
              placeholder={t("manuals.search")}
              onChange={setQuery}
            />
            {canPublish && (
              <ITButton
                variant="filled"
                color="primary"
                icon={<FaPlus size={11} />}
                label={t("manuals.upload")}
                onClick={openDialog}
              />
            )}
          </ITFlex>
        </ITFlex>

        {areas.length > 1 && (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("manuals.byArea")}>
            {["", ...areas].map((name) => (
              <button
                key={name || "all"}
                type="button"
                role="tab"
                aria-selected={area === name}
                onClick={() => setArea(name)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition ${
                  area === name
                    ? "bg-[#152b4a]! text-white!"
                    : "border border-slate-200! bg-white! text-slate-700! hover:bg-slate-50!"
                }`}
              >
                {name || t("manuals.allAreas")}
              </button>
            ))}
          </div>
        )}

        {visible.length === 0 ? (
          <ITCard>
            <ITText className="text-[14px] text-slate-400">{t("manuals.empty")}</ITText>
          </ITCard>
        ) : (
          sections.map((section) => (
          <section key={section.topic}>
            <h2 className="mb-3 text-[18px]! font-bold text-slate-900!">
              {tr(`manuals.topics.${section.topic}`)}{" "}
              <span className="text-[14px] font-semibold text-slate-500">({section.rows.length})</span>
            </h2>
            <div className="grid gap-3 sm:!grid-cols-2 xl:!grid-cols-3">
            {section.rows.map((row) => (
              <ITCard key={row.id}>
                <ITFlex direction="column" gap={2} className="h-full">
                  <ITFlex justify="between" align="center" gap={2} wrap="wrap">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[14px] font-bold ${
                        isForEveryone(row)
                          ? "bg-[color:var(--color-primary)]! text-white"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {isForEveryone(row)
                        ? t("home.forEveryone")
                        : t("manuals.onlyArea", { area: row.departmentName ?? "" })}
                    </span>
                    <ITFlex align="center" gap={1}>
                      <ITText className="text-[14px] text-slate-600">{tr(`kind.${row.kind}`)}</ITText>
                      {row.canDelete && (
                        <ITDropdownMenu
                          triggerLabel={`${t("manuals.more")}: ${row.title}`}
                          trigger={
                            <span className="flex min-h-11 items-center gap-1 px-2 text-[14px] font-semibold text-slate-700">
                              <FaEllipsisH size={14} aria-hidden /> {t("manuals.more")}
                            </span>
                          }
                          items={[
                            { id: "edit", label: t("manuals.edit"), onClick: () => setEditing(row) },
                            ...(row.departmentId
                              ? [{
                                  id: "visibility",
                                  label: row.isPublic ? t("manuals.makeArea") : t("manuals.makePublic"),
                                  onClick: () => void togglePublic(row),
                                }]
                              : []),
                            { id: "delete", label: t("common:actions.delete"), danger: true, onClick: () => setToDelete(row) },
                          ]}
                        />
                      )}
                    </ITFlex>
                  </ITFlex>
                  <ITText className="text-[16px] font-bold text-slate-900">{row.title}</ITText>
                  {row.description && (
                    <ITText className="text-[14px] text-slate-600">{row.description}</ITText>
                  )}
                  <ITText className="text-[14px] text-slate-400">
                    {t("manuals.updated", {
                      date: formatDate(row.updatedAt, i18n.language),
                      author: row.authorName,
                    })}{" "}
                    · {formatBytes(row.sizeBytes)}
                  </ITText>
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                    <ITButton
                      variant="outlined"
                      color="primary"
                      size="sm"
                      icon={<FaEye size={11} />}
                      label={t("manuals.view")}
                      onClick={() =>
                        setViewing({ title: row.title, fileName: row.fileName, load: () => muelleApi.manualFile(row.id) })
                      }
                    />
                    <ITButton
                      variant="outlined"
                      color="secondary"
                      size="sm"
                      icon={<FaDownload size={10} />}
                      label={t("manuals.download")}
                      onClick={() =>
                        void muelleApi
                          .manualFile(row.id)
                          .then((blob) => saveBlob(blob, row.fileName))
                          .catch((err) => setError(errorMessage(err)))
                      }
                    />
                  </div>
                </ITFlex>
              </ITCard>
            ))}
            </div>
          </section>
          ))
        )}
      </ITFlex>

      <ITDialog
        isOpen={open}
        onClose={() => !saving && setOpen(false)}
        title={t("manuals.upload")}
        className="max-w-2xl"
      >
        <ITFlex direction="column" gap={3}>
          {error && (
            <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
              {error}
            </ITAlert>
          )}
          {/* Zona para soltar o elegir varios archivos a la vez. */}
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (!saving) addFiles(event.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
              dragging ? "border-[#1f5a73]! bg-[#eef4f6]" : "border-slate-300! bg-slate-50 hover:bg-slate-100"
            }`}
          >
            <FaUpload size={18} className="text-[#1f5a73]" aria-hidden />
            <span className="text-[14px] font-bold text-slate-800">{t("manuals.form.dropHere")}</span>
            <span className="text-[14px] text-slate-500">{t("manuals.form.file")}</span>
            <input
              type="file"
              multiple
              accept={ACCEPT}
              disabled={saving}
              className="sr-only"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {files.length > 0 && (
            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              <span className="text-[14px] font-semibold text-slate-500">
                {t("manuals.form.selected", { count: files.length })}
              </span>
              {files.map((pending) => (
                <div key={pending.key} className="flex items-center gap-2 rounded-xl border border-slate-200! bg-white px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <input
                      value={pending.title}
                      maxLength={160}
                      aria-label={t("manuals.form.title")}
                      disabled={saving}
                      onChange={(event) =>
                        setFiles((current) =>
                          current.map((item) => (item.key === pending.key ? { ...item, title: event.target.value } : item))
                        )
                      }
                      className="w-full rounded-md border border-transparent! bg-transparent! px-1 py-0.5 text-[14px] font-semibold text-slate-800 outline-none focus:border-slate-300!"
                    />
                    <select
                      value={pending.topic}
                      disabled={saving}
                      aria-label={t("manuals.form.topic")}
                      onChange={(event) =>
                        setFiles((current) =>
                          current.map((item) =>
                            item.key === pending.key ? { ...item, topic: event.target.value as MuelleTopic } : item
                          )
                        )
                      }
                      className="min-h-11 max-w-full rounded-md border border-slate-200! bg-white! px-2 text-[14px] text-slate-700"
                    >
                      {MANUAL_TOPICS.map((topic) => (
                        <option key={topic} value={topic}>{tr(`manuals.topics.${topic}`)}</option>
                      ))}
                    </select>
                    <span className="block truncate px-1 text-[14px] text-slate-500">
                      {pending.file.name} · {formatBytes(pending.file.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    aria-label={t("common:actions.delete")}
                    onClick={() => setFiles((current) => current.filter((item) => item.key !== pending.key))}
                    className="cursor-pointer rounded-lg bg-transparent! p-2 text-slate-400! hover:bg-rose-50! hover:text-rose-600!"
                  >
                    <FaTrash size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <ITFlex gap={3} wrap="wrap">
            <ITSelect
              name="muelleManualKind"
              label={t("manuals.form.kind")}
              options={KINDS.map((value) => ({ value, label: tr(`kind.${value}`) }))}
              value={kind}
              onChange={(e) => setKind(e.target.value as MuelleKind)}
            />
            <ITSelect
              name="muelleManualDepartment"
              label={t("manuals.form.area")}
              options={departmentOptions}
              value={departmentId}
              disabled={!me?.permissions.canPublishAll}
              onChange={(e) => setDepartmentId(e.target.value)}
            />
          </ITFlex>
          <ITInput
            name="muelleManualDescription"
            label={t("manuals.form.description")}
            value={description}
            maxLength={400}
            onChange={(e) => setDescription(e.target.value)}
          />
          <ITCheckbox
            name="muelleManualPublic"
            label={t("manuals.form.public")}
            checked={isPublic}
            onChange={(value) => setIsPublic(value)}
          />
          <ITFlex justify="end" align="center" gap={2}>
            <ITButton
              variant="outlined"
              color="secondary"
              label={t("common:actions.cancel")}
              onClick={() => setOpen(false)}
              disabled={saving}
            />
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaUpload size={10} />}
              label={
                progress
                  ? t("manuals.form.uploading", { done: progress.done, total: progress.total })
                  : t("manuals.form.submitMany", { count: files.length })
              }
              disabled={saving || files.length === 0}
              onClick={() => void upload()}
            />
          </ITFlex>
        </ITFlex>
      </ITDialog>

      <ITDialog isOpen={editing !== null} onClose={() => setEditing(null)} title={t("manuals.edit")} className="max-w-lg">
        {editing && (
          <ITFlex direction="column" gap={3}>
            <ITInput
              name="muelleManualEditTitle"
              label={t("manuals.form.title")}
              value={editing.title}
              maxLength={160}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
            <ITSelect
              name="muelleManualEditTopic"
              label={t("manuals.form.topic")}
              options={MANUAL_TOPICS.map((value) => ({ value, label: tr(`manuals.topics.${value}`) }))}
              value={editing.topic}
              onChange={(e) => setEditing({ ...editing, topic: e.target.value as MuelleTopic })}
            />
            <ITSelect
              name="muelleManualEditKind"
              label={t("manuals.form.kind")}
              options={KINDS.map((value) => ({ value, label: tr(`kind.${value}`) }))}
              value={editing.kind}
              onChange={(e) => setEditing({ ...editing, kind: e.target.value as MuelleKind })}
            />
            <ITFlex justify="end" gap={2}>
              <ITButton variant="outlined" color="secondary" label={t("common:actions.cancel")} onClick={() => setEditing(null)} />
              <ITButton
                variant="filled"
                color="primary"
                label={t("common:actions.save")}
                disabled={!editing.title.trim()}
                onClick={() => void saveEdit()}
              />
            </ITFlex>
          </ITFlex>
        )}
      </ITDialog>

      <MuelleFileViewer file={viewing} onClose={() => setViewing(null)} />

      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void remove()}
        title={t("manuals.deleteTitle")}
        message={t("manuals.deleteHint", { title: toDelete?.title ?? "" })}
        confirmLabel={t("common:actions.delete")}
        cancelLabel={t("common:actions.cancel")}
        variant="danger"
      />

      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
    </AppPage>
  );
}
