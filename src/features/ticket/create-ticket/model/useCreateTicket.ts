import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import type { AppDispatch } from "@app/store";
import { createTicketThunk, ticketsApi, type TicketCategory } from "@entities/ticket";
import { i18n } from "@shared/i18n";

export interface TicketDraft {
  title: string;
  description: string;
  priority: string;
  categoryId: string;
  problemId: string;
  departmentId: string;
  /** ADMIN: el ticket se levanta en nombre de esta persona. */
  onBehalfOfId: string;
}

export const useCreateTicket = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation(["tickets", "common"]);

  const [form, setForm] = useState<TicketDraft>({
    title: "",
    description: "",
    priority: "MEDIUM",
    categoryId: "",
    problemId: "",
    departmentId: "",
    onBehalfOfId: "",
  });
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");

  useEffect(() => {
    ticketsApi
      .categories()
      .then((cats) => {
        setCategories(cats);
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const handleField = (field: keyof TicketDraft, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const addFile = (file: File) => setFiles((cur) => [...cur, file]);

  const removeFile = (index: number) =>
    setFiles((cur) => cur.filter((_, i) => i !== index));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.title.trim()) e.title = i18n.t("tickets:form.validation.titleRequired");
    else if (form.title.trim().length < 3) e.title = i18n.t("tickets:form.validation.titleMin", { min: 3 });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const isValid = form.title.trim().length >= 3;

  const handleSave = async (): Promise<boolean> => {
    if (!validate()) {
      setToastType("error");
      setToast(t("new.required"));
      return false;
    }
    setSaving(true);
    try {
      const action = await dispatch(
        createTicketThunk({
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          categoryId: form.categoryId || undefined,
          problemId: form.problemId || undefined,
          departmentId: form.departmentId || undefined,
          onBehalfOfId: form.onBehalfOfId || undefined,
        })
      );
      if (createTicketThunk.fulfilled.match(action)) {
        const ticket = action.payload;
        for (const file of files) {
          await ticketsApi.uploadAttachment(ticket.id, file, "PHOTO");
        }
        setToastType("success");
        setToast(t("new.created"));
        return true;
      }
      setToastType("error");
      setToast(t("new.createError"));
      return false;
    } catch {
      setToastType("error");
      setToast(t("new.createError"));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    form,
    errors,
    handleField,
    isValid,
    saving,
    categories,
    files,
    addFile,
    removeFile,
    toast,
    toastType,
    dismissToast: () => setToast(null),
    handleSave,
  };
};