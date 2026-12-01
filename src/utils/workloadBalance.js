/**
 * Lógica pura del configurador de carga de trabajo por sala.
 * Hay dos módulos independientes de reparto: producción y mantenimiento.
 */

export const PRIORITY_WEIGHTS = { Alta: 3, Media: 2, Baja: 1 };
export const PRIORITY_OPTIONS = ["Alta", "Media", "Baja"];

export const WORKLOAD_MODULES = {
  produccion: {
    key: "produccion",
    label: "Producción",
    subtitle: "Jefes de turno de producción (resto de jefes excluidos)",
    idField: "produccion_asignado_id",
    nameField: "produccion_asignado_nombre",
    match: (e) => e.departamento === "PRODUCCIÓN" && /JEFE DE TURNO/i.test(e.puesto || ""),
  },
  mantenimiento: {
    key: "mantenimiento",
    label: "Mantenimiento",
    subtitle: "Personal de mantenimiento (excepto mantenimiento instalaciones)",
    idField: "mantenimiento_asignado_id",
    nameField: "mantenimiento_asignado_nombre",
    match: (e) => e.departamento === "MANTENIMIENTO" && !/INSTALACION/i.test(e.puesto || ""),
  },
};

export const weightOf = (room) => PRIORITY_WEIGHTS[room?.prioridad] || PRIORITY_WEIGHTS.Media;

export function summarizeRooms(rooms = [], moduleKey = "produccion") {
  const idField = WORKLOAD_MODULES[moduleKey].idField;
  const total = rooms.length;
  const asignadas = rooms.filter((r) => r[idField]).length;
  const pesoTotal = rooms.reduce((acc, r) => acc + weightOf(r), 0);
  return { total, asignadas, pendientes: total - asignadas, pesoTotal };
}

/** Personas candidatas del módulo a partir de la estructura organizativa */
export function buildCandidates(employees = [], moduleKey = "produccion") {
  const cfg = WORKLOAD_MODULES[moduleKey];
  return (employees || [])
    .filter((e) => (e.estado_empleado || "Alta") === "Alta")
    .filter(cfg.match)
    .map((e) => ({ id: e.id, nombre: e.nombre || "", detalle: e.puesto || "" }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export function personLoads(rooms = [], people = [], moduleKey = "produccion") {
  const idField = WORKLOAD_MODULES[moduleKey].idField;
  return people.map((p) => {
    const mine = rooms.filter((r) => r[idField] === p.id);
    return { ...p, salas: mine.length, peso: mine.reduce((acc, r) => acc + weightOf(r), 0) };
  });
}

/**
 * Reparto automático de las salas indicadas entre las personas indicadas.
 * modo "peso"   → equilibra la suma de pesos (carga real)
 * modo "numero" → equilibra el número de salas
 */
export function distributeRooms(rooms = [], people = [], mode = "peso", moduleKey = "produccion") {
  if (!people.length) return [];
  const { idField, nameField } = WORKLOAD_MODULES[moduleKey];
  const ordered = [...rooms].sort(
    (a, b) => weightOf(b) - weightOf(a) || String(a.codigo).localeCompare(String(b.codigo))
  );

  if (mode === "numero") {
    return ordered.map((room, i) => {
      const p = people[i % people.length];
      return { id: room.id, [idField]: p.id, [nameField]: p.nombre };
    });
  }

  const load = new Map(people.map((p) => [p.id, { peso: 0, salas: 0 }]));
  return ordered.map((room) => {
    let best = people[0];
    people.forEach((p) => {
      const current = load.get(p.id);
      const bestLoad = load.get(best.id);
      if (current.peso < bestLoad.peso || (current.peso === bestLoad.peso && current.salas < bestLoad.salas)) {
        best = p;
      }
    });
    const l = load.get(best.id);
    l.peso += weightOf(room);
    l.salas += 1;
    return { id: room.id, [idField]: best.id, [nameField]: best.nombre };
  });
}

export function clearAssignments(rooms = [], moduleKey = "produccion") {
  const { idField, nameField } = WORKLOAD_MODULES[moduleKey];
  return rooms.map((r) => ({ id: r.id, [idField]: "", [nameField]: "" }));
}