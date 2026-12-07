import { useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITDatePicker,
  ITFlex,
  ITGrid,
  ITInput,
  ITTextarea,
} from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaPaperPlane } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { MUELLE_PAGE_CLASS, errorMessage } from "./shared";

const toIsoDate = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export default function QuotationNewPage() {
  const { t } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [product, setProduct] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pza");
  const [neededBy, setNeededBy] = useState("");
  const [details, setDetails] = useState("");
  const [suggestedSupplier, setSuggestedSupplier] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = product.trim().length > 0 && Number(quantity) > 0 && unit.trim().length > 0;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const created = await muelleApi.createQuotation({
        product: product.trim(),
        quantity: Number(quantity),
        unit: unit.trim(),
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
            <ITInput
              name="muelleQuoteProduct"
              label={t("quotations.form.product")}
              value={product}
              maxLength={200}
              onChange={(e) => setProduct(e.target.value)}
              required
            />
            <ITGrid container columns={12} spacing={3}>
              <ITGrid item xs={12} md={3}>
              <ITInput
                name="muelleQuoteQuantity"
                type="number"
                min={0}
                label={t("quotations.form.quantity")}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
              </ITGrid>
              <ITGrid item xs={12} md={3}>
              <ITInput
                name="muelleQuoteUnit"
                label={t("quotations.form.unit")}
                value={unit}
                maxLength={30}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
              </ITGrid>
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
