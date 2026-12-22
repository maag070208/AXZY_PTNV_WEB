import { useCallback, useEffect, useRef, useState } from "react";
import { i18n } from "@shared/i18n";
import { personalApi } from "@entities/hr";
import type {
  PersonalProfile,
  PersonalProfileUpdateInput,
  EmployeeDiscount,
  EmployeeDocument,
  DocumentType,
  Gender,
} from "@entities/hr";
import { usersApi, useCan } from "@entities/user";
import { runClockSync, timeClockApi } from "@entities/time-clock";

/** Tope de subida: igual a client_max_body_size de nginx y al límite de multer del API. */
const MAX_UPLOAD_MB = 15;
const tooLarge = (file: File) =>
  file.size > MAX_UPLOAD_MB * 1024 * 1024
    ? i18n.t("employees:detail.fileTooLarge", { size: (file.size / 1024 / 1024).toFixed(1), max: MAX_UPLOAD_MB })
    : null;

export const useEmployeeDetail = (id: string | undefined) => {
  const [profile, setProfile] = useState<PersonalProfile | null>(null);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [genders, setGenders] = useState<Gender[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canWriteClock = useCan("time_clock.write");
  /** Qué pasó en los relojes tras dar de baja o de alta a la persona. */
  const [clockNotice, setClockNotice] = useState<{ message: string; running: boolean; retry?: () => void } | null>(null);
  const currentId = useRef(id);
  useEffect(() => {
    currentId.current = id;
    setClockNotice(null);
  }, [id]);
  const [saving, setSaving] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [uploadingDocTypeId, setUploadingDocTypeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [p, docs, types, genders] = await Promise.all([
        personalApi.get(id),
        personalApi.documents(id),
        personalApi.employeeDocumentTypes(id),
        personalApi.genders(),
      ]);
      setProfile(p);
      setDocuments(docs);
      setDocumentTypes(types);
      setGenders(genders);
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.loadError"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const uploadPhoto = async (file: File) => {
    if (!id) return;
    const sizeError = tooLarge(file);
    setError(sizeError);
    if (sizeError) return;
    try {
      const { photoUrl } = await personalApi.uploadPhoto(id, file);
      setProfile((p) => (p ? { ...p, photoUrl } : p));
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.photoUploadError"));
    }
  };

  const uploadDocument = async (documentTypeId: string, file: File): Promise<boolean> => {
    if (!id) return false;
    const sizeError = tooLarge(file);
    setError(sizeError);
    if (sizeError) return false;
    try {
      const doc = await personalApi.uploadDocument(id, documentTypeId, file);
      setDocuments((current) => [doc, ...current]);
      return true;
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.documentUploadError"));
      return false;
    }
  };

  const removeDocument = async (docId: string) => {
    if (!id) return;
    setError(null);
    try {
      await personalApi.removeDocument(id, docId);
      setDocuments((current) => current.filter((d) => d.id !== docId));
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.documentDeleteError"));
    }
  };

  const saveProfile = async (data: PersonalProfileUpdateInput, discounts: EmployeeDiscount[]) => {
    if (!id) return false;
    setSaving(true);
    setError(null);
    try {
      await personalApi.updateProfile(id, data);
      const updated = await personalApi.setDiscounts(id, discounts);
      setProfile(updated);
      setEditOpen(false);
      return true;
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.saveError"));
      return false;
    } finally {
      setSaving(false);
    }
  };

  /** Actualiza los relojes aparte: la baja o el alta ya quedó guardada y la pantalla no espera. */
  const syncClocks = async (userId: string, action: "baja" | "alta") => {
    if (!canWriteClock) return;
    setClockNotice({ message: i18n.t(`time-clock:clockSync.${action}Running`), running: true });
    const { message, failed } = await runClockSync(
      () => (action === "baja" ? timeClockApi.employeeClockBajaAll(userId) : timeClockApi.employeeClockAltaAll(userId)),
      action
    );
    // Si mientras tanto se abrió la ficha de otra persona, el aviso ya no es de esta pantalla.
    if (currentId.current !== userId) return;
    setClockNotice(
      message ? { message, running: false, retry: failed ? () => void syncClocks(userId, action) : undefined } : null
    );
  };

  const confirmDeactivate = async (reason: string) => {
    if (!id) return;
    setError(null);
    try {
      await usersApi.deactivate(id, { reason, notifyUser: true });
      void syncClocks(id, "baja");
      setProfile((p) =>
        p
          ? {
              ...p,
              active: false,
              deactivatedAt: new Date().toISOString(),
              deactivationReason: reason,
            }
          : p
      );
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.deactivateError"));
    } finally {
      setDeactivateOpen(false);
    }
  };

  const reactivate = async () => {
    if (!id) return;
    setError(null);
    try {
      await usersApi.reactivate(id);
      void syncClocks(id, "alta");
      setProfile((p) => (p ? { ...p, active: true } : p));
    } catch (e: any) {
      setError(e.message ?? i18n.t("employees:detail.reactivateError"));
    }
  };

  return {
    clockNotice,
    dismissClockNotice: () => setClockNotice(null),
    profile,
    documents,
    documentTypes,
    genders,
    loading,
    saving,
    error,
    setError,
    editOpen,
    setEditOpen,
    deactivateOpen,
    setDeactivateOpen,
    uploadingDocTypeId,
    setUploadingDocTypeId,
    uploadPhoto,
    uploadDocument,
    removeDocument,
    saveProfile,
    confirmDeactivate,
    reactivate,
  };
};
