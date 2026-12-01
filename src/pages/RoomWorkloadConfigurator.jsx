import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Eraser, Hash, Loader2, Scale } from "lucide-react";
import WorkloadRoomTable from "@/components/workload/WorkloadRoomTable";
import WorkloadPeoplePanel from "@/components/workload/WorkloadPeoplePanel";
import WorkloadBalancePanel from "@/components/workload/WorkloadBalancePanel";
import { buildCandidates, clearAssignments, distributeRooms, personLoads } from "@/utils/workloadBalance";

export default function RoomWorkloadConfigurator() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [area, setArea] = useState("all");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [peopleSearch, setPeopleSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    (async () => {
      const [roomList, empList] = await Promise.all([
        base44.entities.WorkloadRoom.list("orden", 500),
        base44.entities.EmployeeMasterDatabase.list(undefined, 2000),
      ]);
      setRooms(roomList || []);
      setEmployees(empList || []);
      setLoading(false);
    })();
  }, []);

  const candidates = useMemo(() => buildCandidates(employees), [employees]);

  useEffect(() => {
    setSelectedIds(candidates.map((c) => c.id));
  }, [candidates]);

  const areas = useMemo(() => [...new Set(rooms.map((r) => r.area).filter(Boolean))], [rooms]);

  const filteredRooms = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (area !== "all" && r.area !== area) return false;
      if (!term) return true;
      return [r.codigo, r.area, r.cliente, r.tipo_maquinaria, r.asignado_nombre]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [rooms, area, search]);

  const loads = useMemo(() => {
    const people = candidates.filter(
      (c) => selectedIds.includes(c.id) || rooms.some((r) => r.asignado_empleado_id === c.id)
    );
    return personLoads(rooms, people);
  }, [candidates, selectedIds, rooms]);

  const peopleWithLoad = useMemo(
    () =>
      candidates.map((c) => {
        const l = loads.find((x) => x.id === c.id);
        return { ...c, salas: l?.salas || 0, peso: l?.peso || 0 };
      }),
    [candidates, loads]
  );

  const patchRoom = async (id, changes) => {
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
    await base44.entities.WorkloadRoom.update(id, changes);
  };

  const addRoom = async (data) => {
    const created = await base44.entities.WorkloadRoom.create({ ...data, orden: rooms.length + 1 });
    setRooms((prev) => [...prev, created]);
    toast({ title: `Sala ${created.codigo} añadida` });
  };

  const deleteRoom = async (room) => {
    await base44.entities.WorkloadRoom.delete(room.id);
    setRooms((prev) => prev.filter((r) => r.id !== room.id));
  };

  const applyAssignments = async (assignments, label) => {
    if (!assignments.length) return;
    setBusy(true);
    await base44.entities.WorkloadRoom.bulkUpdate(assignments);
    setRooms((prev) =>
      prev.map((r) => {
        const a = assignments.find((x) => x.id === r.id);
        return a ? { ...r, ...a } : r;
      })
    );
    setBusy(false);
    toast({ title: label });
  };

  const distribute = (mode) => {
    const people = peopleWithLoad.filter((p) => selectedIds.includes(p.id));
    if (!people.length) {
      toast({ title: "Incluye al menos una persona en el reparto", variant: "destructive" });
      return;
    }
    applyAssignments(
      distributeRooms(filteredRooms, people, mode),
      mode === "peso" ? "Reparto equilibrado por peso" : "Reparto por número de salas"
    );
  };

  const clear = () => applyAssignments(clearAssignments(filteredRooms), "Asignaciones borradas");

  const togglePerson = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Configurador de Asignación de Salas</h1>
        <p className="text-sm text-slate-500">
          Prioriza las salas por carga de trabajo y reparte de forma equitativa entre mantenimiento y jefes de turno.
          El reparto se aplica a las salas del filtro actual ({filteredRooms.length}).
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <WorkloadRoomTable
          rooms={filteredRooms}
          areas={areas}
          area={area}
          onAreaChange={setArea}
          search={search}
          onSearchChange={setSearch}
          candidates={candidates}
          onPatch={patchRoom}
          onAdd={addRoom}
          onDelete={deleteRoom}
        />

        <div className="space-y-4">
          <WorkloadPeoplePanel
            people={peopleWithLoad}
            selectedIds={selectedIds}
            onToggle={togglePerson}
            onSelectAll={() => setSelectedIds(candidates.map((c) => c.id))}
            onSelectNone={() => setSelectedIds([])}
            roleFilter={roleFilter}
            onRoleFilter={setRoleFilter}
            search={peopleSearch}
            onSearchChange={setPeopleSearch}
          />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">3 · Reparto automático</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button className="w-full justify-start" disabled={busy} onClick={() => distribute("peso")}>
                <Scale className="mr-2 h-4 w-4" /> Repartir por peso equilibrado
              </Button>
              <Button className="w-full justify-start" variant="outline" disabled={busy} onClick={() => distribute("numero")}>
                <Hash className="mr-2 h-4 w-4" /> Repartir por nº de salas
              </Button>
              <Button className="w-full justify-start text-red-600" variant="ghost" disabled={busy} onClick={clear}>
                <Eraser className="mr-2 h-4 w-4" /> Limpiar asignaciones
              </Button>
              <p className="text-[11px] leading-relaxed text-slate-500">
                <b>Por peso:</b> equilibra la suma de pesos (Alta=3 · Media=2 · Baja=1).<br />
                <b>Por número:</b> equilibra la cantidad de salas por persona.
              </p>
            </CardContent>
          </Card>

          <WorkloadBalancePanel loads={loads} />
        </div>
      </div>
    </div>
  );
}