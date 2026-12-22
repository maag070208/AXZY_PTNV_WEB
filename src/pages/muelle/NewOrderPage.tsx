import { useEffect, useMemo, useRef, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITDatePicker,
  ITFlex,
  ITGrid,
  ITInput,
  ITInputNumber,
  ITSelect,
  ITText,
  ITTextarea,
} from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaPlus, FaTrash } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  toFilePayload,
  type MuelleCatalogItem,
  type MuelleExpenseType,
  type MuelleMe,
  type MuelleOrderInput,
  type MuelleOrderRoute,
  type MuelleOrderRow,
  type MuellePriority,
  type MuelleQuotation,
} from "@entities/muelle";
import { PanelCard } from "@shared/ui/panel-card";
import { newId } from "@shared/lib/newId";
import { dyn } from "@shared/i18n/dyn";
import { MUELLE_PAGE_CLASS, errorMessage, money, round2 } from "./shared";

const PRIORITIES: MuellePriority[] = ["Baja", "Media", "Alta", "Urgente"];
const EXPENSES: MuelleExpenseType[] = ["Operativo", "Capex", "Mantenimiento"];
const MAX_FILE_BYTES = 20 * 1024 * 1024;

interface Line {
  key: string;
  product: string;
  sku: string;
  quantity: string;
  unit: string;
  unitPrice: string;
}

const emptyLine = (): Line => ({
  key: newId(),
  product: "",
  sku: "",
  quantity: "1",
  unit: "pieza",
  unitPrice: "",
});

const toNumber = (value: string): number => {
  const parsed = Number.parseFloat(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function NewOrderPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const quotationId = params.get("quotation");
  const tr = dyn(t);
  const fileInput = useRef<HTMLInputElement>(null);

  const [me, setMe] = useState<MuelleMe | null>(null);
  const [priority, setPriority] = useState<MuellePriority>("Media");
  const [expenseType, setExpenseType] = useState<MuelleExpenseType>("Operativo");
  const [requiredDate, setRequiredDate] = useState<Date | null>(null);
  const [supplier, setSupplier] = useState("");
  const [justification, setJustification] = useState("");
  const [urgencyReason, setUrgencyReason] = useState("");
  const [ticketRef, setTicketRef] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  // Total cotizado por Compras (solo cuando la cotización trae varios renglones).
  const [quotedTotal, setQuotedTotal] = useState<number | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [catalog, setCatalog] = useState<MuelleCatalogItem[]>([]);
  const [route, setRoute] = useState<MuelleOrderRoute | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previous, setPrevious] = useState<MuelleOrderRow[]>([]);
  const [repeatId, setRepeatId] = useState("");
  const [quotation, setQuotation] = useState<MuelleQuotation | null>(null);

  useEffect(() => {
    muelleApi.me().then(setMe).catch((err) => setError(errorMessage(err)));
    muelleApi.orderRoute().then(setRoute).catch((err) => setError(errorMessage(err)));
    muelleApi.catalog().then(setCatalog).catch(() => undefined);
    muelleApi
      .orders("mine")
      .then((rows) => setPrevious(rows.slice(0, 30)))
      .catch(() => undefined);
  }, []);

  // Orden desde una cotización: se llena con la opción elegida (manual §8.4).
  useEffect(() => {
    if (!quotationId) return;
    muelleApi
      .quotation(quotationId)
      .then((row) => {
        const chosen = row.options.find((option) => option.id === row.chosenOptionId);
        if (row.status !== "ready" || !chosen) {
          setError(t("orders.form.quotationNotReady"));
          return;
        }
        setQuotation(row);
        const items = row.items.length > 0 ? row.items : [{ product: row.product, quantity: row.quantity, unit: row.unit }];
        // Con un solo renglón el total cotizado se vuelve precio unitario; con varios
        // se deja vacío (el total no se reparte solo) y se avisa el total cotizado.
        const breakdown = new Map(chosen.items.map((line) => [line.quotationItemId, line.unitPrice]));
        const hasBreakdown = breakdown.size > 0;
        setQuotedTotal(items.length > 1 && !hasBreakdown ? chosen.totalPrice : null);
        setSupplier(chosen.supplier);
        setJustification(row.details?.trim() || row.product);
        if (row.neededBy) setRequiredDate(new Date(`${row.neededBy.slice(0, 10)}T12:00:00`));
        setLines(
          items.map((item) => {
            const quantity = item.quantity && item.quantity > 0 ? item.quantity : 1;
            const itemId = "id" in item ? (item as { id: string }).id : null;
            const lineUnit = itemId ? breakdown.get(itemId) : undefined;
            const unitPrice =
              lineUnit !== undefined && lineUnit !== null
                ? String(lineUnit)
                : hasBreakdown
                  ? ""
                  : items.length === 1 && chosen.totalPrice !== null ? String(round2(chosen.totalPrice / quantity)) : "";
            return { ...emptyLine(), product: item.product, quantity: String(quantity), unit: item.unit, unitPrice };
          })
        );
      })
      .catch((err) => setError(errorMessage(err)));
    // `t` no cambia el arranque; solo se carga una vez por cotización.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotationId]);

  const total = useMemo(
    () => round2(lines.reduce((sum, line) => sum + toNumber(line.unitPrice) * toNumber(line.quantity), 0)),
    [lines]
  );

  const needsUrgency = priority === "Alta" || priority === "Urgente";

  const patchLine = (key: string, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const fillFromCatalog = (key: string, item: MuelleCatalogItem) =>
    patchLine(key, {
      product: item.product,
      sku: item.sku ?? "",
      unit: item.unit,
      unitPrice: item.unitPrice === null ? "" : String(item.unitPrice),
    });

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files);
    const tooLarge = incoming.some((file) => file.size > MAX_FILE_BYTES);
    if (tooLarge) {
      setError(t("orders.form.fileTooLarge"));
      return;
    }
    setAttachments((current) => [...current, ...incoming].slice(0, 5));
  };

  const selfSigns = Boolean(me && (me.roles.isHead || me.roles.isManager));
  const missingHead = Boolean(route && !selfSigns && route.head.length === 0);
  const missingPurchasing = Boolean(route && route.purchasing.length === 0);

  const canSubmit =
    !missingHead &&
    !missingPurchasing &&
    Boolean(me?.permissions.canCreateOrder) &&
    justification.trim().length > 0 &&
    lines.every((line) => line.product.trim() && toNumber(line.quantity) > 0) &&
    (!needsUrgency || urgencyReason.trim().length > 0);

  const submit = async () => {
    if (!canSubmit || saving) return;
    setSaving(true);
    setError(null);
    try {
      const files = await Promise.all(attachments.map(toFilePayload));
      const input: MuelleOrderInput = {
        priority,
        expenseType,
        requiredDate: requiredDate ? requiredDate.toISOString().slice(0, 10) : null,
        supplier: supplier.trim() || null,
        justification: justification.trim(),
        urgencyReason: urgencyReason.trim() || null,
        ticketRef: ticketRef.trim() || null,
        quotationId: quotation?.id ?? null,
        items: lines.map((line) => ({
          product: line.product.trim(),
          sku: line.sku.trim() || null,
          quantity: toNumber(line.quantity),
          unit: line.unit.trim() || "pieza",
          unitPrice: line.unitPrice.trim() === "" ? null : toNumber(line.unitPrice),
        })),
        attachments: files,
      };
      const created = await muelleApi.createOrder(input);
      navigate(`/muelle/purchase-orders/${created.id}`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };


  // "Repetir una solicitud anterior": copia tipo de gasto, proveedor, justificación
  // y renglones; NO prioridad, fecha ni motivo de urgencia (como en el zip).
  const repeatPrevious = async (orderId: string) => {
    setRepeatId(orderId);
    if (!orderId) return;
    try {
      const detail = await muelleApi.order(orderId);
      setExpenseType(detail.expenseType as MuelleExpenseType);
      setSupplier(detail.supplier ?? "");
      setJustification(detail.justification);
      setLines(
        detail.items.map((item) => ({
          key: newId(),
          product: item.product,
          sku: item.sku ?? "",
          quantity: String(item.quantity),
          unit: item.unit,
          unitPrice: item.unitPrice === null ? "" : String(item.unitPrice),
        }))
      );
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const budget = me?.person.budget ?? null;
  const overBudget = budget !== null && total > budget;
  const itemsCount = lines.filter((line) => line.product.trim()).length;

  const chip = (active: boolean) =>
    `cursor-pointer rounded-full border px-4 py-1.5 text-[13px] font-semibold transition ${
      active
        ? "border-transparent bg-[color:var(--color-primary)]! text-white!"
        : "border-slate-300 bg-white text-slate-700! hover:border-slate-400"
    }`;

  const readOnly = (label: string, value: string) => (
    <div className="min-w-0">
      <ITText className="mb-1 text-[11px] font-semibold text-slate-500">{label}</ITText>
      <div className="truncate rounded-lg bg-slate-100 px-3 py-2 text-[13px] text-slate-800">{value}</div>
    </div>
  );

  return (
    <div className={`${MUELLE_PAGE_CLASS} pt-6`}>
      <ITFlex direction="column" gap={4}>
        <ITFlex justify="between" align="end" gap={4} wrap="wrap">
          <div>
            <button
              type="button"
              onClick={() => navigate("/muelle/purchase-orders")}
              className="mb-2 flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-[color:var(--color-primary)]!"
            >
              <FaArrowLeft size={10} /> {t("orders.title")}
            </button>
            <ITText className="font-serif text-[30px] text-slate-800!">{t("orders.form.title")}</ITText>
          </div>
          {previous.length > 0 && !quotation && (
            <div className="w-full max-w-sm">
              <ITSelect
                name="muelleRepeat"
                label={t("orders.form.repeat")}
                options={[
                  { value: "", label: t("orders.form.repeatPick") },
                  ...previous.map((row) => ({ value: row.id, label: `${row.folio} · ${row.firstProduct}` })),
                ]}
                value={repeatId}
                onChange={(e) => void repeatPrevious(e.target.value)}
              />
            </div>
          )}
        </ITFlex>

        {quotation && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
            {t("orders.form.fromQuotation", { folio: quotation.folio, product: quotation.itemsCount > 1 ? `${quotation.product} +${quotation.itemsCount - 1}` : quotation.product })}
            {quotedTotal !== null && (
              <span className="mt-1 block font-semibold">
                {t("orders.form.quotedTotal", { total: money(quotedTotal, i18n.language) })}
              </span>
            )}
          </div>
        )}
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        {me && !me.person.departmentId && <ITAlert variant="warning">{t("orders.form.noDepartment")}</ITAlert>}
        {me && me.person.departmentId && !me.permissions.canCreateOrder && (
          <ITAlert variant="warning">{t("orders.form.notAllowed")}</ITAlert>
        )}
        {me?.permissions.canCreateOrder && missingHead && <ITAlert variant="warning">{t("orders.form.missingHead")}</ITAlert>}
        {me?.permissions.canCreateOrder && missingPurchasing && (
          <ITAlert variant="warning">{t("orders.form.missingPurchasing")}</ITAlert>
        )}

        <ITGrid container columns={12} spacing={4}>
          <ITGrid item xs={12} lg={8}>
            <ITFlex direction="column" gap={4}>
              <PanelCard title={t("orders.form.header")} description={t("orders.form.autoHint")}>
                <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {readOnly(t("orders.form.requester"), me?.person.name ?? "—")}
                  {readOnly(t("orders.form.area"), me?.person.departmentName ?? "—")}
                  {readOnly(t("orders.form.costCenter"), me?.person.costCenter ?? "—")}
                  {readOnly(t("orders.form.requestDate"), t("orders.form.automatic"))}
                </div>
                <ITGrid container columns={12} spacing={3}>
                  <ITGrid item xs={12} md={6}>
                    <ITText className="mb-1.5 text-[12px] font-semibold text-slate-600">{t("orders.form.priority")}</ITText>
                    <ITFlex gap={2} wrap="wrap">
                      {PRIORITIES.map((value) => (
                        <button key={value} type="button" className={chip(priority === value)} onClick={() => setPriority(value)}>
                          {tr(`priority.${value}`)}
                        </button>
                      ))}
                    </ITFlex>
                  </ITGrid>
                  <ITGrid item xs={12} md={6}>
                    <ITText className="mb-1.5 text-[12px] font-semibold text-slate-600">{t("orders.form.expenseType")}</ITText>
                    <ITFlex gap={2} wrap="wrap">
                      {EXPENSES.map((value) => (
                        <button key={value} type="button" className={chip(expenseType === value)} onClick={() => setExpenseType(value)}>
                          {tr(`expenseType.${value}`)}
                        </button>
                      ))}
                    </ITFlex>
                  </ITGrid>
                  <ITGrid item xs={12} md={6}>
                    <ITDatePicker
                      name="muelleRequiredDate"
                      label={t("orders.form.requiredDate")}
                      value={requiredDate ?? undefined}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value instanceof Date) setRequiredDate(value);
                      }}
                      className="w-full"
                    />
                  </ITGrid>
                  <ITGrid item xs={12} md={6}>
                    <ITInput
                      name="muelleSupplier"
                      label={t("orders.form.supplier")}
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                    />
                  </ITGrid>
                  {needsUrgency && (
                    <ITGrid item xs={12}>
                      <ITInput
                        name="muelleUrgencyReason"
                        label={t("orders.form.urgencyReason")}
                        value={urgencyReason}
                        onChange={(e) => setUrgencyReason(e.target.value)}
                        required
                      />
                    </ITGrid>
                  )}
                </ITGrid>
              </PanelCard>

              <PanelCard title={t("orders.form.items")} description={t("orders.form.catalogHint")}>
                <ITFlex direction="column" gap={3}>
                  {lines.map((line, index) => {
                    const suggestions =
                      line.product.trim().length >= 2
                        ? catalog
                            .filter(
                              (item) =>
                                item.product.toLowerCase().includes(line.product.trim().toLowerCase()) &&
                                item.product.toLowerCase() !== line.product.trim().toLowerCase()
                            )
                            .slice(0, 4)
                        : [];
                    return (
                      <ITFlex key={line.key} direction="column" gap={2} className="rounded-xl bg-slate-50/70 p-3">
                        <ITGrid container columns={12} spacing={2}>
                          <ITGrid item xs={12} md={4}>
                            <ITInput
                              name={`muelleProduct-${line.key}`}
                              label={index === 0 ? t("orders.detail.product") : undefined}
                              value={line.product}
                              onChange={(e) => patchLine(line.key, { product: e.target.value })}
                            />
                          </ITGrid>
                          <ITGrid item xs={6} md={2}>
                            <ITInput
                              name={`muelleSku-${line.key}`}
                              label={index === 0 ? t("orders.detail.sku") : undefined}
                              value={line.sku}
                              onChange={(e) => patchLine(line.key, { sku: e.target.value })}
                            />
                          </ITGrid>
                          <ITGrid item xs={6} md={2}>
                            <ITInputNumber
                              name={`muelleQty-${line.key}`}
                              label={index === 0 ? t("orders.detail.quantity") : undefined}
                              decimals={3}
                              min={0}
                              value={line.quantity === "" ? null : Number(line.quantity)}
                              onChange={(value) => patchLine(line.key, { quantity: String(value ?? "") })}
                            />
                          </ITGrid>
                          <ITGrid item xs={6} md={2}>
                            <ITInput
                              name={`muelleUnit-${line.key}`}
                              label={index === 0 ? t("orders.detail.unit") : undefined}
                              value={line.unit}
                              onChange={(e) => patchLine(line.key, { unit: e.target.value })}
                            />
                          </ITGrid>
                          <ITGrid item xs={6} md={2}>
                            <ITInputNumber
                              name={`muellePrice-${line.key}`}
                              label={index === 0 ? t("orders.detail.unitPrice") : undefined}
                              decimals={2}
                              prefix="$"
                              min={0}
                              value={line.unitPrice === "" ? null : Number(line.unitPrice)}
                              onChange={(value) => patchLine(line.key, { unitPrice: String(value ?? "") })}
                            />
                          </ITGrid>
                        </ITGrid>

                        {suggestions.length > 0 && (
                          <ITFlex gap={2} wrap="wrap">
                            {suggestions.map((item) => (
                              <ITButton
                                key={item.id}
                                variant="outlined"
                                color="secondary"
                                size="sm"
                                label={item.product}
                                onClick={() => fillFromCatalog(line.key, item)}
                              />
                            ))}
                          </ITFlex>
                        )}

                        <ITFlex justify="between" align="center" gap={2}>
                          <ITText className="text-[12px] font-semibold text-slate-700">
                            {money(toNumber(line.unitPrice) * toNumber(line.quantity), i18n.language)}
                          </ITText>
                          <ITButton
                            variant="outlined"
                            color="danger"
                            size="sm"
                            icon={<FaTrash size={10} />}
                            label={t("orders.form.remove")}
                            disabled={lines.length === 1}
                            onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                          />
                        </ITFlex>
                      </ITFlex>
                    );
                  })}

                  <ITFlex justify="between" align="center" gap={2} wrap="wrap">
                    <ITButton
                      variant="outlined"
                      color="primary"
                      size="sm"
                      icon={<FaPlus size={10} />}
                      label={t("orders.form.addItem")}
                      onClick={() => setLines((current) => [...current, emptyLine()])}
                    />
                    <ITFlex align="center" gap={2}>
                      <ITText className="text-[12px] text-slate-500">{t("orders.form.total")}</ITText>
                      <ITText className="text-[18px] font-bold text-slate-900">{money(total, i18n.language)}</ITText>
                    </ITFlex>
                  </ITFlex>
                </ITFlex>
              </PanelCard>

              <PanelCard title={t("orders.form.justification")}>
                <ITFlex direction="column" gap={3}>
                  <ITTextarea
                    name="muelleJustification"
                    label={t("orders.form.justificationHint")}
                    value={justification}
                    rows={3}
                    onChange={setJustification}
                  />
                  <ITInput
                    name="muelleTicketRef"
                    label={t("orders.form.ticketRef")}
                    value={ticketRef}
                    maxLength={40}
                    onChange={(e) => setTicketRef(e.target.value)}
                  />
                  <div>
                    <ITText className="mb-1.5 text-[12px] font-semibold text-slate-600">
                      {t("orders.form.attachments")} · {t("orders.form.attachmentHint")}
                    </ITText>
                    <ITFlex gap={2} wrap="wrap">
                      <ITButton
                        variant="outlined"
                        color="secondary"
                        size="sm"
                        label={t("orders.form.chooseFile")}
                        disabled={attachments.length >= 5}
                        onClick={() => fileInput.current?.click()}
                      />
                      {attachments.map((file) => (
                        <ITButton
                          key={`${file.name}-${file.size}`}
                          variant="outlined"
                          color="secondary"
                          size="sm"
                          icon={<FaTrash size={9} />}
                          label={file.name}
                          onClick={() => setAttachments((current) => current.filter((f) => f !== file))}
                        />
                      ))}
                    </ITFlex>
                    <input
                      ref={fileInput}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(event) => {
                        addFiles(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </div>
                </ITFlex>
              </PanelCard>
            </ITFlex>
          </ITGrid>

          <ITGrid item xs={12} lg={4}>
            <div className="sticky top-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <ITText className="mb-3 text-[16px] font-bold text-slate-800">{t("orders.form.summary")}</ITText>
              <ITFlex direction="column" gap={2} className="border-b border-slate-100 pb-3">
                <ITFlex justify="between">
                  <ITText className="text-[13px] text-slate-600">{t("orders.form.itemsCount")}</ITText>
                  <ITText className="text-[13px] font-bold text-slate-800">{itemsCount}</ITText>
                </ITFlex>
                <ITFlex justify="between">
                  <ITText className="text-[13px] text-slate-600">{t("orders.form.total")}</ITText>
                  <ITText className="text-[13px] font-bold text-slate-800">{money(total, i18n.language)}</ITText>
                </ITFlex>
                <ITFlex justify="between">
                  <ITText className="text-[13px] text-slate-600">{t("orders.form.areaBudget")}</ITText>
                  <ITText className="text-[13px] font-bold text-slate-800">{money(budget, i18n.language)}</ITText>
                </ITFlex>
                {overBudget && (
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-700">
                    {t("orders.form.overBudget")}
                  </div>
                )}
              </ITFlex>

              <ITText className="mb-2 mt-3 text-[13px] font-bold text-slate-800">{t("orders.form.route")}</ITText>
              {[
                { n: 1, label: t("orders.form.routeHead"), note: selfSigns ? t("orders.form.routeSelf") : route?.head.join(", ") },
                { n: 2, label: t("orders.form.routePurchasing"), note: route?.purchasing.join(", ") },
              ].map((stepRow) => (
                <ITFlex key={stepRow.n} align="center" gap={2} className="mb-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      stepRow.n === 1 ? "bg-[color:var(--color-primary)]! text-white" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {stepRow.n}
                  </span>
                  <ITText className="text-[13px] text-slate-700">{stepRow.label}</ITText>
                  {stepRow.note && <ITText className="text-[11px] text-slate-400">({stepRow.note})</ITText>}
                </ITFlex>
              ))}
              <ITText className="mb-4 text-[11px] text-slate-500">{t("orders.form.routeHint")}</ITText>

              <ITFlex direction="column" gap={2}>
                <ITButton
                  variant="filled"
                  color="primary"
                  className="w-full"
                  label={saving ? t("common:actions.saving") : t("orders.form.submit")}
                  onClick={() => void submit()}
                  disabled={!canSubmit || saving}
                />
                <ITButton
                  variant="outlined"
                  color="secondary"
                  className="w-full"
                  label={t("common:actions.cancel")}
                  onClick={() => navigate(quotation ? `/muelle/quotations/${quotation.id}` : "/muelle/purchase-orders")}
                  disabled={saving}
                />
              </ITFlex>
            </div>
          </ITGrid>
        </ITGrid>
      </ITFlex>
    </div>
  );
}
