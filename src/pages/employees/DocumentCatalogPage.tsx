import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ITAlert,
  ITBadget,
  ITButton,
  ITCard,
  ITDataTable,
  ITFlex,
  ITGrid,
  ITInput,
  ITText
} from "@axzydev/axzy_ui_system";
import { AppPage } from "@shared/ui/app-page";
import { FaEdit, FaFileAlt, FaPlus, FaTrash, FaTrashRestore } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { LangostinConfirm } from "@shared/ui/langostin-confirm";
import { makeClientTableFetch } from "@shared/api/clientTable";
import { personalApi, type DocumentType, type DocumentTypeScopeInput } from "@entities/hr";
import { departmentsApi, type Department } from "@entities/department";
import { useGoBack } from "@shared/lib/useGoBack";

export default function DocumentCatalogPage() {
  const { t: tt } = useTranslation(["employees", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const [reloadKey, setReloadKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DocumentType | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DocumentType | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  // Alcance en edición: departamento marcado -> sub áreas elegidas (vacío = todo el departamento).
  const [scopeMap, setScopeMap] = useState<Record<string, string[]>>({});

  useEffect(() => {
    departmentsApi.list().then(setDepartments).catch(() => setDepartments([]));
  }, []);

  const scopesFromMap = (): DocumentTypeScopeInput[] =>
    Object.entries(scopeMap).flatMap<DocumentTypeScopeInput>(([departmentId, subareaIds]) =>
      subareaIds.length === 0 ? [{ departmentId, subareaId: null }] : subareaIds.map((subareaId) => ({ departmentId, subareaId }))
    );

  const toggleDepartment = (departmentId: string) =>
    setScopeMap((m) => {
      const next = { ...m };
      if (departmentId in next) delete next[departmentId];
      else next[departmentId] = [];
      return next;
    });

  const toggleSubarea = (departmentId: string, subareaId: string) =>
    setScopeMap((m) => {
      const current = m[departmentId] ?? [];
      return { ...m, [departmentId]: current.includes(subareaId) ? current.filter((id) => id !== subareaId) : [...current, subareaId] };
    });

  /** Texto del alcance para la tabla. */
  const scopeLabel = (type: DocumentType) => {
    const scopes = type.scopes ?? [];
    if (scopes.length === 0) return tt("catalog.scopeAll");
    return scopes.map((s) => (s.subareaName ? `${s.departmentName} / ${s.subareaName}` : s.departmentName)).join(" · ");
  };

  const fetchData = useMemo(
    () => makeClientTableFetch<DocumentType>(() => personalApi.documentTypes(true), {
        active: { match: "equals" },
        required: { match: "equals" },
      }),
    [reloadKey]
  );

  const openNew = () => {
    setEditing(null);
    setName("");
    setScopeMap({});
    setShowForm((v) => !v);
  };

  const openEdit = (type: DocumentType) => {
    setEditing(type);
    setName(type.name);
    const map: Record<string, string[]> = {};
    for (const s of type.scopes ?? []) {
      map[s.departmentId] = [...(map[s.departmentId] ?? []), ...(s.subareaId ? [s.subareaId] : [])];
    }
    setScopeMap(map);
    setShowForm(true);
  };

  const close = () => {
    setShowForm(false);
    setEditing(null);
  };

  const save = async () => {
    if (!name.trim()) return;
    setError(null);
    try {
      if (editing) {
        await personalApi.updateDocumentType(editing.id, { name: name.trim(), scopes: scopesFromMap() });
      } else {
        await personalApi.createDocumentType(name.trim(), scopesFromMap());
      }
      close();
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setError(e.message ?? tt("catalog.saveError"));
    }
  };

  const toggleRequired = async (type: DocumentType) => {
    setError(null);
    try {
      await personalApi.updateDocumentType(type.id, { required: !type.required });
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setError(e.message ?? tt("catalog.saveError"));
    }
  };

  const toggleActive = async (type: DocumentType) => {
    setError(null);
    try {
      await personalApi.updateDocumentType(type.id, { active: !type.active });
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setError(e.message ?? tt("catalog.saveError"));
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setError(null);
    try {
      await personalApi.removeDocumentType(toDelete.id);
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setError(e.message ?? tt("catalog.deleteError"));
    } finally {
      setToDelete(null);
    }
  };

  const columns: any[] = [
    {
      type: "string",
      key: "name",
      label: tt("catalog.name"),
      width: 300,
      filter: true,
      sortable: false,
      render: (type: DocumentType) => <ITText className="text-[11px] font-bold text-slate-800">{type.name}</ITText>,
    },
    {
      type: "string",
      key: "scopes",
      label: tt("catalog.scopeColumn"),
      width: 260,
      sortable: false,
      render: (type: DocumentType) => <ITText className="text-[11px] text-slate-600">{scopeLabel(type)}</ITText>,
    },
    {
      type: "catalog",
      key: "active",
      label: tt("catalog.status"),
      width: 140,
      filter: "catalog",
      catalogOptions: {
        data: [
          { id: "true", name: tt("catalog.active") },
          { id: "false", name: tt("catalog.inactive") },
        ],
      },
      sortable: false,
      render: (type: DocumentType) =>
        type.active ? (
          <ITBadget color="success" size="lg">{tt("catalog.active")}</ITBadget>
        ) : (
          <ITBadget color="danger" size="lg">{tt("catalog.inactive")}</ITBadget>
        ),
    },
    {
      type: "catalog",
      key: "required",
      label: tt("catalog.required"),
      width: 170,
      filter: "catalog",
      sortable: false,
      catalogOptions: {
        data: [
          { id: "true", name: tt("catalog.requiredYes") },
          { id: "false", name: tt("catalog.requiredNo") },
        ],
      },
      render: (type: DocumentType) => (
        <ITButton
          variant="text"
          size="lg"
          color={type.required ? "danger" : "gray"}
          onClick={() => toggleRequired(type)}
          title={type.required ? tt("catalog.markOptional") : tt("catalog.markRequired")}
        >
          <ITBadget color={type.required ? "danger" : "gray"} size="lg">
            {type.required ? tt("catalog.requiredYes") : tt("catalog.requiredNo")}
          </ITBadget>
        </ITButton>
      ),
    },
    {
      type: "string",
      key: "action",
      label: "",
      width: 140,
      render: (type: DocumentType) => (
        <ITFlex align="center" gap={2}>
          <ITButton variant="outlined" color="primary" size="lg" onClick={() => openEdit(type)}>
            <FaEdit size={12} />
          </ITButton>
          <ITButton
            variant="outlined"
            color={type.active ? "secondary" : "success"}
            size="lg"
            onClick={() => toggleActive(type)}
            title={type.active ? tt("catalog.deactivate") : tt("catalog.activate")}
          >
            {type.active ? <FaTrash size={12} /> : <FaTrashRestore size={12} />}
          </ITButton>
          {!type.active && (
            <ITButton
              variant="outlined"
              color="error"
              size="lg"
              onClick={() => setToDelete(type)}
              title={tt("catalog.deleteForever")}
            >
              <FaTrash size={12} />
            </ITButton>
          )}
        </ITFlex>
      ),
    },
  ];

  return (
    <AppPage className="m-0! p-0! px-8! min-w-full! pb-12!"
      noPadding
      title={tt("catalog.title")}
      description={tt("catalog.description")}
      icon={<FaFileAlt size={20} />}
      backAction={() => goBack("/employees")}
      breadcrumbs={[
        { label: tt("common:nav.home"), onClick: () => navigate("/") },
        { label: tt("breadcrumb"), onClick: () => navigate("/employees") },
        { label: tt("catalog.title") },
      ]}
      actions={
        <ITButton variant="filled" color="primary" onClick={openNew}>
          <ITFlex align="center" gap={1}>
            <FaPlus size={12} />
            <ITText className="font-bold text-[11px]">{tt("catalog.new")}</ITText>
          </ITFlex>
        </ITButton>
      }
    >
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}

      {showForm && (
        <ITCard contentClassName="flex flex-col gap-3 mb-4">
          <ITText className="text-sm font-bold text-slate-800">
            {editing ? tt("catalog.edit") : tt("catalog.new")}
          </ITText>
          <ITGrid container columns={12} spacing={4}>
            <ITGrid item xs={12} md={6}>
              <ITInput
                name="name"
                label={tt("catalog.name")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
                autoFocus
              />
            </ITGrid>
            <ITGrid item xs={12}>
              <ITText className="text-[11px] font-bold text-slate-700">{tt("catalog.scopeTitle")}</ITText>
              <ITText className="text-[11px] text-slate-500">{tt("catalog.scopeHint")}</ITText>
              <div className="mt-2 flex flex-col gap-2">
                {departments.map((d) => {
                  const selected = d.id in scopeMap;
                  const subareas = d.subareas.filter((s) => s.active);
                  return (
                    <div key={d.id}>
                      <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-slate-700">
                        <input type="checkbox" checked={selected} onChange={() => toggleDepartment(d.id)} />
                        {d.name}
                      </label>
                      {selected && subareas.length > 0 && (
                        <div className="ml-6 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                          {subareas.map((s) => (
                            <label key={s.id} className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                              <input
                                type="checkbox"
                                checked={scopeMap[d.id].includes(s.id)}
                                onChange={() => toggleSubarea(d.id, s.id)}
                              />
                              {s.name}
                            </label>
                          ))}
                          <ITText className="text-[11px] italic text-slate-400">{tt("catalog.scopeWholeDepartment")}</ITText>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </ITGrid>
            <ITGrid item xs={12} md={6}>
              <ITFlex align="end" gap={2} className="h-full">
                <ITButton variant="outlined" color="secondary" onClick={close} className="mt-1">
                  <ITText className="font-bold text-[11px]">{tt("common:actions.cancel")}</ITText>
                </ITButton>
                <ITButton variant="filled" color="primary" onClick={save} disabled={!name.trim()} className="mt-1">
                  <ITText className="font-bold text-[11px]">{tt("common:actions.save")}</ITText>
                </ITButton>
              </ITFlex>
            </ITGrid>
          </ITGrid>
        </ITCard>
      )}

      <ITDataTable showViewToggle={false}
        columns={columns as any}
        fetchData={fetchData as any}
        reloadTrigger={reloadKey}
        size="lg"
        defaultItemsPerPage={25}
        itemsPerPageOptions={[25, 50, 100]}
        layout="fixed"
        density="compact"
        rowHeight={50}
        virtualized
        virtualizedMaxHeight={460}
      />

      <LangostinConfirm
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title={tt("catalog.deleteForever")}
        message={tt("catalog.deleteForeverConfirm", { name: toDelete?.name })}
        confirmLabel={tt("catalog.deleteForever")}
        cancelLabel={tt("common:actions.cancel")}
        variant="danger"
      />
    </AppPage>
  );
}
