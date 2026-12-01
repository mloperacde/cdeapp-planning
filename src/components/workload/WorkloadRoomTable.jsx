import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Plus } from "lucide-react";
import WorkloadRoomRow from "./WorkloadRoomRow";
import { summarizeRooms, WORKLOAD_MODULES } from "@/utils/workloadBalance";

export default function WorkloadRoomTable({
  rooms,
  areas,
  area,
  onAreaChange,
  search,
  onSearchChange,
  candidates,
  moduleKey,
  onPatch,
  onAdd,
  onDelete,
}) {
  const [nueva, setNueva] = useState({ codigo: "", area: "", prioridad: "Media" });
  const resumen = summarizeRooms(rooms, moduleKey);
  const cfg = WORKLOAD_MODULES[moduleKey];

  const add = () => {
    if (!nueva.codigo.trim() || !nueva.area.trim()) return;
    onAdd({ ...nueva, codigo: nueva.codigo.trim(), area: nueva.area.trim() });
    setNueva({ codigo: "", area: "", prioridad: "Media" });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex flex-wrap items-center justify-between gap-2">
          <span>1 · Salas y prioridad</span>
          <span className="text-xs font-normal text-slate-500">
            {resumen.total} salas · {resumen.asignadas} con {cfg.label.toLowerCase()} · {resumen.pendientes} pendientes · carga total{" "}
            {resumen.pesoTotal}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar sala, cliente o máquina"
              className="h-9 w-64 pl-8 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            <Button size="sm" variant={area === "all" ? "default" : "outline"} onClick={() => onAreaChange("all")}>
              Todas
            </Button>
            {areas.map((a) => (
              <Button key={a} size="sm" variant={area === a ? "default" : "outline"} onClick={() => onAreaChange(a)}>
                {a}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-slate-100/80 text-[11px] uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">Sala</th>
                <th className="px-3 py-2 text-left">Área</th>
                <th className="px-3 py-2 text-left">Prioridad</th>
                <th className="px-3 py-2 text-left">Peso</th>
                <th className="px-3 py-2 text-left">Cliente</th>
                <th className="px-3 py-2 text-left">Tipo de maquinaria</th>
                {!cfg.shifts?.length && <th className="px-3 py-2 text-left">{cfg.label}</th>}
                {(cfg.shifts || []).map((s) => (
                  <th key={s.key} className="px-3 py-2 text-left">{s.label}</th>
                ))}
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <WorkloadRoomRow
                  key={room.id}
                  room={room}
                  candidates={candidates}
                  moduleKey={moduleKey}
                  onPatch={onPatch}
                  onDelete={onDelete}
                />
              ))}
              {rooms.length === 0 && (
                <tr>
                  <td colSpan={7 + (cfg.shifts || []).length} className="px-3 py-8 text-center text-sm text-slate-500">
                    No hay salas con este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3">
          <Input
            value={nueva.codigo}
            onChange={(e) => setNueva({ ...nueva, codigo: e.target.value })}
            placeholder="Código de sala (ej. 111C)"
            className="h-9 w-44 text-sm"
          />
          <Input
            value={nueva.area}
            onChange={(e) => setNueva({ ...nueva, area: e.target.value })}
            placeholder="Área (ej. Cosmética P1)"
            className="h-9 w-48 text-sm"
          />
          <Button size="sm" className="h-9" onClick={add} disabled={!nueva.codigo.trim() || !nueva.area.trim()}>
            <Plus className="h-4 w-4 mr-1" /> Añadir sala
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}