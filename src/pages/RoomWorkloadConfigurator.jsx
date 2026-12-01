import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WorkloadRoomTable from "@/components/workload/WorkloadRoomTable";
import WorkloadModulePanel from "@/components/workload/WorkloadModulePanel";
import WorkloadShiftPreferences from "@/components/workload/WorkloadShiftPreferences";
import WorkloadOrgChart from "@/components/workload/WorkloadOrgChart";
import {
  applyShiftPreferences,
  buildCandidates,
  clearAssignments,
  distributeRooms,
  machineTypeSummary,
  moduleRooms as roomsForModule,
  moduleTotals as computeModuleTotals,
  personLoads,
  vacantSlots,
  WORKLOAD_MODULES,
} from "@/utils/workloadBalance";

export default function RoomWorkloadConfigurator() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [moduleKey, setModuleKey] = useState("produccion");
  const [area, setArea] = useState("all");
  const [search, setSearch] = useState("");
  const [peopleSearch, setPeopleSearch] = useState("");
  const [selected, setSelected] = useState({ produccion: [], mantenimiento: [] });
  const [prefs, setPrefs] = useState({});
  const [prefsRecordId, setPrefsRecordId] = useState(null);

  useEffect(() => {
    (async () => {
      const [roomList, empList, prefRecords] = await Promise.all([
        base44.entities.WorkloadRoom.list("orden", 500),
        base44.entities.EmployeeMasterDatabase.list(undefined, 2000),
        base44.entities.AppConfig.filter({ config_key: "workload_maintenance_preferences" }),
      ]);
      setRooms(roomList || []);
      setEmployees(empList || []);
      const prefRecord = (prefRecords || [])[0];
      if (prefRecord) {
        setPrefsRecordId(prefRecord.id);
        try {
          setPrefs(JSON.parse(prefRecord.value || "{}"));
        } catch {
          setPrefs({});
        }
      }
      setLoading(false);
    })();
  }, []);

  const candidates = useMemo(
    () => ({
      produccion: buildCandidates(employees, "produccion"),
      mantenimiento: buildCandidates(employees, "mantenimiento"),
    }),
    [employees]
  );

  useEffect(() => {
    setSelected({
      produccion: candidates.produccion.map((c) => c.id),
      mantenimiento: candidates.mantenimiento.map((c) => c.id),
    });
  }, [candidates]);

  const areas = useMemo(() => [...new Set(rooms.map((r) => r.area).filter(Boolean))], [rooms]);

  const filteredRooms = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (area !== "all" && r.area !== area) return false;
      if (!term) return true;
      return [r.codigo, r.area, r.cliente, r.tipo_maquinaria]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [rooms, area, search]);

  const peopleWithLoad = useMemo(() => {
    const result = {};
    Object.keys(WORKLOAD_MODULES).forEach((key) => {
      const cfg = WORKLOAD_MODULES[key];
      const fields = [cfg.idField, ...(cfg.shifts || []).map((s) => s.idField)];
      const assignedIds = new Set();
      rooms.forEach((r) => fields.forEach((f) => r[f] && assignedIds.add(r[f])));
      const people = candidates[key].filter((c) => selected[key].includes(c.id) || assignedIds.has(c.id));
      result[key] = personLoads(rooms, people, key);
    });
    return result;
  }, [candidates, selected, rooms]);

  // Salas de cada módulo (las de limpieza no entran en producción)
  const moduleRooms = useMemo(
    () => ({
      produccion: roomsForModule(filteredRooms, "produccion"),
      mantenimiento: roomsForModule(filteredRooms, "mantenimiento"),
    }),
    [filteredRooms]
  );

  const moduleTotals = useMemo(
    () => ({
      produccion: computeModuleTotals(roomsForModule(rooms, "produccion"), "produccion"),
      mantenimiento: computeModuleTotals(roomsForModule(rooms, "mantenimiento"), "mantenimiento"),
    }),
    [rooms]
  );

  const savePrefs = async (next) => {
    setPrefs(next);
    const value = JSON.stringify(next);
    if (prefsRecordId) {
      await base44.entities.AppConfig.update(prefsRecordId, { value });
      return;
    }
    const created = await base44.entities.AppConfig.create({
      config_key: "workload_maintenance_preferences",
      value,
    });
    setPrefsRecordId(created.id);
  };

  const vacantMaintenance = useMemo(
    () => vacantSlots(roomsForModule(rooms, "mantenimiento"), prefs, "mantenimiento"),
    [rooms, prefs]
  );

  const applyPreferences = () => {
    const updates = applyShiftPreferences(
      roomsForModule(rooms, "mantenimiento"),
      WORKLOAD_MODULES.mantenimiento.shifts,
      prefs,
      candidates.mantenimiento
    );
    if (!updates.length) {
      toast({ title: "Selecciona al menos una persona en las preferencias por turno", variant: "destructive" });
      return;
    }
    applyAssignments("mantenimiento", updates, "Configuración por turno aplicada a las salas");
  };

  // Supuesto de producción: los jefes actuales en un turno y 3 puestos vacantes en el otro con el mismo reparto
  const orgChartLoads = useMemo(() => {
    const result = {};
    Object.keys(WORKLOAD_MODULES).forEach((key) => {
      const loads = peopleWithLoad[key];
      if (key === "mantenimiento") {
        result[key] = [...loads, ...vacantMaintenance];
        return;
      }
      if (key !== "produccion") {
        result[key] = loads;
        return;
      }
      const turno1 = loads.map((l) => ({ ...l, turno: "Turno 1" }));
      const vacantes = loads
        .filter((l) => l.salas > 0)
        .map((l, i) => ({
          ...l,
          id: `vacante-${l.id}`,
          nombre: `Vacante ${i + 1}`,
          detalle: "Puesto vacante · mismo reparto",
          turno: "Turno 2",
          vacante: true,
        }));
      result[key] = [...turno1, ...vacantes];
    });
    return result;
  }, [peopleWithLoad, vacantMaintenance]);

  const machineTypeRows = useMemo(
    () => machineTypeSummary(rooms, peopleWithLoad.mantenimiento, "mantenimiento"),
    [rooms, peopleWithLoad]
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

  const applyAssignments = async (key, assignments, label) => {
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

  const distribute = (key, mode) => {
    const people = peopleWithLoad[key].filter((p) => selected[key].includes(p.id));
    if (!people.length) {
      toast({ title: "Incluye al menos una persona en el reparto", variant: "destructive" });
      return;
    }
    applyAssignments(
      key,
      distributeRooms(moduleRooms[key], people, mode, key),
      `${mode === "peso" ? "Reparto por peso" : "Reparto por nº de salas"} · ${WORKLOAD_MODULES[key].label}`
    );
  };

  const clear = (key) =>
    applyAssignments(key, clearAssignments(moduleRooms[key], key), `Asignaciones de ${WORKLOAD_MODULES[key].label.toLowerCase()} borradas`);

  const togglePerson = (key, id) =>
    setSelected((prev) => ({
      ...prev,
      [key]: prev[key].includes(id) ? prev[key].filter((x) => x !== id) : [...prev[key], id],
    }));

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Configurador de Asignación de Salas</h1>
        <p className="text-sm text-slate-500">
          Prioriza las salas por carga de trabajo y reparte de forma equitativa. El reparto se aplica a las salas del
          filtro actual ({moduleRooms[moduleKey].length}) y todos los cambios se guardan automáticamente.
        </p>
      </div>

      <Tabs value={moduleKey} onValueChange={setModuleKey}>
        <TabsList>
          <TabsTrigger value="produccion">Módulo Producción</TabsTrigger>
          <TabsTrigger value="mantenimiento">Módulo Mantenimiento</TabsTrigger>
        </TabsList>

        {Object.values(WORKLOAD_MODULES).map((cfg) => (
          <TabsContent key={cfg.key} value={cfg.key} className="mt-4 space-y-4">
            {cfg.shifts?.length > 0 && (
              <WorkloadShiftPreferences
                shifts={cfg.shifts}
                candidates={candidates[cfg.key]}
                prefs={prefs}
                roomsCount={moduleRooms[cfg.key].length}
                busy={busy}
                onChange={savePrefs}
                onApply={applyPreferences}
              />
            )}
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <WorkloadRoomTable
                rooms={moduleRooms[cfg.key]}
                areas={areas}
                area={area}
                onAreaChange={setArea}
                search={search}
                onSearchChange={setSearch}
                candidates={candidates[cfg.key]}
                moduleKey={cfg.key}
                onPatch={patchRoom}
                onAdd={addRoom}
                onDelete={deleteRoom}
              />
              <WorkloadModulePanel
                cfg={cfg}
                people={peopleWithLoad[cfg.key]}
                loads={peopleWithLoad[cfg.key]}
                selectedIds={selected[cfg.key]}
                onToggle={(id) => togglePerson(cfg.key, id)}
                onSelectAll={() => setSelected((prev) => ({ ...prev, [cfg.key]: candidates[cfg.key].map((c) => c.id) }))}
                onSelectNone={() => setSelected((prev) => ({ ...prev, [cfg.key]: [] }))}
                search={peopleSearch}
                onSearchChange={setPeopleSearch}
                busy={busy}
                onDistribute={(mode) => distribute(cfg.key, mode)}
                onClear={() => clear(cfg.key)}
                typeSummary={cfg.key === "mantenimiento" ? machineTypeRows : null}
                includedCount={selected[cfg.key].length}
              />
            </div>
            <WorkloadOrgChart
              label={cfg.label}
              loads={orgChartLoads[cfg.key]}
              totals={{
                personas: orgChartLoads[cfg.key].length,
                salas: moduleTotals[cfg.key].salas,
                peso: moduleTotals[cfg.key].peso,
              }}
              chipKey={cfg.shifts?.length ? "tipos" : "zonas"}
              pendientes={rooms.length - moduleTotals[cfg.key].salas}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}