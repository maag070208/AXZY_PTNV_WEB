import { useEffect, useMemo, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITDialog,
  ITFlex,
  ITInput,
  ITSelect,
  ITText,
  ITTextarea,
  ITToast,
} from "@axzydev/axzy_ui_system";
import { FaPen, FaPlus, FaRegBell, FaTrash } from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { departmentsApi } from "@entities/department";
import {
  muelleApi,
  type MuelleAnnouncement,
  type MuelleMe,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import {
  MUELLE_PAGE_CLASS,
  errorMessage,
  formatDateTime,
  formatDate,
} from "./shared";

interface FormState {
  title: string;
  body: string;
  pinned: boolean;
  departmentId: string;
}

const EMPTY_FORM: FormState = { title: "", body: "", pinned: false, departmentId: "" };

export default function AnnouncementsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [rows, setRows] = useState<MuelleAnnouncement[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MuelleAnnouncement | null>(null);
  const [params, setParams] = useSearchParams();

  const load = () => {
    setError(null);
    Promise.all([muelleApi.announcements(), muelleApi.me()])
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
  const canPublishAll = me?.permissions.canPublishAll ?? false;

  const departmentOptions = useMemo(() => {
    const options = departments.map((d) => ({ value: d.id, label: d.name }));
    if (canPublishAll) return [{ value: "", label: t("announcements.form.allHotel") }, ...options];
    if (me?.person.departmentId) {
      const own = options.filter((option) => option.value === me.person.departmentId);
      return own.length > 0 ? own : options;
    }
    return options;
  }, [departments, canPublishAll, me, t]);

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      departmentId: canPublishAll ? "" : me?.person.departmentId ?? "",
    });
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
      title: row.title,
      body: row.body,
      pinned: row.pinned,
      departmentId: row.departmentId ?? "",
    });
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

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("announcements.title")}
      description={t("announcements.description")}
      icon={<FaRegBell size={20} />}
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
              label={t("announcements.new")}
              onClick={openNew}
            />
          </ITFlex>
        )}

        {rows.length === 0 ? (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">{t("announcements.empty")}</ITText>
          </ITCard>
        ) : (
          <ITFlex direction="column" gap={3}>
            {rows.map((row) => (
              <ITCard key={row.id}>
                <ITFlex justify="between" align="start" gap={3} wrap="wrap">
                  <ITFlex direction="column" gap={1} className="min-w-0 flex-1">
                    <ITFlex align="center" gap={2} wrap="wrap">
                      <ITText className="text-[15px] font-bold text-slate-800">{row.title}</ITText>
                      {row.pinned && (
                        <ITText className="text-[10px] font-semibold uppercase text-amber-600">
                          {t("home.pinned")}
                        </ITText>
                      )}
                      <ITText className="text-[11px] text-slate-500">
                        {row.departmentName ?? t("home.allHotel")}
                      </ITText>
                    </ITFlex>
                    <ITText className="whitespace-pre-wrap text-[13px] text-slate-600">{row.body}</ITText>
                    <ITText className="text-[10px] text-slate-400">
                      {row.authorName} · {formatDateTime(row.createdAt, i18n.language)}
                      {row.updatedAt !== row.createdAt
                        ? ` · ${t("announcements.updated", {
                            date: formatDate(row.updatedAt, i18n.language),
                          })}`
                        : ""}
                    </ITText>
                  </ITFlex>
                  <ITFlex gap={2}>
                    {row.canEdit && (
                      <ITButton
                        variant="outlined"
                        color="secondary"
                        size="sm"
                        icon={<FaPen size={10} />}
                        label={t("common:actions.edit")}
                        onClick={() => openEdit(row)}
                      />
                    )}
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
          </ITFlex>
        )}
      </ITFlex>

      <ITDialog
        isOpen={form !== null}
        onClose={() => !saving && setForm(null)}
        title={editingId ? t("announcements.edit") : t("announcements.new")}
        className="max-w-2xl"
      >
        {form && (
          <ITFlex direction="column" gap={3}>
            <ITInput
              name="muelleAnnouncementTitle"
              label={t("announcements.form.title")}
              value={form.title}
              maxLength={160}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <ITSelect
              name="muelleAnnouncementDepartment"
              label={t("announcements.form.audience")}
              options={departmentOptions}
              value={form.departmentId}
              disabled={!canPublishAll}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
            />
            <ITTextarea
              name="muelleAnnouncementBody"
              label={t("announcements.form.body")}
              value={form.body}
              rows={6}
              onChange={(value) => setForm({ ...form, body: value })}
            />
            <ITFlex justify="between" align="center" gap={2} wrap="wrap">
              <ITButton
                variant={form.pinned ? "filled" : "outlined"}
                color={form.pinned ? "primary" : "secondary"}
                size="sm"
                label={t("announcements.form.pinned")}
                onClick={() => setForm({ ...form, pinned: !form.pinned })}
              />
              <ITFlex gap={2}>
                <ITButton
                  variant="outlined"
                  color="secondary"
                  label={t("common:actions.cancel")}
                  onClick={() => setForm(null)}
                  disabled={saving}
                />
                <ITButton
                  variant="filled"
                  color="primary"
                  label={editingId ? t("announcements.form.update") : t("announcements.form.publish")}
                  disabled={saving || !form.title.trim() || !form.body.trim()}
                  onClick={() => void save()}
                />
              </ITFlex>
            </ITFlex>
          </ITFlex>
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
