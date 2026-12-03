import {
  ITAlert,
  ITButton,
  ITDialog,
  ITFlex,
  ITInput,
  ITSelect,
  ITText,
} from "@axzydev/axzy_ui_system";
import { AppPage } from "@shared/ui/app-page";
import { FaMapMarkerAlt, FaPlus } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  SubareasTable,
  useSubareasCrud,
} from "@features/subarea/subareas-crud";
import { useGoBack } from "@shared/lib/useGoBack";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";

export default function SubareasPage() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { t: tt } = useTranslation(["subareas", "common"]);

  const crud = useSubareasCrud();

  const departmentOptions = crud.departments.map((d) => ({
    value: d.id,
    label: d.name,
  }));

  return (
    <AppPage className="m-0! p-0! px-8! min-w-full! pb-12!"
      noPadding
      title={tt("list.title")}
      description={tt("list.description")}
      backAction={() => goBack("/")}
      icon={<FaMapMarkerAlt size={20} />}
      breadcrumbs={[
        { label: tt("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: tt("list.breadcrumb") },
      ]}
      actions={
        <ITButton
          variant="filled"
          color="primary"
          onClick={() => crud.setCreateOpen(true)}
        >
          <ITFlex align="center" gap={1}>
            <FaPlus size={12} />
            <ITText className="font-bold text-[11px]">{tt("list.new")}</ITText>
          </ITFlex>
        </ITButton>
      }
    >
      {crud.error && (
        <ITAlert variant="error" dismissible onDismiss={() => crud.setError(null)}>
          {crud.error}
        </ITAlert>
      )}

      <SubareasTable
        departments={crud.allDepartments}
        fetchData={crud.fetchTableData}
        reloadKey={crud.reloadKey}
        onEdit={crud.openEdit}
        onReactivate={crud.handleReactivate}
        onDelete={crud.setSubareaToDelete}
      />

      <ITDialog
        isOpen={crud.createOpen}
        onClose={() => crud.setCreateOpen(false)}
        className="it-dialog-panel"
        title={tt("list.new")}
      >
        <ITFlex direction="column" gap={3}>
          <ITSelect
            name="newDepartmentId"
            label={tt("list.colDepartment")}
            options={departmentOptions}
            value={crud.newDepartmentId}
            onChange={(e) => crud.setNewDepartmentId(e.target.value)}
            placeholder={tt("list.departmentPlaceholder")}
          />
          <ITInput
            name="newName"
            label={tt("list.colName")}
            value={crud.newName}
            onChange={(e) => crud.setNewName(e.target.value)}
            placeholder={tt("list.newPlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && crud.handleCreate()}
          />
          <ITInput
            name="newSortOrder"
            type="number"
            label={tt("list.sortOrder")}
            value={crud.newSortOrder}
            onChange={(e) => crud.setNewSortOrder(e.target.value)}
          />
          <ITFlex justify="end" gap={2}>
            <ITButton variant="outlined" onClick={() => crud.setCreateOpen(false)}>
              {tt("common:actions.cancel")}
            </ITButton>
            <ITButton
              variant="filled"
              color="primary"
              onClick={crud.handleCreate}
              disabled={!crud.newName.trim() || !crud.newDepartmentId}
            >
              <ITFlex align="center" gap={1}>
                <FaPlus size={12} />
                <ITText className="font-bold text-[11px]">{tt("list.create")}</ITText>
              </ITFlex>
            </ITButton>
          </ITFlex>
        </ITFlex>
      </ITDialog>

      <ITDialog
        isOpen={!!crud.subareaToEdit}
        onClose={() => crud.setSubareaToEdit(null)}
        className="it-dialog-panel"
        title={tt("list.editTitle")}
      >
        <ITFlex direction="column" gap={3}>
          <ITInput
            name="editName"
            value={crud.editName}
            onChange={(e) => crud.setEditName(e.target.value)}
            placeholder={tt("list.editPlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && crud.handleUpdate()}
            autoFocus
          />
          <ITInput
            name="editSortOrder"
            type="number"
            label={tt("list.sortOrder")}
            value={crud.editSortOrder}
            onChange={(e) => crud.setEditSortOrder(e.target.value)}
          />
          <ITFlex justify="end" gap={2}>
            <ITButton variant="outlined" onClick={() => crud.setSubareaToEdit(null)}>
              {tt("common:actions.cancel")}
            </ITButton>
            <ITButton
              variant="filled"
              color="primary"
              onClick={crud.handleUpdate}
              disabled={!crud.editName.trim()}
            >
              <ITText className="font-bold text-[11px]">{tt("common:actions.save")}</ITText>
            </ITButton>
          </ITFlex>
        </ITFlex>
      </ITDialog>

      <ConfirmDialog
        isOpen={!!crud.subareaToDelete}
        onClose={() => crud.setSubareaToDelete(null)}
        onConfirm={crud.confirmDelete}
        title={crud.subareaToDelete?.active ? tt("list.delete") : tt("list.deleteForever")}
        message={
          crud.subareaToDelete?.active
            ? tt("list.deleteActive", { name: crud.subareaToDelete?.name })
            : tt("list.deleteForeverMsg", { name: crud.subareaToDelete?.name })
        }
        confirmLabel={crud.subareaToDelete?.active ? tt("common:actions.delete") : tt("list.deleteForever")}
        cancelLabel={tt("common:actions.cancel")}
        variant="danger"
      />
    </AppPage>
  );
}
