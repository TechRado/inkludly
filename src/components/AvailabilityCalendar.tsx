import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Clock, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const DAYS_SHORT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

interface Slot {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_recurring: boolean;
  ends_next_day: boolean;
}

interface Props {
  sitterProfileId: string;
  editable?: boolean;
}

const AvailabilityCalendar = ({ sitterProfileId, editable = false }: Props) => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchSlots();
  }, [sitterProfileId]);

  const fetchSlots = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("availability_slots")
      .select("id, day_of_week, start_time, end_time, is_recurring, ends_next_day")
      .eq("sitter_profile_id", sitterProfileId)
      .order("day_of_week")
      .order("start_time");
    if (data) setSlots(data);
    setLoading(false);
  };

  const addSlot = async (day: number) => {
    setSaving(true);
    const { data, error } = await supabase
      .from("availability_slots")
      .insert({
        sitter_profile_id: sitterProfileId,
        day_of_week: day,
        start_time: "09:00",
        end_time: "17:00",
      })
      .select("id, day_of_week, start_time, end_time, is_recurring, ends_next_day")
      .single();

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else if (data) {
      setSlots((prev) => [...prev, data].sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)));
    }
    setSaving(false);
  };

  const removeSlot = async (slotId: string) => {
    const { error } = await supabase.from("availability_slots").delete().eq("id", slotId);
    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      setSlots((prev) => prev.filter((s) => s.id !== slotId));
    }
  };

  const updateSlot = async (slotId: string, field: "start_time" | "end_time" | "ends_next_day", value: string | boolean) => {
    setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, [field]: value } : s)));

    const updateData: { start_time?: string; end_time?: string; ends_next_day?: boolean } = { [field]: value };
    const { error } = await supabase
      .from("availability_slots")
      .update(updateData)
      .eq("id", slotId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
      fetchSlots();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
      </div>
    );
  }

  // Group slots by day
  const slotsByDay = DAYS.map((_, i) => slots.filter((s) => s.day_of_week === i));
  const hasAnySlots = slots.length > 0;

  if (!editable && !hasAnySlots) return null;

  return (
    <div className="space-y-1">
      {DAYS.map((dayName, dayIndex) => {
        const daySlots = slotsByDay[dayIndex];
        // In read-only mode, skip days with no slots for compact view
        if (!editable && daySlots.length === 0) return null;

        return (
          <div
            key={dayIndex}
            className="flex items-start gap-3 py-2 border-b border-border last:border-0"
          >
            <span className="w-10 text-xs font-semibold text-muted-foreground pt-1.5 shrink-0">
              {DAYS_SHORT[dayIndex]}
            </span>

            <div className="flex-1 flex flex-wrap items-center gap-2">
              {daySlots.length === 0 && (
                <span className="text-xs text-muted-foreground/50 italic">—</span>
              )}
              {daySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center gap-1.5 bg-primary/10 text-primary rounded-md px-2 py-1"
                >
                  {editable ? (
                    <>
                      <input
                        type="time"
                        value={slot.start_time.slice(0, 5)}
                        onChange={(e) => updateSlot(slot.id, "start_time", e.target.value)}
                        className="bg-transparent text-xs w-[70px] focus:outline-none"
                      />
                      <span className="text-xs">–</span>
                      <input
                        type="time"
                        value={slot.end_time.slice(0, 5)}
                        onChange={(e) => updateSlot(slot.id, "end_time", e.target.value)}
                        className="bg-transparent text-xs w-[70px] focus:outline-none"
                      />
                      <button
                        type="button"
                        title={slot.ends_next_day ? "Endet am Folgetag (aktiv)" : "Endet am selben Tag – klicken für Folgetag"}
                        onClick={() => updateSlot(slot.id, "ends_next_day", !slot.ends_next_day)}
                        className={`text-[10px] px-1 rounded border ${
                          slot.ends_next_day
                            ? "border-primary bg-primary/20 font-semibold"
                            : "border-transparent text-muted-foreground/60 hover:text-primary"
                        }`}
                      >
                        +1 Tag
                      </button>
                      <button
                        onClick={() => removeSlot(slot.id)}
                        className="ml-1 text-destructive/70 hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-medium">
                      {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                      {slot.ends_next_day && <span className="text-muted-foreground"> (+1 Tag)</span>}
                    </span>
                  )}
                </div>
              ))}
              {editable && (
                <button
                  onClick={() => addSlot(dayIndex)}
                  disabled={saving}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AvailabilityCalendar;
