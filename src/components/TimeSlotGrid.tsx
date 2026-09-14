import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Clock } from "lucide-react";

export type TimeSlotType = "vormittags" | "nachmittags" | "abends" | "nachts";

export interface TimeSlotEntry {
  day_of_week: number;
  time_slot: TimeSlotType;
}

const DAYS = [
  { value: 0, label: "Mo" },
  { value: 1, label: "Di" },
  { value: 2, label: "Mi" },
  { value: 3, label: "Do" },
  { value: 4, label: "Fr" },
  { value: 5, label: "Sa" },
  { value: 6, label: "So" },
];

const SLOTS: { value: TimeSlotType; label: string; time: string }[] = [
  { value: "vormittags", label: "Vormittags", time: "07:00–12:00" },
  { value: "nachmittags", label: "Nachmittags", time: "12:00–17:00" },
  { value: "abends", label: "Abends", time: "17:00–23:00" },
  { value: "nachts", label: "Nachts", time: "23:00–07:00" },
];

interface TimeSlotGridProps {
  selected: TimeSlotEntry[];
  onChange: (selected: TimeSlotEntry[]) => void;
  compact?: boolean;
  title?: string;
  readOnly?: boolean;
  onSlotClick?: (day: number, slot: TimeSlotType) => void;
}

const TimeSlotGrid = ({ selected, onChange, compact = false, title, readOnly = false, onSlotClick }: TimeSlotGridProps) => {
  const isSelected = (day: number, slot: TimeSlotType) =>
    selected.some((s) => s.day_of_week === day && s.time_slot === slot);

  const toggle = (day: number, slot: TimeSlotType) => {
    if (isSelected(day, slot)) {
      onChange(selected.filter((s) => !(s.day_of_week === day && s.time_slot === slot)));
    } else {
      onChange([...selected, { day_of_week: day, time_slot: slot }]);
    }
  };

  return (
    <div className="space-y-3">
      {title && (
        <Label className="text-sm font-medium text-foreground flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary" />
          {title}
        </Label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-xs text-muted-foreground font-medium p-1 text-left w-20"></th>
              {DAYS.map((day) => (
                <th key={day.value} className="text-xs text-muted-foreground font-medium p-1 text-center">
                  {day.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((slot) => (
              <tr key={slot.value}>
                <td className="text-xs text-muted-foreground p-1 whitespace-nowrap text-center align-middle">
                  <div className="flex flex-col items-center leading-tight">
                    <span className="font-medium">{slot.label}</span>
                    <span className="text-xs text-muted-foreground/60">{slot.time}</span>
                  </div>
                </td>
                {DAYS.map((day) => (
                  <td key={day.value} className="p-0.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (readOnly && onSlotClick && isSelected(day.value, slot.value)) {
                          onSlotClick(day.value, slot.value);
                        } else if (!readOnly) {
                          toggle(day.value, slot.value);
                        }
                      }}
                      disabled={readOnly && !(onSlotClick && isSelected(day.value, slot.value))}
                      className={`w-9 h-9 rounded-md border text-xs font-medium transition-colors ${
                        isSelected(day.value, slot.value)
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-border text-muted-foreground/40 bg-background"
                      } ${readOnly && onSlotClick && isSelected(day.value, slot.value) ? "cursor-pointer hover:ring-2 hover:ring-emerald-400/40" : ""} ${readOnly && !(onSlotClick && isSelected(day.value, slot.value)) ? "cursor-default" : !readOnly ? "hover:border-emerald-400/30" : ""}`}
                    >
                      {isSelected(day.value, slot.value) ? "✓" : ""}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground/70 italic mt-1">
        Die genauen Uhrzeiten werden individuell zwischen Sitter und Eltern abgesprochen.
      </p>
    </div>
  );
};

export default TimeSlotGrid;
export { DAYS, SLOTS };
