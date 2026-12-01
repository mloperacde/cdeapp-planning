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
    groupBy: (room) => room.area,
    groupLabel: "zonas",
    help: "equilibra la carga (Alta=3 · Media=2 · Baja=1) y concentra a cada persona en el menor número de áreas posible, para supervisar zonas contiguas y no dispersas.",
    // Las salas de limpieza no forman parte del reparto de producción
    eligible: (room) => !/LIMPIEZA/i.test(room.tipo_maquinaria || ""),
    match: (e) => e.departamento === "PRODUCCIÓN" && /JEFE DE TURNO/i.test(e.puesto || ""),
  },
  mantenimiento: {
    key: "mantenimiento",
    label: "Mantenimiento",
    subtitle: "Personal de mantenimiento (excepto mantenimiento instalaciones)",
    idField: "mantenimiento_asignado_id",
    nameField: "mantenimiento_asignado_nombre",
    groupBy: (room) => `${room.area} · ${room.tipo_maquinaria || "Sin tipo"}`,
    groupLabel: "zonas y tipos",
    help: "equilibra la carga (Alta=3 · Media=2 · Baja=1) y concentra a cada persona en el menor número de zonas y tipos de máquina posible, para que cada técnico se especialice en las máquinas de sus zonas.",
    // Una columna de asignación por turno en el asignador de salas
    shifts: [
      { key: "t1", label: "Turno 1", idField: "mantenimiento_t1_asignado_id", nameField: "mantenimiento_t1_asignado_nombre" },
      { key: "t2", label: "Turno 2", idField: "mantenimiento_t2_asignado_id", nameField: "mantenimiento_t2_asignado_nombre" },
    ],
    // El responsable del departamento no entra en el reparto (solo los operarios/técnicos)
    match: (e) =>
      e.departamento === "MANTENIMIENTO" &&
      !/INSTALACION|RESPONSABLE/i.test(e.puesto || ""),
  },
};

export const weightOf = (room) => PRIORITY_WEIGHTS[room?.prioridad] || PRIORITY_WEIGHTS.Media;

/** Salas que entran en el reparto de un módulo */
export const moduleRooms = (rooms = [], moduleKey = "produccion") => {
  const { eligible } = WORKLOAD_MODULES[moduleKey];
  return eligible ? rooms.filter(eligible) : rooms;
};

/** Encargos de mantenimiento por turno */
export const MAINTENANCE_ROLES = [
  { key: "limpieza", label: "Limpieza" },
  { key: "bossar", label: "Bossar" },
  { key: "perfect", label: "Perfect" },
  { key: "frascos1", label: "Frascos 1" },
  { key: "frascos2", label: "Frascos 2" },
];

export const VACANT_VALUE = "vacante";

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
    .map((e) => ({
      id: e.id,
      nombre: e.nombre || "",
      detalle: e.puesto || "",
      turno: e.equipo || e.tipo_turno || "Sin turno",
    }))
    .sort((a, b) => a.turno.localeCompare(b.turno) || a.nombre.localeCompare(b.nombre));
}

/** Campos de asignación del módulo (incluye una columna por turno cuando existen) */
const assignmentFields = (cfg) => [cfg.idField, ...(cfg.shifts || []).map((s) => s.idField)];

export function personLoads(rooms = [], people = [], moduleKey = "produccion") {
  const cfg = WORKLOAD_MODULES[moduleKey];
  const fields = assignmentFields(cfg);
  return people.map((p) => {
    const mine = rooms.filter((r) => fields.some((f) => r[f] === p.id));
    return {
      ...p,
      salas: mine.length,
      peso: mine.reduce((acc, r) => acc + weightOf(r), 0),
      zonas: new Set(mine.map((r) => r.area)).size,
      grupos: new Set(mine.map((r) => cfg.groupBy(r))).size,
      tipos: new Set(mine.map((r) => r.tipo_maquinaria).filter(Boolean)).size,
      zonasLista: [...new Set(mine.map((r) => r.area).filter(Boolean))],
      tiposLista: [...new Set(mine.map((r) => r.tipo_maquinaria).filter(Boolean))],
      salasLista: mine.map((r) => r.codigo).filter(Boolean),
    };
  });
}

/** Totales del módulo: salas con alguna asignación y su carga */
export function moduleTotals(rooms = [], moduleKey = "produccion") {
  const fields = assignmentFields(WORKLOAD_MODULES[moduleKey]);
  const assigned = rooms.filter((r) => fields.some((f) => r[f]));
  return { salas: assigned.length, peso: assigned.reduce((acc, r) => acc + weightOf(r), 0) };
}

const totalWeight = (rooms = []) => rooms.reduce((acc, r) => acc + weightOf(r), 0);
const byWeightDesc = (a, b) => weightOf(b) - weightOf(a) || String(a.codigo).localeCompare(String(b.codigo));

/**
 * Reparto automático de las salas indicadas entre las personas indicadas.
 * modo "peso"   → equilibra la carga y concentra a cada persona en los mínimos grupos
 *                 (áreas en producción; zonas + tipo de máquina en mantenimiento)
 * modo "numero" → equilibra el número de salas
 */
export function distributeRooms(rooms = [], people = [], mode = "peso", moduleKey = "produccion") {
  if (!people.length) return [];
  const cfg = WORKLOAD_MODULES[moduleKey];
  const { idField, nameField, groupBy } = cfg;

  if (mode === "numero") {
    const ordered = [...rooms].sort(byWeightDesc);
    return ordered.map((room, i) => {
      const p = people[i % people.length];
      return { id: room.id, [idField]: p.id, [nameField]: p.nombre };
    });
  }

  // Agrupamos por zona (y tipo de máquina en mantenimiento): primero los grupos de mayor carga
  const groups = new Map();
  rooms.forEach((room) => {
    const key = groupBy(room) || "Sin zona";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(room);
  });
  const orderedGroups = [...groups.entries()].sort((a, b) => totalWeight(b[1]) - totalWeight(a[1]));

  const load = new Map(people.map((p) => [p.id, 0]));
  const groupsOf = new Map(people.map((p) => [p.id, new Set()]));
  const out = [];

  orderedGroups.forEach(([groupKey, groupRooms]) => {
    [...groupRooms].sort(byWeightDesc).forEach((room) => {
      const minLoad = Math.min(...people.map((p) => load.get(p.id)));
      // Preferencia: quien ya cubre ese grupo y no se aleja demasiado de la carga mínima
      const inGroup = people.filter(
        (p) => groupsOf.get(p.id).has(groupKey) && load.get(p.id) <= minLoad + AREA_TOLERANCE
      );
      const pool = inGroup.length ? inGroup : people;
      const best = [...pool].sort(
        (a, b) =>
          load.get(a.id) - load.get(b.id) ||
          groupsOf.get(a.id).size - groupsOf.get(b.id).size ||
          a.nombre.localeCompare(b.nombre)
      )[0];
      load.set(best.id, load.get(best.id) + weightOf(room));
      groupsOf.get(best.id).add(groupKey);
      out.push({ id: room.id, [idField]: best.id, [nameField]: best.nombre });
    });
  });

  return out;
}

export function clearAssignments(rooms = [], moduleKey = "produccion") {
  const { idField, nameField } = WORKLOAD_MODULES[moduleKey];
  return rooms.map((r) => ({ id: r.id, [idField]: "", [nameField]: "" }));
}

/** Estructura supuesta de mantenimiento: personas previstas por tipo de máquina */
export const MAINTENANCE_STRUCTURE = [
  { key: "LIMPIEZAS", label: "Limpiezas", previsto: 2, detalle: "1 persona por turno" },
  { key: "BOSSAR", label: "Bossar", previsto: 1, detalle: "1 persona" },
  { key: "PERFECT", label: "Perfect", previsto: 1, detalle: "1 persona" },
  { key: "FRASCOS", label: "Frascos", previsto: 2, detalle: "2 personas" },
];

/** Normaliza el tipo de máquina de una sala (p. ej. "FRASCOS + CELO" → "FRASCOS") */
export function normalizeMachineType(tipo) {
  const s = String(tipo || "").toUpperCase();
  if (s.includes("FRASCO")) return "FRASCOS";
  if (s.includes("BOSSAR")) return "BOSSAR";
  if (s.includes("PERFECT")) return "PERFECT";
  if (s.includes("LIMPIEZA")) return "LIMPIEZAS";
  return s.trim() || "SIN TIPO";
}

/** Resumen por tipo de máquina: salas, peso, personas asignadas y previstas */
export function machineTypeSummary(rooms = [], people = [], moduleKey = "mantenimiento") {
  const cfg = WORKLOAD_MODULES[moduleKey];
  const { idField, nameField } = cfg;
  const shiftFields = (cfg.shifts || []).map((s) => s.idField);
  const shiftNameFields = (cfg.shifts || []).map((s) => s.nameField);

  const groups = new Map();
  rooms.forEach((room) => {
    const key = normalizeMachineType(room.tipo_maquinaria);
    if (!groups.has(key)) groups.set(key, { salas: 0, peso: 0, personas: new Set() });
    const g = groups.get(key);
    g.salas += 1;
    g.peso += weightOf(room);
    // Con columnas por turno, las personas salen de la asignación real de cada turno
    const assignedNames = shiftFields.length
      ? shiftNameFields.map((f) => room[f]).filter(Boolean)
      : [room[nameField]].filter(Boolean);
    if (!shiftFields.length && room[idField] && !assignedNames.length) assignedNames.push("—");
    assignedNames.forEach((n) => g.personas.add(n));
  });

  const rows = MAINTENANCE_STRUCTURE.map((s) => {
    const g = groups.get(s.key);
    return { ...s, salas: g?.salas || 0, peso: g?.peso || 0, personas: [...(g?.personas || [])] };
  });

  // Tipos de máquina no contemplados en la estructura supuesta
  groups.forEach((g, key) => {
    if (MAINTENANCE_STRUCTURE.some((s) => s.key === key)) return;
    rows.push({ key, label: key, previsto: 0, detalle: "Fuera de estructura", salas: g.salas, peso: g.peso, personas: [...g.personas] });
  });

  return rows;
}

const ROLE_BY_TYPE = { BOSSAR: "bossar", PERFECT: "perfect", LIMPIEZAS: "limpieza" };

const roleOfRoom = (room) => ROLE_BY_TYPE[normalizeMachineType(room.tipo_maquinaria)];

/**
 * Aplica las preferencias por turno a las salas: cada sala toma en su columna de turno
 * a la persona preferente del tipo de máquina; los frascos se reparten entre Frascos 1 y 2.
 */
export function applyShiftPreferences(rooms = [], shifts = [], prefs = {}, candidates = []) {
  const nameById = new Map(candidates.map((c) => [c.id, c.nombre]));
  const frascosRooms = rooms.filter((r) => normalizeMachineType(r.tipo_maquinaria) === "FRASCOS");
  const updates = new Map(rooms.map((r) => [r.id, { id: r.id }]));

  shifts.forEach((shift) => {
    const pref = prefs[shift.key] || {};
    const set = (roomId, personId) => {
      const u = updates.get(roomId);
      if (!u) return;
      // Puesto vacante: la sala queda sin persona asignada en ese turno
      if (personId === VACANT_VALUE) {
        u[shift.idField] = "";
        u[shift.nameField] = "";
        return;
      }
      if (!personId) return;
      u[shift.idField] = personId;
      u[shift.nameField] = nameById.get(personId) || "";
    };

    rooms.forEach((room) => {
      const role = roleOfRoom(room);
      if (role && pref[role]) set(room.id, pref[role]);
    });

    const frascosPairs = [
      { role: "frascos1", id: pref.frascos1 },
      { role: "frascos2", id: pref.frascos2 },
    ].filter((p) => p.id && p.id !== VACANT_VALUE);

    if (frascosPairs.length === 1) {
      frascosRooms.forEach((room) => set(room.id, frascosPairs[0].id));
    } else if (frascosPairs.length > 1) {
      const people = frascosPairs.map((p) => ({ id: p.id, nombre: nameById.get(p.id) || "" }));
      distributeRooms(frascosRooms, people, "peso", "mantenimiento").forEach((a) =>
        set(a.id, a.mantenimiento_asignado_id)
      );
    } else if (pref.frascos1 === VACANT_VALUE || pref.frascos2 === VACANT_VALUE) {
      frascosRooms.forEach((room) => set(room.id, VACANT_VALUE));
    }
  });

  return [...updates.values()].filter((u) => Object.keys(u).length > 1);
}

/** Puestos vacantes marcados en las preferencias por turno (aparecen en el organigrama) */
export function vacantSlots(rooms = [], prefs = {}, moduleKey = "mantenimiento") {
  const cfg = WORKLOAD_MODULES[moduleKey];
  const slots = [];
  (cfg.shifts || []).forEach((shift) => {
    const pref = prefs[shift.key] || {};
    MAINTENANCE_ROLES.forEach((role) => {
      if (pref[role.key] !== VACANT_VALUE) return;
      const roleRooms = rooms.filter((r) =>
        role.key.startsWith("frascos")
          ? normalizeMachineType(r.tipo_maquinaria) === "FRASCOS"
          : roleOfRoom(r) === role.key
      );
      slots.push({
        id: `vacante-${shift.key}-${role.key}`,
        nombre: `Vacante · ${role.label}`,
        detalle: `${shift.label} · puesto por cubrir`,
        turno: shift.label,
        salas: roleRooms.length,
        peso: roleRooms.reduce((acc, r) => acc + weightOf(r), 0),
        salasLista: roleRooms.map((r) => r.codigo).filter(Boolean),
        zonasLista: [],
        tiposLista: [],
        vacante: true,
      });
    });
  });
  return slots;
}