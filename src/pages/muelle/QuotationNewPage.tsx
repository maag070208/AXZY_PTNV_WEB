import { useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITDatePicker,
  ITFlex,
  ITGrid,
  ITInput,
  ITText,
  ITTextarea,
} from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaPaperPlane, FaPlus, FaTrash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi } from "@entities/muelle";
import { newId } from "@shared/lib/newId";
import { AppPage } from "@shared/ui/app-page";
import { MUELLE_PAGE_CLASS, errorMessage } from "./shared";

const toIsoDate = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

interface ItemRow {
  key: string;
  product: string;
  quantity: string;
  unit: string;
  notes: string;
}

const emptyItem = (): ItemRow => ({ key: newId(), product: "", quantity: "1", unit: "pza", notes: "" });

const MAX_ITEMS = 50;

export default function QuotationNewPage() {
  const { t } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [items, setItems] = useState<ItemRow[]>([emptyItem()]);
  const [neededBy, setNeededBy] = useState("");
  const [details, setDetails] = useState("");
  const [suggestedSupplier, setSuggestedSupplier] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patchItem = (key: string, patch: Partial<ItemRow>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const canSubmit =
    items.length > 0 &&
    items.every((item) => item.product.trim().length > 0 && Number(item.quantity) > 0 && item.unit.trim().length > 0);

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const created = await muelleApi.createQuotation({
        items: items.map((item) => ({
          product: item.product.trim(),
          quantity: Number(item.quantity),
          unit: item.unit.trim(),
          notes: item.notes.trim() || null,
        })),
        neededBy: neededBy || null,
        details: details.trim() || null,
        suggestedSupplier: suggestedSupplier.trim() || null,
      });
      navigate(`/muelle/quotations/${created.id}`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("quotations.newTitle")}
      description={t("quotations.newDescription")}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        <ITCard>
          <ITFlex direction="column" gap={4}>
            <ITFlex direction="column" gap={2}>
              <ITText className="text-[13px] font-bold text-slate-700">{t("quotations.form.items")}</ITText>
              {items.map((item, index) => (
                <ITFlex key={item.key} direction="column" gap={2} className="rounded-xl bg-slate-50/70 p-3">
                  <ITGrid container columns={12} spacing={2}>
                    <ITGrid item xs={12} md={6}>
                      <ITInput
                        name={`muelleQuoteProduct-${item.key}`}
                        label={index === 0 ? t("quotations.form.product") : undefined}
                        placeholder={t("quotations.form.product")}
                        value={item.product}
                        maxLength={200}
                        onChange={(e) => patchItem(item.key, { product: e.target.value })}
                        required
                      />
                    </ITGrid>
                    <ITGrid item xs={6} md={2}>
                      <ITInput
                        name={`muelleQuoteQuantity-${item.key}`}
                        type="number"
                        min={0}
                        label={index === 0 ? t("quotations.form.quantity") : undefined}
                        placeholder={t("quotations.form.quantity")}
                        value={item.quantity}
                        onChange={(e) => patchItem(item.key, { quantity: e.target.value })}
                        required
                      />
                    </ITGrid>
                    <ITGrid item xs={6} md={2}>
                      <ITInput
                        name={`muelleQuoteUnit-${item.key}`}
                        label={index === 0 ? t("quotations.form.unit") : undefined}
                        placeholder={t("quotations.form.unit")}
                        value={item.unit}
                        maxLength={30}
                        onChange={(e) => patchItem(item.key, { unit: e.target.value })}
                        required
                      />
                    </ITGrid>
                    <ITGrid item xs={12} md={2}>
                      <ITButton
                        variant="outlined"
                        color="danger"
                        size="sm"
                        icon={<FaTrash size={10} />}
                        label={t("quotations.form.removeItem")}
                        disabled={items.length === 1}
                        onClick={() => setItems((current) => current.filter((i) => i.key !== item.key))}
                      />
                    </ITGrid>
                  </ITGrid>
                  <ITInput
                    name={`muelleQuoteNotes-${item.key}`}
                    placeholder={t("quotations.form.itemNotes")}
                    value={item.notes}
                    maxLength={300}
                    onChange={(e) => patchItem(item.key, { notes: e.target.value })}
                  />
                </ITFlex>
              ))}
              <div>
                <ITButton
                  variant="outlined"
                  color="primary"
                  size="sm"
                  icon={<FaPlus size={10} />}
                  label={t("quotations.form.addItem")}
                  disabled={items.length >= MAX_ITEMS}
                  onClick={() => setItems((current) => [...current, emptyItem()])}
                />
              </div>
            </ITFlex>
            <ITGrid container columns={12} spacing={3}>
              <ITGrid item xs={12} md={6}>
              <ITDatePicker
                name="muelleQuoteNeededBy"
                label={t("quotations.form.neededBy")}
                value={neededBy ? new Date(`${neededBy}T12:00:00`) : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setNeededBy(value instanceof Date ? toIsoDate(value) : "");
                }}
                className="w-full"
              />
              </ITGrid>
            </ITGrid>
            <ITInput
              name="muelleQuoteSupplier"
              label={t("quotations.form.suggestedSupplier")}
              value={suggestedSupplier}
              maxLength={120}
              onChange={(e) => setSuggestedSupplier(e.target.value)}
            />
            <ITTextarea
              name="muelleQuoteDetails"
              label={t("quotations.form.details")}
              value={details}
              rows={3}
              onChange={setDetails}
            />
            <ITFlex justify="between" gap={2}>
              <ITButton
                variant="outlined"
                color="secondary"
                icon={<FaArrowLeft size={11} />}
                label={t("common:actions.back")}
                disabled={saving}
                onClick={() => navigate("/muelle/quotations")}
              />
              <ITButton
                variant="filled"
                color="primary"
                icon={<FaPaperPlane size={11} />}
                label={t("quotations.submit")}
                disabled={!canSubmit || saving}
                onClick={() => void submit()}
              />
            </ITFlex>
          </ITFlex>
        </ITCard>
      </ITFlex>
    </AppPage>
  );
}
