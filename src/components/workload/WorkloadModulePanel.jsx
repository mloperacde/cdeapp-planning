import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Eraser, Hash, Scale } from "lucide-react";
import WorkloadPeoplePanel from "./WorkloadPeoplePanel";
import WorkloadBalancePanel from "./WorkloadBalancePanel";
import WorkloadMachineTypeSummary from "./WorkloadMachineTypeSummary";

export default function WorkloadModulePanel({
  cfg,
  people,
  loads,
  selectedIds,
  onToggle,
  onSelectAll,
  onSelectNone,
  search,
  onSearchChange,
  busy,
  onDistribute,
  onClear,
  typeSummary,
  includedCount,
}) {
  return (
    <div className="space-y-4">
      <WorkloadPeoplePanel
        people={people}
        selectedIds={selectedIds}
        onToggle={onToggle}
        onSelectAll={onSelectAll}
        onSelectNone={onSelectNone}
        search={search}
        onSearchChange={onSearchChange}
        subtitle={cfg.subtitle}
        grupoLabel={cfg.groupLabel}
        groupByTurno={cfg.key === "mantenimiento"}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">3 · Reparto automático · {cfg.label}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button className="w-full justify-start" disabled={busy} onClick={() => onDistribute("peso")}>
            <Scale className="mr-2 h-4 w-4" /> Repartir por peso equilibrado
          </Button>
          <Button className="w-full justify-start" variant="outline" disabled={busy} onClick={() => onDistribute("numero")}>
            <Hash className="mr-2 h-4 w-4" /> Repartir por nº de salas
          </Button>
          <Button className="w-full justify-start text-red-600" variant="ghost" disabled={busy} onClick={onClear}>
            <Eraser className="mr-2 h-4 w-4" /> Limpiar asignaciones
          </Button>
          <p className="text-[11px] leading-relaxed text-slate-500">
            <b>Por peso y zona:</b> {cfg.help}<br />
            <b>Por número:</b> equilibra solo la cantidad de salas por persona.
          </p>
        </CardContent>
      </Card>

      <WorkloadBalancePanel loads={loads} grupoLabel={cfg.groupLabel} />

      {typeSummary ? <WorkloadMachineTypeSummary rows={typeSummary} includedCount={includedCount} /> : null}
    </div>
  );
}