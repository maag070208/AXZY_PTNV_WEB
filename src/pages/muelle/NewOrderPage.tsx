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
import { FaHistory, FaPlus, FaRegSave, FaTrash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  toFilePayload,
  type MuelleCatalogItem,
  type MuelleExpenseType,
  type MuelleMe,
  type MuelleOrderInput,
  type MuellePriority,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { StickyActions } from "@shared/ui/sticky-actions";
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
  const [attachments, setAttachments] = useState<File[]>([]);
  const [catalog, setCatalog] = useState<MuelleCatalogItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    muelleApi.me().then(setMe).catch((err) => setError(errorMessage(err)));
    muelleApi.catalog().then(setCatalog).catch(() => undefined);
  }, []);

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

  const canSubmit =
    Boolean(me?.permissions.canRequest) &&
    Boolean(me?.person.departmentId) &&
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

  const repeatPrevious = async () => {
    try {
      const previous = await muelleApi.orders("mine");
      if (previous.length === 0) return;
      const detail = await muelleApi.order(previous[0].id);
      setPriority(detail.priority);
      setExpenseType(detail.expenseType as MuelleExpenseType);
      setSupplier(detail.supplier ?? "");
      setJustification(detail.justification);
      setTicketRef(detail.ticketRef ?? "");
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

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("orders.form.title")}
      description={t("orders.description")}
      icon={<FaRegSave size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        <StickyActions>
          <ITButton
            variant="outlined"
            color="secondary"
            icon={<FaHistory size={11} />}
            label={t("orders.form.repeat")}
            onClick={() => void repeatPrevious()}
            disabled={saving}
          />
          <ITButton
            variant="outlined"
            color="secondary"
            label={t("common:actions.cancel")}
            onClick={() => navigate("/muelle/purchase-orders")}
            disabled={saving}
          />
          <ITButton
            variant="filled"
            color="primary"
            label={saving ? t("common:actions.saving") : t("orders.form.submit")}
            onClick={() => void submit()}
            disabled={!canSubmit || saving}
          />
        </StickyActions>

        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        {me && !me.permissions.canRequest && (
          <ITAlert variant="warning">{t("orders.form.noDepartment")}</ITAlert>
        )}

        <PanelCard title={t("orders.form.header")}>
          <ITGrid container columns={12} spacing={3}>
            <ITGrid item xs={12} md={3}>
              <ITSelect
                name="muellePriority"
                label={t("orders.form.priority")}
                options={PRIORITIES.map((value) => ({ value, label: tr(`priority.${value}`) }))}
                value={priority}
                onChange={(e) => setPriority(e.target.value as MuellePriority)}
              />
            </ITGrid>
            <ITGrid item xs={12} md={3}>
              <ITSelect
                name="muelleExpenseType"
                label={t("orders.form.expenseType")}
                options={EXPENSES.map((value) => ({ value, label: tr(`expenseType.${value}`) }))}
                value={expenseType}
                onChange={(e) => setExpenseType(e.target.value as MuelleExpenseType)}
              />
            </ITGrid>
            <ITGrid item xs={12} md={3}>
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
            <ITGrid item xs={12} md={3}>
              <ITInput
                name="muelleSupplier"
                label={t("orders.form.supplier")}
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
              />
            </ITGrid>
            <ITGrid item xs={12} md={6}>
              <ITInput
                name="muelleTicketRef"
                label={t("orders.form.ticketRef")}
                value={ticketRef}
                onChange={(e) => setTicketRef(e.target.value)}
              />
            </ITGrid>
            <ITGrid item xs={12} md={6}>
              <ITInput
                name="muelleUrgencyReason"
                label={t("orders.form.urgencyReason")}
                value={urgencyReason}
                onChange={(e) => setUrgencyReason(e.target.value)}
                required={needsUrgency}
              />
            </ITGrid>
            <ITGrid item xs={12}>
              <ITTextarea
                name="muelleJustification"
                label={t("orders.form.justification")}
                value={justification}
                rows={3}
                onChange={setJustification}
              />
            </ITGrid>
          </ITGrid>
        </PanelCard>

        <PanelCard
          title={t("orders.form.items")}
          actions={
            <ITButton
              variant="outlined"
              color="primary"
              size="sm"
              icon={<FaPlus size={10} />}
              label={t("orders.form.addItem")}
              onClick={() => setLines((current) => [...current, emptyLine()])}
            />
          }
        >
          <ITFlex direction="column" gap={4}>
            {lines.map((line, index) => {
              const suggestions =
                line.product.trim().length >= 2
                  ? catalog
                      .filter((item) =>
                        item.product.toLowerCase().includes(line.product.trim().toLowerCase())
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
                    <ITFlex direction="column" gap={1}>
                      <ITText className="text-[10px] text-slate-400">{t("orders.form.catalogHint")}</ITText>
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
                    </ITFlex>
                  )}

                  <ITFlex justify="between" align="center" gap={2}>
                    <ITText className="text-[11px] text-slate-500">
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

            <ITFlex justify="end" align="center" gap={2}>
              <ITText className="text-[12px] font-semibold text-slate-500">{t("orders.form.total")}</ITText>
              <ITText className="text-[16px] font-bold text-slate-800">{money(total, i18n.language)}</ITText>
            </ITFlex>
          </ITFlex>
        </PanelCard>

        <PanelCard title={t("orders.form.attachments")} description={t("orders.form.attachmentHint")}>
          <ITFlex direction="column" gap={2}>
            <ITFlex gap={2} wrap="wrap">
              <ITButton
                variant="outlined"
                color="secondary"
                size="sm"
                label={t("orders.form.chooseFile")}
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
          </ITFlex>
        </PanelCard>
      </ITFlex>
    </AppPage>
  );
}
