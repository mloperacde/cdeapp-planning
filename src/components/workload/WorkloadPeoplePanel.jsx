import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { ROLES } from "@/utils/workloadBalance";

export default function WorkloadPeoplePanel({
  people,
  selectedIds,
  onToggle,
  onSelectAll,
  onSelectNone,
  roleFilter,
  onRoleFilter,
  search,
  onSearchChange,
}) {
  const visible = people.filter(
    (p) =>
      (roleFilter === "all" || p.rol === roleFilter) &&
      (!search.trim() || p.nombre.toLowerCase().includes(search.trim().toLowerCase()))
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">2 · Personas para el reparto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-slate-500">
          Cargadas de la estructura organizativa: técnicos de mantenimiento y jefes de turno en alta.
        </p>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant={roleFilter === "all" ? "default" : "outline"} onClick={() => onRoleFilter("all")}>
            Todos
          </Button>
          {ROLES.map((r) => (
            <Button key={r} size="sm" variant={roleFilter === r ? "default" : "outline"} onClick={() => onRoleFilter(r)}>
              {r}
            </Button>
          ))}
        </div>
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
        <div className="max-h-[320px] overflow-y-auto divide-y rounded-lg border">
          {visible.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-2 px-3 py-2 hover:bg-slate-50">
              <Checkbox checked={selectedIds.includes(p.id)} onCheckedChange={() => onToggle(p.id)} />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">{p.nombre}</span>
                <span className="text-[11px] text-slate-500">{p.rol}</span>
              </span>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                {p.salas} salas · {p.peso} pts
              </span>
            </label>
          ))}
          {visible.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-slate-500">Sin personas para este filtro.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}