import { useEffect, useMemo, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITCheckbox,
  ITDialog,
  ITFlex,
  ITInput,
  ITSelect,
  ITText,
  ITToast,
} from "@axzydev/axzy_ui_system";
import { FaBook, FaFileAlt, FaPlus, FaTrash, FaUpload } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import {
  muelleApi,
  toFilePayload,
  type MuelleKind,
  type MuelleManual,
  type MuelleMe,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  errorMessage,
  formatBytes,
  formatDate,
} from "./shared";

const KINDS: MuelleKind[] = ["Manual", "Procedimiento", "Política", "Guía", "Formato"];
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export default function ManualsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [rows, setRows] = useState<MuelleManual[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MuelleManual | null>(null);
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<MuelleKind>("Procedimiento");
  const [departmentId, setDepartmentId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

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
    setTitle("");
    setDescription("");
    setKind("Procedimiento");
    setDepartmentId(me?.permissions.canPublishAll ? "" : me?.person.departmentId ?? "");
    setFile(null);
    setOpen(true);
  };

  const upload = async () => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError(t("orders.form.fileTooLarge"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await muelleApi.uploadManual({
        title: title.trim(),
        description: description.trim() || null,
        kind,
        departmentId: departmentId || null,
        isPublic,
        file: await toFilePayload(file),
      });
      setOpen(false);
      setToast(t("orders.form.saved"));
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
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

        {canPublish && (
          <ITFlex justify="end">
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaPlus size={11} />}
              label={t("manuals.upload")}
              onClick={openDialog}
            />
          </ITFlex>
        )}

        {rows.length === 0 ? (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">{t("manuals.empty")}</ITText>
          </ITCard>
        ) : (
          <div className="grid gap-3 sm:!grid-cols-2 xl:!grid-cols-3">
            {rows.map((row) => (
              <ITCard key={row.id}>
                <ITFlex direction="column" gap={2} className="h-full">
                  <ITFlex justify="between" align="center" gap={2} wrap="wrap">
                    <ITText className="text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                      {row.departmentName ?? t("home.allHotel")}
                    </ITText>
                    <ITText className="text-[10px] text-slate-500">{tr(`kind.${row.kind}`)}</ITText>
                  </ITFlex>
                  <ITText className="text-[14px] font-bold text-slate-800">{row.title}</ITText>
                  {row.description && (
                    <ITText className="text-[12px] text-slate-600">{row.description}</ITText>
                  )}
                  <ITText className="text-[10px] text-slate-400">
                    {t("manuals.updated", {
                      date: formatDate(row.updatedAt, i18n.language),
                      author: row.authorName,
                    })}{" "}
                    · {formatBytes(row.sizeBytes)}
                  </ITText>
                  <ITFlex gap={2} className="mt-auto">
                    <ITButton
                      variant="outlined"
                      color="primary"
                      size="sm"
                      icon={<FaFileAlt size={10} />}
                      label={t("manuals.open")}
                      onClick={() => void muelleApi.downloadManual(row.id, row.fileName)}
                    />
                    {row.canDelete && (
                      <ITButton
                        variant="outlined"
                        color="danger"
                        size="sm"
                        icon={<FaTrash size={10} />}
                        label={t("common:actions.delete")}
                        onClick={() => setToDelete(row)}
                      />
                    )}
                  </ITFlex>
                </ITFlex>
              </ITCard>
            ))}
          </div>
        )}
      </ITFlex>

      <ITDialog
        isOpen={open}
        onClose={() => !saving && setOpen(false)}
        title={t("manuals.upload")}
        className="max-w-2xl"
      >
        <ITFlex direction="column" gap={3}>
          <ITInput
            name="muelleManualTitle"
            label={t("manuals.form.title")}
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
          />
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
          <ITFlex direction="column" gap={1}>
            <ITText className="text-[11px] font-semibold text-slate-500">
              {t("manuals.form.file")}
            </ITText>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="text-[12px]"
            />
          </ITFlex>
          <ITFlex justify="end" gap={2}>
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
              label={saving ? t("common:actions.saving") : t("manuals.form.submit")}
              disabled={saving || !title.trim() || !file}
              onClick={() => void upload()}
            />
          </ITFlex>
        </ITFlex>
      </ITDialog>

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
