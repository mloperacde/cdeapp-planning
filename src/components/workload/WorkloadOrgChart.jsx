import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function WorkloadOrgChart({ label, loads = [], totals, chipKey = "zonas", pendientes = 0 }) {
  const groups = loads.reduce((acc, p) => {
    const turno = p.turno || "Sin turno";
    if (!acc[turno]) acc[turno] = [];
    acc[turno].push(p);
    return acc;
  }, {});
  const turnos = Object.keys(groups).sort((a, b) => a.localeCompare(b));
  const chips = (p) => (chipKey === "tipos" ? p.tiposLista : p.zonasLista) || [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Organigrama del reparto · {label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="mx-auto w-fit rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-center">
          <p className="text-sm font-semibold text-blue-900">{label}</p>
          <p className="text-[11px] text-blue-700">
            {totals.personas} personas · {totals.salas} salas asignadas · {totals.peso} pts
            {pendientes > 0 ? ` · ${pendientes} sin asignar` : ""}
          </p>
        </div>
        <div className="mx-auto h-4 w-px bg-slate-300" />

        <div className={`grid gap-4 ${turnos.length > 1 ? "md:grid-cols-2" : ""}`}>
          {turnos.map((turno) => {
            const list = groups[turno];
            const peso = list.reduce((acc, p) => acc + p.peso, 0);
            return (
              <div key={turno} className="rounded-lg border bg-slate-50/60 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{turno}</p>
                  <p className="text-[11px] text-slate-500">
                    {list.length} personas · {peso} pts
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-md border p-2 ${p.vacante ? "border-dashed border-amber-300 bg-amber-50/50" : "bg-white"}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-semibold text-slate-800">{p.nombre}</p>
                        {p.vacante && (
                          <span className="flex-shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold uppercase text-amber-700">
                            Vacante
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10px] text-slate-500">{p.detalle}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                          {p.salas} salas
                        </span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 font-semibold text-blue-700">
                          {p.peso} pts
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-slate-600">
                        <b>Salas:</b> {(p.salasLista || []).join(", ") || "—"}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {chips(p).slice(0, 4).map((c) => (
                          <span key={c} className="rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-600">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                  {list.length === 0 && (
                    <p className="text-[11px] text-slate-500">Sin personas en este turno.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}