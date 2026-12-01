import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Wand2 } from "lucide-react";
import { MAINTENANCE_ROLES, VACANT_VALUE } from "@/utils/workloadBalance";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function WorkloadShiftPreferences({
  shifts = [],
  candidates = [],
  prefs = {},
  onChange,
  onApply,
  busy,
  roomsCount = 0,
}) {
  const change = (shiftKey, roleKey, personId) => {
    const next = {
      ...prefs,
      [shiftKey]: { ...(prefs[shiftKey] || {}), [roleKey]: personId === "none" ? "" : personId },
    };
    onChange?.(next);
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
                {MAINTENANCE_ROLES.map((r) => (
                  <div key={r.key} className="space-y-1">
                    <label className="block text-[11px] text-slate-500">{r.label}</label>
                    <Select value={prefs[s.key]?.[r.key] || "none"} onValueChange={(v) => change(s.key, r.key, v)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Sin preferencia" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— Sin preferencia —</SelectItem>
                        <SelectItem value={VACANT_VALUE}>Vacante (puesto por cubrir)</SelectItem>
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
        <div className="flex flex-col gap-2 border-t pt-3 lg:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Se aplica a las {roomsCount} salas del filtro actual: cada sala toma en Turno 1 y Turno 2 al preferente de
            su tipo de máquina, y los frascos se reparten entre Frascos 1 y Frascos 2. Los puestos marcados como
            vacantes dejan sus salas sin persona y aparecen en el organigrama.
          </p>
          <Button size="sm" className="h-8 flex-shrink-0" disabled={busy} onClick={onApply}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1 h-4 w-4" />}
            Aplicar a las salas
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}