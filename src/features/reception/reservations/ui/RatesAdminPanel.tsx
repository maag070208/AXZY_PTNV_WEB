import { TabBar, type TabBarItem } from "@shared/ui/tab-bar";
import { ITFlex } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import RatesTab from "./RatesTab";
import PackagesTab from "./PackagesTab";
import PoliciesTab from "./PoliciesTab";
import QuotasTab from "./QuotasTab";
import SettingsTab from "./SettingsTab";

export type RatesAdminTab = "rates" | "packages" | "policies" | "quotas" | "settings";

interface Props {
  tab: RatesAdminTab;
  onTabChange: (tab: RatesAdminTab) => void;
  /** Cada incremento abre el alta de la pestaña activa (el botón vive en la cabecera de la página). */
  newSignal: number;
}

/** Administración de tarifas, paquetes, políticas, cupos y ajustes en pestañas. */
export default function RatesAdminPanel({ tab, onTabChange, newSignal }: Props) {
  const { t } = useTranslation("reception");
  const tabs: TabBarItem<RatesAdminTab>[] = [
    { id: "rates", label: t("admin.tabs.rates") },
    { id: "packages", label: t("admin.tabs.packages") },
    { id: "policies", label: t("admin.tabs.policies") },
    { id: "quotas", label: t("admin.tabs.quotas") },
    { id: "settings", label: t("admin.tabs.settings") },
  ];
  return (
    <ITFlex direction="column" gap={4}>
      <TabBar items={tabs} value={tab} onChange={onTabChange} />
      {tab === "rates" && <RatesTab newSignal={newSignal} />}
      {tab === "packages" && <PackagesTab newSignal={newSignal} />}
      {tab === "policies" && <PoliciesTab newSignal={newSignal} />}
      {tab === "quotas" && <QuotasTab newSignal={newSignal} />}
      {tab === "settings" && <SettingsTab />}
    </ITFlex>
  );
}
