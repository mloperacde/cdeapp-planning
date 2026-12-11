import { parseDateES } from '@/utils/parseDateES';

// Date-only values belong to the local planning day, not midnight UTC.
export function parsePlanningDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  return parseDateES(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00` : text);
}

export function getPlanningInterval(order) {
  const start = parsePlanningDate(order.start_date);
  if (!start) return null;
  // Production end determines machine occupancy; delivery is only a fallback.
  const endValue = parsePlanningDate(order.planned_end_date)
    ? order.planned_end_date : order.committed_delivery_date;
  const end = parsePlanningDate(endValue) || new Date(start);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(endValue || '').trim())) end.setHours(23, 59, 59, 999);
  return { start, end: end < start ? new Date(start) : end, endValue };
}

export function getGanttPosition(interval, days, dayWidth) {
  if (!interval || !days.length) return null;
  const dayEnd = (day) => { const end = new Date(day); end.setHours(23, 59, 59, 999); return end; };
  // A holiday-only or entirely offscreen interval has no cell to draw in.
  if (!days.some(day => interval.start <= dayEnd(day) && interval.end >= day)) return null;
  const coordinate = (date) => {
    const index = days.findIndex(day => day.toDateString() === date.toDateString());
    if (index !== -1) {
      const hour = date.getHours() + date.getMinutes() / 60;
      return (index + Math.min(1, Math.max(0, (hour - 7) / 15))) * dayWidth;
    }
    const next = days.findIndex(day => day > date);
    return (next === -1 ? days.length : next) * dayWidth;
  };
  const totalWidth = days.length * dayWidth;
  const minWidth = Math.min(dayWidth / 2, totalWidth);
  const left = Math.min(Math.max(0, coordinate(interval.start)), totalWidth - minWidth);
  const right = Math.min(totalWidth, coordinate(interval.end));
  return {
    left,
    width: Math.min(totalWidth - left, Math.max(minWidth, right - left)),
    clipped: interval.start < days[0] || interval.end > dayEnd(days[days.length - 1]),
  };
}

export function buildGanttRows(machines, orders, days, dayWidth) {
  const byMachine = new Map();
  for (const order of orders) {
    const key = String(order.machine_id || '');
    if (!byMachine.has(key)) byMachine.set(key, []);
    byMachine.get(key).push(order);
  }
  return machines.flatMap(machine => {
    const machineOrders = byMachine.get(String(machine.id)) || [];
    if (!machineOrders.length) return [];
    const scheduled = [];
    const backlog = [];
    for (const order of machineOrders) {
      const interval = getPlanningInterval(order);
      const position = getGanttPosition(interval, days, dayWidth);
      if (position) scheduled.push({ ...order, _position: position, _startTs: interval.start.getTime() });
      else backlog.push(order);
    }
    scheduled.sort((a, b) => a._position.left - b._position.left || a._startTs - b._startTs || (a.priority || 999) - (b.priority || 999));
    const rowEnds = [];
    for (const order of scheduled) {
      const freeRow = rowEnds.findIndex(end => end <= order._position.left);
      order._row = freeRow < 0 ? rowEnds.length : freeRow;
      rowEnds[order._row] = order._position.left + order._position.width;
    }
    backlog.sort((a, b) => (a.priority || 999) - (b.priority || 999));
    const backlogSinFecha = backlog.filter(order => !parsePlanningDate(order.start_date)).length;
    return [{ ...machine, scheduled, backlog, backlogSinFecha, backlogFueraRango: backlog.length - backlogSinFecha, numRows: Math.max(1, rowEnds.length) }];
  });
}