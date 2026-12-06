import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITChip, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaPen } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { PanelCard } from "@shared/ui/panel-card";
import { usePolicies } from "../model/useAdminData";
import type { CancellationPolicy } from "../model/types";
import PolicyDialog from "./PolicyDialog";
import PolicyLine from "./PolicyLine";

interface Props {
  newSignal: number;
}

/** Lista de políticas de cancelación (incluye inactivas) con alta/edición en diálogo. */
export default function PoliciesTab({ newSignal }: Props) {
  const { t } = useTranslation("reception");
  const [reloadKey, setReloadKey] = useState(0);
  const { policies, error } = usePolicies(true, reloadKey);
  const [dialog, setDialog] = useState<{ open: boolean; policy: CancellationPolicy | null }>({ open: false, policy: null });

  useEffect(() => {
    if (newSignal > 0) setDialog({ open: true, policy: null });
  }, [newSignal]);

  return (
    <>
      <PanelCard title={t("policies.title")} description={t("policies.description")}>
        {error && <ITAlert variant="error">{error}</ITAlert>}
        {policies.length === 0 ? (
          <ITText muted className="!text-[12.5px]">
            {t("policies.empty")}
          </ITText>
        ) : (
          <ITStack spacing={0} divider={<ITDivider />}>
            {policies.map((policy) => (
              <ITFlex key={policy.id} align="center" justify="between" gap={3} wrap="wrap" className="py-2.5">
                <ITStack spacing={0.5} className="min-w-0">
                  <ITFlex align="center" gap={2}>
                    <ITText className="!text-[13px] font-semibold text-slate-800">{policy.name}</ITText>
                    <ITChip size="sm" variant="soft" color={policy.active ? "success" : "gray"} label={policy.active ? t("rates.activeLabel") : t("rates.inactiveLabel")} />
                  </ITFlex>
                  <PolicyLine policy={policy} />
                </ITStack>
                <ITButton size="sm" variant="outlined" color="gray" icon={<FaPen size={11} />} label={t("detail.edit")} onClick={() => setDialog({ open: true, policy })} />
              </ITFlex>
            ))}
          </ITStack>
        )}
      </PanelCard>
      <PolicyDialog
        open={dialog.open}
        policy={dialog.policy}
        onClose={() => setDialog({ open: false, policy: null })}
        onSaved={() => {
          setDialog({ open: false, policy: null });
          setReloadKey((key) => key + 1);
        }}
      />
    </>
  );
}
