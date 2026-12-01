/**
 * Lógica pura del configurador de carga de trabajo por sala.
 * Hay dos módulos independientes de reparto: producción y mantenimiento.
 */

export const PRIORITY_WEIGHTS = { Alta: 3, Media: 2, Baja: 1 };
export const PRIORITY_OPTIONS = ["Alta", "Media", "Baja"];

// Tolerancia de carga (en puntos) que se admite antes de abrir una zona nueva a otra persona
const AREA_TOLERANCE = PRIORITY_WEIGHTS.Alta;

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
    return {
      ...p,
      salas: mine.length,
      peso: mine.reduce((acc, r) => acc + weightOf(r), 0),
      zonas: new Set(mine.map((r) => r.area)).size,
    };
  });
}

const totalWeight = (rooms = []) => rooms.reduce((acc, r) => acc + weightOf(r), 0);
const byWeightDesc = (a, b) => weightOf(b) - weightOf(a) || String(a.codigo).localeCompare(String(b.codigo));

/**
 * Reparto automático de las salas indicadas entre las personas indicadas.
 * modo "peso"   → equilibra la carga y concentra a cada persona en las mínimas áreas posible
 * modo "numero" → equilibra el número de salas
 */
export function distributeRooms(rooms = [], people = [], mode = "peso", moduleKey = "produccion") {
  if (!people.length) return [];
  const { idField, nameField } = WORKLOAD_MODULES[moduleKey];

  if (mode === "numero") {
    const ordered = [...rooms].sort(byWeightDesc);
    return ordered.map((room, i) => {
      const p = people[i % people.length];
      return { id: room.id, [idField]: p.id, [nameField]: p.nombre };
    });
  }

  // Agrupamos por área: primero las áreas de mayor carga
  const byArea = new Map();
  rooms.forEach((r) => {
    const area = r.area || "Sin área";
    if (!byArea.has(area)) byArea.set(area, []);
    byArea.get(area).push(r);
  });
  const orderedAreas = [...byArea.entries()].sort((a, b) => totalWeight(b[1]) - totalWeight(a[1]));

  const load = new Map(people.map((p) => [p.id, 0]));
  const areasOf = new Map(people.map((p) => [p.id, new Set()]));
  const out = [];

  orderedAreas.forEach(([area, areaRooms]) => {
    [...areaRooms].sort(byWeightDesc).forEach((room) => {
      const minLoad = Math.min(...people.map((p) => load.get(p.id)));
      // Preferencia: quien ya cubre la zona y no se aleja demasiado de la carga mínima
      const inArea = people.filter(
        (p) => areasOf.get(p.id).has(area) && load.get(p.id) <= minLoad + AREA_TOLERANCE
      );
      const pool = inArea.length ? inArea : people;
      const best = [...pool].sort(
        (a, b) =>
          load.get(a.id) - load.get(b.id) ||
          areasOf.get(a.id).size - areasOf.get(b.id) ||
          a.nombre.localeCompare(b.nombre)
      )[0];
      load.set(best.id, load.get(best.id) + weightOf(room));
      areasOf.get(best.id).add(area);
      out.push({ id: room.id, [idField]: best.id, [nameField]: best.nombre });
    });
  });

  return out;
}

export function clearAssignments(rooms = [], moduleKey = "produccion") {
  const { idField, nameField } = WORKLOAD_MODULES[moduleKey];
  return rooms.map((r) => ({ id: r.id, [idField]: "", [nameField]: "" }));
}