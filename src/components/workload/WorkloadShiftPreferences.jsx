import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CONFIG_KEY = "workload_maintenance_preferences";

const ROLES = [
  { key: "limpieza", label: "Limpieza" },
  { key: "bossar", label: "Bossar" },
  { key: "perfect", label: "Perfect" },
  { key: "frascos1", label: "Frascos 1" },
  { key: "frascos2", label: "Frascos 2" },
];

export default function WorkloadShiftPreferences({ shifts = [], candidates = [] }) {
  const [prefs, setPrefs] = useState({});
  const [recordId, setRecordId] = useState(null);

  useEffect(() => {
    (async () => {
      const found = await base44.entities.AppConfig.filter({ config_key: CONFIG_KEY });
      const record = (found || [])[0];
      if (!record) return;
      setRecordId(record.id);
      try {
        setPrefs(JSON.parse(record.value || "{}"));
      } catch {
        setPrefs({});
      }
    })();
  }, []);

  const save = async (next) => {
    const value = JSON.stringify(next);
    if (recordId) {
      await base44.entities.AppConfig.update(recordId, { value });
      return;
    }
    const created = await base44.entities.AppConfig.create({ config_key: CONFIG_KEY, value });
    setRecordId(created.id);
  };

  const change = (shiftKey, roleKey, personId) => {
    const next = {
      ...prefs,
      [shiftKey]: { ...(prefs[shiftKey] || {}), [roleKey]: personId === "none" ? "" : personId },
    };
    setPrefs(next);
    save(next);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Preferencias por turno · encargos de mantenimiento</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-2">
        {shifts.map((s) => {
          const options = candidates.filter((c) => (c.turno || "") === s.label);
          return (
            <div key={s.key} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {ROLES.map((r) => (
                  <div key={r.key} className="space-y-1">
                    <label className="block text-[11px] text-slate-500">{r.label}</label>
                    <Select value={prefs[s.key]?.[r.key] || "none"} onValueChange={(v) => change(s.key, r.key, v)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Sin preferencia" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— Sin preferencia —</SelectItem>
                        {options.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}