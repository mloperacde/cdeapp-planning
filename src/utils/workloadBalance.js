/**
 * Lógica pura del configurador de carga de trabajo por sala.
 */

export const PRIORITY_WEIGHTS = { Alta: 3, Media: 2, Baja: 1 };
export const PRIORITY_OPTIONS = ["Alta", "Media", "Baja"];
export const ROLES = ["Mantenimiento", "Jefe de turno"];

export const weightOf = (room) => PRIORITY_WEIGHTS[room?.prioridad] || PRIORITY_WEIGHTS.Media;

export function summarizeRooms(rooms = []) {
  const total = rooms.length;
  const asignadas = rooms.filter((r) => r.asignado_empleado_id).length;
  const pesoTotal = rooms.reduce((acc, r) => acc + weightOf(r), 0);
  return { total, asignadas, pendientes: total - asignadas, pesoTotal };
}

/** Personas candidatas a partir de la estructura organizativa (base maestra) */
export function buildCandidates(employees = []) {
  return (employees || [])
    .filter((e) => (e.estado_empleado || "Alta") === "Alta")
    .filter((e) => e.departamento === "MANTENIMIENTO" || /JEFE DE TURNO/i.test(e.puesto || ""))
    .map((e) => ({
      id: e.id,
      nombre: e.nombre || "",
      rol: /JEFE DE TURNO/i.test(e.puesto || "") ? "Jefe de turno" : "Mantenimiento",
    }))
    .sort((a, b) => a.rol.localeCompare(b.rol) || a.nombre.localeCompare(b.nombre));
}

export function personLoads(rooms = [], people = []) {
  return people.map((p) => {
    const mine = rooms.filter((r) => r.asignado_empleado_id === p.id);
    return { ...p, salas: mine.length, peso: mine.reduce((acc, r) => acc + weightOf(r), 0) };
  });
}

/**
 * Reparto automático de las salas indicadas entre las personas indicadas.
 * modo "peso"   → equilibra la suma de pesos (carga real)
 * modo "numero" → equilibra el número de salas
 */
export function distributeRooms(rooms = [], people = [], mode = "peso") {
  if (!people.length) return [];
  const ordered = [...rooms].sort(
    (a, b) => weightOf(b) - weightOf(a) || String(a.codigo).localeCompare(String(b.codigo))
  );

  if (mode === "numero") {
    return ordered.map((room, i) => {
      const p = people[i % people.length];
      return {
        id: room.id,
        asignado_empleado_id: p.id,
        asignado_nombre: p.nombre,
        asignado_rol: p.rol,
      };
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
    return {
      id: room.id,
      asignado_empleado_id: best.id,
      asignado_nombre: best.nombre,
      asignado_rol: best.rol,
    };
  });
}

export function clearAssignments(rooms = []) {
  return rooms.map((r) => ({
    id: r.id,
    asignado_empleado_id: "",
    asignado_nombre: "",
    asignado_rol: "",
  }));
}