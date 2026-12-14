import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaStore } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleV3Api, type MuelleSupplier, type MuelleSupplierInput } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDate, money } from "./shared";

const EMPTY: MuelleSupplierInput = { name: "" };

export default function SuppliersPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [rows, setRows] = useState<MuelleSupplier[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MuelleSupplier | null | "new">(null);
  const [form, setForm] = useState<MuelleSupplierInput>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    muelleV3Api
      .suppliers(query, true)
      .then(setRows)
      .catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const canEdit = rows.some((row) => row.canEdit);

  const open = (supplier: MuelleSupplier | "new") => {
    setEditing(supplier);
    setForm(supplier === "new" ? EMPTY : { ...supplier });
    setError(null);
  };

  const set = (key: keyof MuelleSupplierInput) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload: MuelleSupplierInput = {
        ...form,
        name: form.name.trim(),
        email: form.email || null,
      };
      if (editing === "new") await muelleV3Api.createSupplier(payload);
      else if (editing) await muelleV3Api.updateSupplier(editing.id, payload);
      setEditing(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.suppliers.title")}
      description={t("v3.suppliers.description")}
      icon={<FaStore size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <div className="w-full max-w-sm">
            <ITInput
              name="supplierSearch"
              label={t("v3.suppliers.search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {canEdit && (
            <ITButton variant="filled" color="primary" label={t("v3.suppliers.add")} onClick={() => open("new")} />
          )}
        </ITFlex>

        <PanelCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2">{t("v3.suppliers.name")}</th>
                  <th>{t("v3.suppliers.category")}</th>
                  <th>{t("v3.suppliers.contact")}</th>
                  <th>{t("v3.suppliers.terms")}</th>
                  <th className="text-right">{t("v3.suppliers.purchases")}</th>
                  <th className="text-right">{t("v3.suppliers.amount")}</th>
                  <th>{t("v3.suppliers.lastPurchase")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={`border-t border-slate-100 ${row.active ? "" : "opacity-50"}`}>
                    <td className="py-2 font-semibold text-slate-800">
                      {row.name}
                      {!row.active && <span className="ml-2 text-[11px] text-slate-500">{t("v3.suppliers.inactive")}</span>}
                    </td>
                    <td>{row.category ?? "—"}</td>
                    <td>{row.contactName ?? "—"}</td>
                    <td>{row.paymentTerms ?? "—"}</td>
                    <td className="text-right">{row.purchasesCount}</td>
                    <td className="text-right">{money(row.purchasedAmount, i18n.language)}</td>
                    <td>{row.lastPurchaseAt ? formatDate(row.lastPurchaseAt, i18n.language) : "—"}</td>
                    <td className="text-right">
                      {row.canEdit && (
                        <ITButton variant="outlined" color="primary" label={t("common:actions.edit")} onClick={() => open(row)} />
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      {t("v3.suppliers.empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </PanelCard>

        {editing !== null && (
          <PanelCard>
            <ITText className="mb-3 text-[14px] font-bold text-slate-800">
              {editing === "new" ? t("v3.suppliers.add") : t("v3.suppliers.edit")}
            </ITText>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <ITInput name="name" label={t("v3.suppliers.name")} value={form.name} onChange={set("name")} />
              <ITInput name="category" label={t("v3.suppliers.category")} value={form.category ?? ""} onChange={set("category")} />
              <ITInput name="contactName" label={t("v3.suppliers.contact")} value={form.contactName ?? ""} onChange={set("contactName")} />
              <ITInput name="phone" label={t("v3.suppliers.phone")} value={form.phone ?? ""} onChange={set("phone")} />
              <ITInput name="email" label={t("v3.suppliers.email")} value={form.email ?? ""} onChange={set("email")} />
              <ITInput name="taxId" label={t("v3.suppliers.taxId")} value={form.taxId ?? ""} onChange={set("taxId")} />
              <ITInput name="paymentTerms" label={t("v3.suppliers.terms")} value={form.paymentTerms ?? ""} onChange={set("paymentTerms")} />
              <ITInput name="notes" label={t("v3.suppliers.notes")} value={form.notes ?? ""} onChange={set("notes")} />
              <label className="flex items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={form.active ?? true}
                  onChange={(event) => setForm((prev) => ({ ...prev, active: event.target.checked }))}
                />
                {t("v3.suppliers.active")}
              </label>
            </div>
            <ITFlex gap={2} className="mt-3">
              <ITButton variant="filled" color="primary" label={t("common:actions.save")} disabled={busy || !form.name.trim()} onClick={() => void save()} />
              <ITButton variant="outlined" color="primary" label={t("common:actions.cancel")} onClick={() => setEditing(null)} />
            </ITFlex>
          </PanelCard>
        )}
      </ITFlex>
    </AppPage>
  );
}
