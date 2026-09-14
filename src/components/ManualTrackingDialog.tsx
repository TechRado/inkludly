import { useState, useEffect } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarIcon, Clock, Loader2, ClipboardEdit } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { validateTrackingTime, minutesBetween } from "@/lib/trackingValidation";

interface Partner {
  id: string;
  name: string;
  sitter_profile_id?: string;
  parent_id?: string;
}

interface ManualTrackingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

const ManualTrackingDialog = ({ open, onOpenChange, onCreated }: ManualTrackingDialogProps) => {
  const { user, roles } = useAuth();
  const isParent = roles.includes("eltern");
  const isSitter = roles.includes("fachkraft");

  const [date, setDate] = useState<Date | undefined>(undefined);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [endsNextDay, setEndsNextDay] = useState(false);
  const [notes, setNotes] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingPartners, setLoadingPartners] = useState(false);

  useEffect(() => {
    if (open && user) fetchPartners();
  }, [open, user]);

  const fetchPartners = async () => {
    if (!user) return;
    setLoadingPartners(true);

    if (isParent) {
      // Get sitters the parent has booked with
      const { data: bookings } = await supabase
        .from("bookings")
        .select("sitter_profile_id")
        .eq("parent_id", user.id);

      if (bookings && bookings.length > 0) {
        const sitterIds = [...new Set(bookings.map(b => b.sitter_profile_id))];
        const { data: sitters } = await supabase
          .from("sitter_profiles")
          .select("id, profiles!sitter_profiles_profile_id_fkey(full_name)")
          .in("id", sitterIds);

        if (sitters) {
          setPartners(sitters.map((s: any) => ({
            id: s.id,
            name: s.profiles?.full_name ?? "Fachkraft",
            sitter_profile_id: s.id,
          })));
        }
      }
    } else if (isSitter) {
      // Get parents the sitter has worked with
      const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
      if (spId) {
        const { data: bookings } = await supabase
          .from("bookings")
          .select("parent_id")
          .eq("sitter_profile_id", spId);

        if (bookings && bookings.length > 0) {
          const parentIds = [...new Set(bookings.map(b => b.parent_id))];
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name")
            .in("user_id", parentIds);

          if (profiles) {
            setPartners(profiles.map(p => ({
              id: p.user_id,
              name: p.full_name || "Familie",
              parent_id: p.user_id,
            })));
          }
        }
      }
    }
    setLoadingPartners(false);
  };

  const handleSubmit = async () => {
    if (!user || !date || !startTime || !endTime || !partnerId) {
      toast.error("Bitte fülle alle Pflichtfelder aus.");
      return;
    }

    setLoading(true);

    let parent_id: string;
    let sitter_profile_id: string;

    if (isParent) {
      parent_id = user.id;
      sitter_profile_id = partnerId;
    } else {
      parent_id = partnerId;
      const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
      if (!spId) {
        toast.error("Sitter-Profil nicht gefunden.");
        setLoading(false);
        return;
      }
      sitter_profile_id = spId;
    }

    const dateStr = format(date, "yyyy-MM-dd");

    // Plausibility check (future, max 10h, overlap)
    const validation = await validateTrackingTime(
      { date: dateStr, startTime, endTime, endsNextDay },
      sitter_profile_id,
    );
    if (!validation.ok) {
      toast.error(validation.error ?? "Ungültiger Zeitraum.");
      setLoading(false);
      return;
    }

    const insertData: any = {
      parent_id,
      sitter_profile_id,
      date: dateStr,
      start_time: startTime,
      end_time: endTime,
      ends_next_day: endsNextDay,
      created_by: user.id,
      notes: notes.trim() || null,
      // Auto-confirm the creator's side
      ...(isParent ? { parent_confirmed_at: new Date().toISOString() } : { sitter_confirmed_at: new Date().toISOString() }),
    };

    const { error } = await supabase.from("manual_trackings").insert(insertData);

    if (error) {
      toast.error("Fehler beim Speichern: " + error.message);
      setLoading(false);
      return;
    }

    // Notify the counterparty
    const counterpartyId = isParent ? undefined : parent_id;
    // For parent: we need the sitter's user_id
    let notifyUserId: string | undefined;
    if (isParent) {
      const { data: sp } = await supabase
        .from("sitter_profiles")
        .select("profiles!sitter_profiles_profile_id_fkey(user_id)")
        .eq("id", sitter_profile_id)
        .single();
      notifyUserId = (sp as any)?.profiles?.user_id;
    } else {
      notifyUserId = parent_id;
    }

    if (notifyUserId) {
      const hours = (minutesBetween(startTime, endTime, endsNextDay) / 60).toFixed(1);
      await supabase.from("notifications").insert({
        user_id: notifyUserId,
        title: "Einsatz-Nacherfassung",
        body: `Bitte bestätige den Einsatz vom ${format(date, "dd.MM.yyyy")} über ${hours} Stunden.`,
        link: "/dashboard",
      });
    }

    toast.success("Einsatz nacherfasst! Die Gegenpartei muss noch bestätigen.");
    setDate(undefined);
    setStartTime("");
    setEndTime("");
    setEndsNextDay(false);
    setNotes("");
    setPartnerId("");
    setLoading(false);
    onOpenChange(false);
    onCreated?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardEdit className="w-5 h-5 text-primary" />
            Einsatz nacherfassen
          </DialogTitle>
          <DialogDescription>
            Erfasse einen vergangenen Einsatz manuell. Die Gegenpartei muss bestätigen.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Partner Selection */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold">{isParent ? "Fachkraft" : "Familie"}</Label>
            {loadingPartners ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Laden...
              </div>
            ) : partners.length === 0 ? (
              <p className="text-sm text-muted-foreground">Keine Buchungspartner gefunden.</p>
            ) : (
              <Select value={partnerId} onValueChange={setPartnerId}>
                <SelectTrigger>
                  <SelectValue placeholder={`${isParent ? "Fachkraft" : "Familie"} wählen`} />
                </SelectTrigger>
                <SelectContent>
                  {partners.map(p => (
                    <SelectItem key={p.id} value={p.sitter_profile_id || p.parent_id || p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold">Datum</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP", { locale: de }) : "Datum wählen"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  disabled={(d) => d > new Date()}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Times */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Startzeit</Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="time"
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Endzeit</Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="time"
                  value={endTime}
                  onChange={e => setEndTime(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {/* Overnight toggle */}
          <label className="flex items-start gap-2.5 cursor-pointer rounded-lg border border-border p-3">
            <input
              type="checkbox"
              checked={endsNextDay}
              onChange={(e) => setEndsNextDay(e.target.checked)}
              className="mt-0.5 accent-primary"
            />
            <span className="text-xs">
              <span className="font-bold block">Endet am Folgetag</span>
              <span className="text-muted-foreground">
                Für Einsätze über Mitternacht, z. B. 22:00 – 06:00 Uhr.
              </span>
            </span>
          </label>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold">Anmerkung (optional)</Label>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="z.B. Betreuung bei Familie zu Hause"
              rows={2}
              maxLength={500}
            />
          </div>

          <Button
            onClick={handleSubmit}
            disabled={loading || !date || !startTime || !endTime || !partnerId}
            className="w-full rounded-xl font-bold"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Einsatz nacherfassen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ManualTrackingDialog;
