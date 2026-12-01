import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function WorkloadMachineTypeSummary({ rows = [], includedCount = 0 }) {
  const previstoTotal = rows.reduce((acc, r) => acc + (r.previsto || 0), 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">5 · Resumen por tipo de máquina</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-[11px] leading-relaxed text-slate-500">
          Estructura supuesta: 1 persona por turno en limpiezas, 1 en Bossar, 1 en Perfect y 2 en Frascos.
        </p>
        <div className="overflow-hidden rounded-lg border text-xs">
          <div className="grid grid-cols-[1fr_auto] gap-2 bg-slate-50 px-2 py-1 font-semibold text-slate-600">
            <span>Tipo de máquina</span>
            <span className="text-right">Salas · pts · prev.</span>
          </div>
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-[1fr_auto] gap-2 border-t px-2 py-1.5">
              <span className="min-w-0">
                <span className="block font-medium text-slate-800">{r.label}</span>
                <span className="block truncate text-[11px] text-slate-500">
                  {r.detalle}
                  {r.personas.length ? ` · ${r.personas.join(", ")}` : " · sin asignar"}
                </span>
              </span>
              <span className="whitespace-nowrap text-right text-slate-600">
                {r.salas} · <b>{r.peso}</b> · {r.previsto}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">
          Estructura prevista: <b>{previstoTotal}</b> personas · técnicos incluidos en el reparto:{" "}
          <b>{includedCount}</b>
        </p>
      </CardContent>
    </Card>
  );
}