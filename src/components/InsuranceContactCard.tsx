import { useEffect, useMemo, useRef, useState } from "react";
import { Mail, Copy, Check, MapPin, Inbox, ChevronsUpDown, Search } from "lucide-react";
import { toast } from "sonner";
import { INSURANCE_CONTACTS, findInsuranceContact, type InsuranceContact } from "@/lib/insuranceContacts";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  /** Vorbelegte Krankenkasse aus dem Kindprofil (freier String). */
  defaultInsuranceName?: string | null;
  /** Name des Kindes — für mailto-Betreff. */
  childName?: string | null;
}

export default function InsuranceContactCard({ defaultInsuranceName, childName }: Props) {
  const { user } = useAuth();
  const matched = useMemo(() => findInsuranceContact(defaultInsuranceName), [defaultInsuranceName]);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const initialisedRef = useRef(false);

  // Lade gespeicherte Präferenz aus dem Profil; Fallback = Kind-Krankenkasse
  useEffect(() => {
    if (!user || initialisedRef.current) return;
    initialisedRef.current = true;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("preferred_insurance_key")
        .eq("user_id", user.id)
        .maybeSingle();
      const stored = (data as { preferred_insurance_key?: string | null } | null)?.preferred_insurance_key;
      if (stored && INSURANCE_CONTACTS.some((c) => c.key === stored)) {
        setSelectedKey(stored);
      } else if (matched) {
        setSelectedKey(matched.key);
      }
    })();
  }, [user, matched]);

  // Persistiere Auswahl bei Änderung
  const handleSelect = async (key: string) => {
    setSelectedKey(key);
    setOpen(false);
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ preferred_insurance_key: key } as never)
      .eq("user_id", user.id);
    if (error) console.error("Konnte Krankenkassen-Präferenz nicht speichern:", error);
  };

  const selected: InsuranceContact | undefined = useMemo(
    () => INSURANCE_CONTACTS.find((c) => c.key === selectedKey),
    [selectedKey],
  );

  const copyAddress = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.address);
      setCopied(true);
      toast.success("Adresse kopiert");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kopieren fehlgeschlagen.");
    }
  };

  const sendEmail = () => {
    if (!selected?.email) return;
    const subject = `Leistungsantrag ${childName ?? ""}`.trim();
    const body =
      `Sehr geehrte Damen und Herren,\n\n` +
      `anbei erhalten Sie meinen Leistungsantrag für die Verhinderungspflege / den Entlastungsbetrag` +
      `${childName ? ` für ${childName}` : ""}.\n\n` +
      `Mit freundlichen Grüßen`;
    const url = `mailto:${selected.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = url;
  };

  return (
    <div className="p-5 bg-gradient-to-br from-sky-50 to-blue-50 rounded-[2rem] border-2 border-sky-100">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center shadow-sm">
          <Inbox className="w-5 h-5 text-sky-600" />
        </div>
        <div>
          <p className="text-sm font-black text-slate-700">📬 Wohin mit dem Antrag?</p>
          <p className="text-[11px] text-slate-500 font-medium">Adresse & E-Mail deiner Pflegekasse</p>
        </div>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            className="w-full flex items-center justify-between gap-2 bg-white rounded-2xl border-2 border-sky-100 h-11 px-3 text-sm font-semibold text-slate-700"
          >
            <span className={cn("truncate", !selected && "text-slate-400 font-medium")}>
              {selected ? selected.label : "Wähle deine Krankenkasse"}
            </span>
            <ChevronsUpDown className="w-4 h-4 opacity-50 shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-0 rounded-2xl w-[--radix-popover-trigger-width] min-w-[260px]" align="start">
          <Command>
            <CommandInput placeholder="Kasse suchen…" className="h-10" />
            <CommandList>
              <CommandEmpty className="py-4 text-xs text-slate-500">Keine Kasse gefunden.</CommandEmpty>
              <CommandGroup>
                {INSURANCE_CONTACTS.map((c) => (
                  <CommandItem
                    key={c.key}
                    value={c.label}
                    onSelect={() => {
                      setSelectedKey(c.key);
                      setOpen(false);
                    }}
                    className="rounded-xl text-sm"
                  >
                    <Check className={cn("mr-2 h-4 w-4", selectedKey === c.key ? "opacity-100" : "opacity-0")} />
                    {c.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {selected ? (
        <div className="mt-3 space-y-3">
          <div className="p-4 bg-white rounded-2xl border border-sky-100">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
              <pre className="text-xs font-semibold text-slate-700 whitespace-pre-wrap leading-relaxed font-sans">
                {selected.address}
              </pre>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              onClick={copyAddress}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border-2 border-sky-200 text-sky-700 text-xs font-bold rounded-full hover:bg-sky-50 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Kopiert!" : "Adresse kopieren"}
            </button>
            <button
              onClick={sendEmail}
              disabled={!selected.email}
              title={selected.email ? `An ${selected.email} senden` : "Keine offizielle E-Mail hinterlegt"}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-sky-600 text-white text-xs font-bold rounded-full hover:bg-sky-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Mail className="w-3.5 h-3.5" />
              Per E-Mail einreichen
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-slate-500 font-medium px-1">
          Wähle deine Kasse oben, um die offizielle Anschrift einzublenden.
        </p>
      )}

      {defaultInsuranceName && !matched && (
        <p className="mt-3 text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
          Adresse für „{defaultInsuranceName}" ist nicht hinterlegt — bitte das Anschreiben deiner Kasse prüfen.
        </p>
      )}
    </div>
  );
}
