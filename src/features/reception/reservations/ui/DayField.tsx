import { ITDatePicker } from "@axzydev/axzy_ui_system";
import { parseLocalDay, toDayString } from "@shared/utils/dates";

interface Props {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Selector de día de calendario (`AAAA-MM-DD`) con el patrón de los diálogos de Recepción. */
export default function DayField({ name, label, value, onChange }: Props) {
  return (
    <ITDatePicker
      name={name}
      label={label}
      value={parseLocalDay(value)}
      onChange={(event) => {
        const next = event.target.value;
        onChange(next instanceof Date ? toDayString(next) : "");
      }}
    />
  );
}
