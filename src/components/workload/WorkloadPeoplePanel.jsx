import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function WorkloadPeoplePanel({
  people,
  selectedIds,
  onToggle,
  onSelectAll,
  onSelectNone,
  search,
  onSearchChange,
  subtitle,
  grupoLabel = "zonas",
  groupByTurno = false,
}) {
  const visible = people.filter(
    (p) => !search.trim() || p.nombre.toLowerCase().includes(search.trim().toLowerCase())
  );

  const turnos = groupByTurno
    ? visible.reduce((acc, p) => {
        const t = p.turno || "Sin turno";
        if (!acc[t]) acc[t] = [];
        acc[t].push(p);
        return acc;
      }, {})
    : null;

  const renderRow = (p) => (
    <label key={p.id} className="flex cursor-pointer items-center gap-2 border-t px-3 py-2 hover:bg-slate-50">
      <Checkbox checked={selectedIds.includes(p.id)} onCheckedChange={() => onToggle(p.id)} />
      <span className="flex-1 min-w-0">
        <span className="block truncate text-sm font-medium text-slate-800">{p.nombre}</span>
        <span className="text-[11px] text-slate-500">{p.detalle}</span>
      </span>
      <span className="text-[11px] text-slate-500 whitespace-nowrap">
        {p.salas} salas · {p.grupos} {grupoLabel} · {p.peso} pts
      </span>
    </label>
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">2 · Personas para el reparto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-slate-500">{subtitle}</p>
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar persona"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500">{selectedIds.length} incluidas en el reparto</span>
          <span className="flex gap-2">
            <button className="text-blue-600 hover:underline" onClick={onSelectAll}>
              Todas
            </button>
            <button className="text-slate-500 hover:underline" onClick={onSelectNone}>
              Ninguna
            </button>
          </span>
        </div>
        <div className="max-h-[320px] overflow-y-auto rounded-lg border">
          {turnos
            ? Object.entries(turnos).map(([turno, list]) => (
                <div key={turno}>
                  <div className="bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {turno} · {list.length}
                  </div>
                  {list.map(renderRow)}
                </div>
              ))
            : visible.map(renderRow)}
          {visible.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-slate-500">Sin personas para este módulo.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}