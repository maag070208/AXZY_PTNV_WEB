import { useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaCheck, FaPlus, FaTrash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleApi, type MuelleOrderDetail } from "@entities/muelle";
import { PanelCard } from "@shared/ui/panel-card";
import { errorMessage, money } from "./shared";

interface Props {
  order: MuelleOrderDetail;
  onChange: (order: MuelleOrderDetail) => void;
}

/**
 * v3: Compras cotiza dentro de la requisición. Agrega proveedores, elige la mejor
 * y autoriza la requisición con "Aprobar". Solo se edita en `pending_purchasing`.
 */
export function PurchaseQuotesPanel({ order, onChange }: Props) {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [supplierName, setSupplierName] = useState("");
  const [totalPrice, setTotalPrice] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editable = order.canQuote;
  const quotes = order.purchaseQuotes;

  const run = async (action: () => Promise<MuelleOrderDetail>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    const price = Number(totalPrice);
    await run(async () => {
      const updated = await muelleApi.addPurchaseQuote(order.id, {
        supplierName: supplierName.trim(),
        totalPrice: price,
        deliveryDays: deliveryDays ? Number(deliveryDays) : null,
        notes: notes.trim() || undefined,
      });
      setSupplierName("");
      setTotalPrice("");
      setDeliveryDays("");
      setNotes("");
      return updated;
    });
  };

  if (quotes.length === 0 && !editable) return null;

  return (
    <PanelCard>
      <ITText className="mb-1 text-[14px] font-bold text-slate-800">
        {t("orders.quotes.title")}
      </ITText>
      <ITText className="mb-3 text-[12px] text-slate-500">{t("orders.quotes.hint")}</ITText>

      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}

      {quotes.length === 0 ? (
        <ITText className="text-[12px] text-slate-500">{t("orders.quotes.empty")}</ITText>
      ) : (
        <ul className="mb-3 divide-y divide-slate-100">
          {quotes.map((quote) => (
            <li key={quote.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <ITText className="font-semibold text-slate-800">
                  {quote.supplierName}
                  {quote.chosen && (
                    <span className="ml-2 rounded bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
                      {t("orders.quotes.chosen")}
                    </span>
                  )}
                </ITText>
                <ITText className="text-[12px] text-slate-500">
                  {money(quote.totalPrice, i18n.language)}
                  {quote.deliveryDays !== null && ` · ${t("orders.quotes.delivery", { days: quote.deliveryDays })}`}
                  {quote.notes && ` · ${quote.notes}`}
                </ITText>
              </div>
              {editable && (
                <ITFlex gap={2}>
                  {!quote.chosen && (
                    <ITButton
                      variant="outlined"
                      color="primary"
                      icon={<FaCheck size={10} />}
                      label={t("orders.quotes.choose")}
                      disabled={busy}
                      onClick={() => void run(() => muelleApi.choosePurchaseQuote(order.id, quote.id))}
                    />
                  )}
                  <ITButton
                    variant="outlined"
                    color="danger"
                    icon={<FaTrash size={10} />}
                    label={t("orders.quotes.remove")}
                    disabled={busy}
                    onClick={() => void run(() => muelleApi.removePurchaseQuote(order.id, quote.id))}
                  />
                </ITFlex>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
          <ITInput
            name="quoteSupplier"
            label={t("orders.quotes.supplier")}
            value={supplierName}
            onChange={(event) => setSupplierName(event.target.value)}
          />
          <ITInput
            name="quoteTotal"
            label={t("orders.quotes.total")}
            value={totalPrice}
            onChange={(event) => setTotalPrice(event.target.value)}
          />
          <ITInput
            name="quoteDays"
            label={t("orders.quotes.days")}
            value={deliveryDays}
            onChange={(event) => setDeliveryDays(event.target.value)}
          />
          <ITInput
            name="quoteNotes"
            label={t("orders.quotes.notes")}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <div className="md:col-span-4">
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaPlus size={10} />}
              label={t("orders.quotes.add")}
              disabled={busy || !supplierName.trim() || !(Number(totalPrice) > 0)}
              onClick={() => void add()}
            />
          </div>
        </div>
      )}
    </PanelCard>
  );
}
