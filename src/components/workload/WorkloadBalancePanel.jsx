import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function WorkloadBalancePanel({ loads, grupoLabel = "zonas" }) {
  const maxPeso = Math.max(...loads.map((l) => l.peso), 1);
  const minPeso = loads.length ? Math.min(...loads.map((l) => l.peso)) : 0;
  const dif = loads.length ? maxPeso - minPeso : 0;
  const maxGrupos = Math.max(...loads.map((l) => l.grupos || 0), 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">4 · Balance de carga</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loads.length === 0 ? (
          <p className="text-xs text-slate-500">Incluye personas para ver el balance.</p>
        ) : (
          <>
            <div className="space-y-2">
              {loads.map((l) => (
                <div key={l.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700">{l.nombre}</span>
                    <span className="whitespace-nowrap text-slate-500">
                      {l.salas} salas · {l.grupos} {grupoLabel} · <b>{l.peso}</b> pts
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-200">
                    <div className="h-full bg-blue-600" style={{ width: `${Math.round((l.peso / maxPeso) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Desequilibrio (máx − mín) ={" "}
              <b className={dif > 2 ? "text-red-600" : "text-green-700"}>{dif}</b>
              {dif <= 2 ? " · reparto aceptable" : " · considera reequilibrar"}
              <br />
              {grupoLabel} por persona: máx <b>{maxGrupos}</b>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}