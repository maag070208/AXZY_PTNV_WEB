import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ITAlert, ITButton, ITText } from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaPrint } from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, type MuelleOrderDetail } from "@entities/muelle";
import { useGoBack } from "@shared/lib/useGoBack";
import { dyn } from "@shared/i18n/dyn";
import { ORDER_STEPS, errorMessage, formatDate, formatDateTime, latestSignature, money } from "./shared";

export default function OrderPrintPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const tr = dyn(t);
  const [order, setOrder] = useState<MuelleOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    muelleApi
      .order(id)
      .then(setOrder)
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  const page = (
    <div className="muelle-print-root px-4 py-6">
      <style>{`
        /* La hoja se monta en un portal: en pantalla cubre la app y al
           imprimir se oculta el layout (#root) para que salga SOLO la hoja. */
        .muelle-print-root {
          position: fixed;
          inset: 0;
          z-index: 60;
          overflow: auto;
          background: #f1f5f9;
        }
        @media print {
          @page { size: letter; margin: 12mm; }
          body { background: #fff !important; }
          #root { display: none !important; }
          .muelle-print-root {
            position: static !important;
            overflow: visible !important;
            background: #fff !important;
            padding: 0 !important;
          }
          .muelle-no-print { display: none !important; }
          .muelle-sheet { box-shadow: none !important; margin: 0 !important; width: 100% !important; border: none !important; }
          .muelle-sheet table { page-break-inside: auto; }
          .muelle-sheet tr { page-break-inside: avoid; }
        }
      `}</style>

      <div className="muelle-no-print mx-auto mb-4 flex max-w-[820px] flex-wrap items-center justify-between gap-3">
        <ITButton
          variant="outlined"
          color="secondary"
          icon={<FaArrowLeft size={11} />}
          label={t("common:actions.back")}
          onClick={() => (order ? goBack(`/muelle/purchase-orders/${id}`) : navigate("/muelle/purchase-orders"))}
        />
        <ITText className="text-[12px] text-slate-500">{t("orders.print.hint")}</ITText>
        <ITButton
          variant="filled"
          color="primary"
          icon={<FaPrint size={11} />}
          label={t("orders.print.print")}
          onClick={() => window.print()}
          disabled={!order}
        />
      </div>

      {error && (
        <div className="muelle-no-print mx-auto max-w-[820px]">
          <ITAlert variant="error">{error}</ITAlert>
        </div>
      )}

      {order && (
        <div className="muelle-sheet mx-auto max-w-[820px] rounded-2xl bg-white p-10 shadow-lg">
          <header className="flex items-start justify-between gap-6 border-b border-slate-300 pb-4">
            <div>
              <ITText className="text-[22px] font-black tracking-tight text-slate-900">Muelle</ITText>
              <ITText className="text-[11px] text-slate-500">Puerto Nuevo Hotel &amp; Villas</ITText>
            </div>
            <div className="text-right">
              <ITText className="text-[15px] font-bold text-slate-900">
                {order.purchaseOrderNumber ? t("orders.print.purchaseOrder") : t("orders.print.document")}
              </ITText>
              {order.purchaseOrderNumber && (
                <ITText className="text-[12px] font-semibold text-slate-800">{order.purchaseOrderNumber}</ITText>
              )}
              <ITText className="text-[12px] text-slate-600">
                {t("orders.print.folio")} {order.folio}
              </ITText>
              <ITText className="text-[11px] text-slate-500">{tr(`status.${order.status}`)}</ITText>
            </div>
          </header>

          <section className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2 md:grid-cols-4">
            <PrintField label={t("orders.detail.requester")} value={order.requesterName} />
            <PrintField label={t("orders.detail.area")} value={order.departmentName} />
            <PrintField label={t("orders.detail.costCenter")} value={order.costCenter ?? "—"} />
            <PrintField label={t("orders.detail.date")} value={formatDate(order.createdAt, i18n.language)} />
            <PrintField label={t("orders.detail.priority")} value={tr(`priority.${order.priority}`)} />
            <PrintField label={t("orders.detail.expenseType")} value={tr(`expenseType.${order.expenseType}`)} />
            <PrintField
              label={t("orders.detail.requiredDate")}
              value={formatDate(order.requiredDate, i18n.language)}
            />
            <PrintField label={order.purchaseOrderNumber ? t("orders.detail.supplierFinal") : t("orders.detail.supplier")} value={order.supplier ?? "—"} />
            <PrintField label={t("orders.detail.ticketRef")} value={order.ticketRef ?? "—"} />
          </section>

          <table className="mt-6 w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-slate-300">
                <th className="py-1 text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.product")}
                </th>
                <th className="py-1 text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.sku")}
                </th>
                <th className="py-1 text-right text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.quantity")}
                </th>
                <th className="py-1 text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.unit")}
                </th>
                <th className="py-1 text-right text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.unitPrice")}
                </th>
                <th className="py-1 text-right text-[10px] font-bold uppercase text-slate-500">
                  {t("orders.detail.amount")}
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-slate-200">
                  <td className="py-1 text-[11px] text-slate-800">{item.product}</td>
                  <td className="py-1 font-mono text-[10px] text-slate-500">{item.sku ?? ""}</td>
                  <td className="py-1 text-right text-[11px] text-slate-700">{item.quantity}</td>
                  <td className="py-1 text-[11px] text-slate-700">{item.unit}</td>
                  <td className="py-1 text-right text-[11px] text-slate-700">
                    {money(item.unitPrice, i18n.language)}
                  </td>
                  <td className="py-1 text-right text-[11px] font-semibold text-slate-800">
                    {money(item.amount, i18n.language)}
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={5} className="py-2 text-right text-[11px] font-bold text-slate-600">
                  {t("orders.detail.total")}
                </td>
                <td className="py-2 text-right text-[13px] font-black text-slate-900">
                  {money(order.total, i18n.language)}
                </td>
              </tr>
            </tbody>
          </table>

          <section className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <PrintLabel>{t("orders.detail.justification")}</PrintLabel>
              <p className="m-0 whitespace-pre-wrap text-[11px] text-slate-700">{order.justification}</p>
              {order.urgencyReason && (
                <>
                  <PrintLabel className="mt-2">{t("orders.detail.urgencyReason")}</PrintLabel>
                  <p className="m-0 whitespace-pre-wrap text-[11px] text-slate-700">
                    {order.urgencyReason}
                  </p>
                </>
              )}
            </div>
            <div>
              <PrintLabel>{order.purchaseOrderNumber ? t("orders.detail.supplierFinal") : t("orders.detail.supplier")}</PrintLabel>
              <p className="m-0 text-[11px] text-slate-700">{order.supplier ?? "—"}</p>
            </div>
          </section>

          <section className="mt-6">
            <PrintLabel>{t("orders.detail.signatures")}</PrintLabel>
            <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-5">
              {ORDER_STEPS.map((step) => {
                const signature = latestSignature(order.signatures, step);
                return (
                  <div key={step} className="rounded border border-slate-300 px-3 py-2">
                    <p className="m-0 text-[9px] font-bold uppercase text-slate-500">
                      {tr(`step.${step}`)}
                    </p>
                    <p className="m-0 mt-4 text-[10px] font-semibold text-slate-800">
                      {signature?.personName ?? "—"}
                    </p>
                    <p className="m-0 text-[9px] text-slate-500">
                      {signature
                        ? `${tr(`action.${signature.action}`)} · ${formatDateTime(signature.createdAt, i18n.language)}`
                        : "—"}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <footer className="mt-6 flex justify-between border-t border-slate-200 pt-2 text-[9px] text-slate-400">
            <span>Muelle · {formatDate(order.createdAt, i18n.language)}</span>
            <span>{order.folio}</span>
          </footer>
        </div>
      )}
    </div>
  );

  return createPortal(page, document.body);
}

function PrintField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <ITText className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </ITText>
      <ITText className="block text-[11px] font-semibold text-slate-800">{value}</ITText>
    </div>
  );
}

function PrintLabel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <ITText
      className={`mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 ${className}`}
    >
      {children}
    </ITText>
  );
}
