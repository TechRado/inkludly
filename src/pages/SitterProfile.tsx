// 1. Definiere die Optionen (oben bei den Konstanten)
const SETTING_OPTIONS = [
  { value: "home", label: "Unterstützung zu Hause", icon: <Home className="w-4 h-4" /> },
  { value: "escort", label: "Begleitung zu Terminen", icon: <MapPin className="w-4 h-4" /> },
  { value: "leisure", label: "Freizeit & Ausflüge", icon: <Smile className="w-4 h-4" /> },
];

// 2. Im SitterProfile Component:
// State hinzufügen (falls noch nicht da)
const [settingPreference, setSettingPreference] = useState<string[]>([]);

// In fetchData() ergänzen:
// setSettingPreference(sitterData.setting_preference || []);

// In handleSaveAll() das Feld hinzufügen:
// setting_preference: settingPreference

// 3. Das UI Element (zwischen Skills und Dokumenten):
<Collapsible defaultOpen className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 group">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
        <Sparkles className="w-5 h-5" />
      </div>
      <h2 className="font-bold text-slate-800 text-lg">Einsatzbereiche</h2>
    </div>
    <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
  </CollapsibleTrigger>
  <CollapsibleContent className="px-6 pb-6">
    <p className="text-xs text-slate-400 mb-4 font-medium uppercase tracking-wider">Wo möchtest du unterstützen?</p>
    <div className="grid gap-3">
      {SETTING_OPTIONS.map((opt) => (
        <label
          key={opt.value}
          className={`flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
            settingPreference.includes(opt.value)
              ? "border-rose-200 bg-rose-50/30"
              : "border-slate-50 bg-slate-50/50 opacity-70"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg ${settingPreference.includes(opt.value) ? "bg-rose-500 text-white" : "bg-white text-slate-400"}`}
            >
              {opt.icon}
            </div>
            <span className="font-bold text-slate-700">{opt.label}</span>
          </div>
          <Checkbox
            checked={settingPreference.includes(opt.value)}
            onCheckedChange={(checked) => {
              if (checked) setSettingPreference([...settingPreference, opt.value]);
              else setSettingPreference(settingPreference.filter((v) => v !== opt.value));
            }}
          />
        </label>
      ))}
    </div>
  </CollapsibleContent>
</Collapsible>;
