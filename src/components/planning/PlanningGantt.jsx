import { useEffect, useMemo, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getMachineAlias } from "@/utils/machineAlias";
import { addDays, format, isSameDay, isWeekend, isValid } from "date-fns";
import { buildGanttRows, parsePlanningDate } from "@/components/planning/planningTimeline";
import GanttOrderBlock from "@/components/planning/GanttOrderBlock";
import { es } from "date-fns/locale";
import { AlertCircle, CalendarClock, Users } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

// Devuelve el nº de operarios requeridos para una orden:
// prioriza la configuración granular por actividad (personal_requerido),
// luego operadores_requeridos, finalmente null si no hay info.
const getRequiredOperators = (order) => {
  if (Array.isArray(order.personal_requerido) && order.personal_requerido.length > 0) {
    return order.personal_requerido.reduce((s, r) => s + (Number(r.cantidad_operarios) || 0), 0);
  }
  if (order.operadores_requeridos && order.operadores_requeridos > 0) return order.operadores_requeridos;
  return null;
};

// Lista detallada de actividades/personel para el tooltip
const getStaffDetail = (order) => {
  if (Array.isArray(order.personal_requerido) && order.personal_requerido.length > 0) {
    return order.personal_requerido
      .map(r => `${r.actividad || 'Actividad'}: ${r.cantidad_operarios || 0}`)
      .join(', ');
  }
  return null;
};

const ZOOM_CONFIG = {
  compact:  { dayWidth: 96,  rowHeight: 60 },
  normal:   { dayWidth: 128, rowHeight: 72 },
  detailed: { dayWidth: 160, rowHeight: 88 },
};

export default function PlanningGantt({ orders = [], machines = [], dateRange, onEditOrder, onOrderDrop, onFocusOrder, holidays = [], zoomLevel = "compact" }) {
  const zoom = ZOOM_CONFIG[zoomLevel] || ZOOM_CONFIG.compact;
  const scrollRef = useRef(null);

  const days = useMemo(() => {
    if (!dateRange?.start || !dateRange?.end) return [];
    const start = parsePlanningDate(dateRange.start);
    const end = parsePlanningDate(dateRange.end);
    if (!start || !end || !isValid(start) || !isValid(end)) return [];
    const holidaySet = new Set(holidays.map(h => h.date));
    const dayList = [];
    let current = start;
    while (current <= end) {
      const dateStr = format(current, 'yyyy-MM-dd');
      if (!isWeekend(current) && !holidaySet.has(dateStr)) dayList.push(new Date(current));
      current = addDays(current, 1);
    }
    return dayList;
  }, [dateRange, holidays]);

  // Membership, clipping and row packing use the same production geometry.
  const machineRows = useMemo(
    () => buildGanttRows(machines, orders, days, zoom.dayWidth),
    [machines, orders, days, zoom.dayWidth]
  );

  useEffect(() => {
    const container = scrollRef.current;
    const firstOrder = container?.querySelector('[data-gantt-order-id]');
    if (!firstOrder) return;
    const bounds = container.getBoundingClientRect();
    const orderBounds = firstOrder.getBoundingClientRect();
    container.scrollTop = Math.max(0, container.scrollTop + orderBounds.top - bounds.top - 56);
    container.scrollLeft = Math.max(0, container.scrollLeft + orderBounds.left - bounds.left - 268);
  }, [machineRows]);

  const getPriorityColor = (priority) => {
    switch(priority) {
      case 0: return "bg-gray-500 hover:bg-gray-600";
      case 1: return "bg-red-500 hover:bg-red-600";
      case 2: return "bg-orange-500 hover:bg-orange-600";
      case 3: return "bg-blue-500 hover:bg-blue-600";
      case 4: return "bg-green-500 hover:bg-green-600";
      default: return "bg-slate-500 hover:bg-slate-600";
    }
  };

  const handleDragEnd = (result) => {
    const { destination, draggableId, source } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    if (destination.droppableId.startsWith("timeline|")) {
      const [, machineId, dateStr] = destination.droppableId.split("|");
      const order = orders.find(o => o.id === draggableId);
      if (order && onOrderDrop) onOrderDrop(order, dateStr, machineId);
    }
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Card className="h-[65vh] min-h-96 min-w-0 flex flex-col shadow-md overflow-hidden bg-card">
        <CardHeader className="shrink-0 py-3 border-b bg-slate-50 dark:bg-slate-900">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />
            Cronograma de Producción ({days.length} días laborables)
          </CardTitle>
        </CardHeader>
        <CardContent ref={scrollRef} className="flex-1 min-h-0 min-w-0 p-0 overflow-auto relative">
          {days.length === 0 && <p role="status" className="p-4 text-sm text-muted-foreground">El rango seleccionado no contiene días laborables.</p>}
          {days.length > 0 && machineRows.length === 0 && <p role="status" className="p-4 text-sm text-muted-foreground">No hay órdenes para los filtros seleccionados.</p>}
          <div style={{ width: 256 + days.length * zoom.dayWidth }}>
            {/* Header */}
            <div className="flex border-b sticky top-0 bg-white dark:bg-slate-900 z-30 shadow-sm">
              <div className="w-64 flex-shrink-0 p-2.5 font-bold text-xs border-r bg-slate-50 dark:bg-slate-800 sticky left-0 z-40">
                Máquina / Ubicación
              </div>
              <div className="flex">
                {days.map(day => (
                  <div
                    key={day.toISOString()}
                    className="border-r text-center flex flex-col items-center justify-center py-1.5"
                    style={{ width: `${zoom.dayWidth}px`, minWidth: `${zoom.dayWidth}px`, flexShrink: 0 }}
                  >
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      {format(day, 'EEE', { locale: es })}
                    </div>
                    <div className={`text-xs font-bold ${isSameDay(day, new Date()) ? 'text-blue-600' : ''}`}>
                      {format(day, 'dd MMM')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Machine Rows */}
            {machineRows.map(machine => {
              const rowHeightPx = machine.numRows * zoom.rowHeight + 12;
              return (
                <div key={machine.id} className="flex border-b transition-colors group">
                  {/* Left Column */}
                  <div className="w-64 flex-shrink-0 border-r sticky left-0 bg-white dark:bg-slate-900 z-20 flex flex-col shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                    <div className="p-3 font-medium text-sm border-b bg-slate-50/50 dark:bg-slate-800/50">
                      <div className="font-bold text-slate-800 dark:text-slate-200" title={getMachineAlias(machine)}>
                        {getMachineAlias(machine)}
                      </div>
                    </div>
                    <div className="flex-1 bg-slate-100/50 dark:bg-slate-900/50 p-1.5 min-h-[40px]">
                      <div className="text-[9px] font-semibold text-slate-400 mb-1 uppercase tracking-wider">
                        {machine.backlog.length === 0 && 'Sin programar (0)'}
                        {machine.backlogSinFecha > 0 && <>Sin programar ({machine.backlogSinFecha})</>}
                        {machine.backlogSinFecha > 0 && machine.backlogFueraRango > 0 && ' · '}
                        {machine.backlogFueraRango > 0 && (
                          <span className="text-amber-600">Fuera del rango ({machine.backlogFueraRango})</span>
                        )}
                      </div>
                      <Droppable droppableId={`backlog|${machine.id}`}>
                        {(provided) => (
                          <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-1 min-h-[20px] max-h-40 overflow-y-auto pr-0.5">
                            {machine.backlog.map((order, index) => (
                              <Draggable key={order.id} draggableId={order.id} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className={`bg-white dark:bg-slate-800 px-1.5 py-1 rounded border shadow-sm text-[10px] cursor-grab active:cursor-grabbing ${snapshot.isDragging ? 'opacity-80 ring-2 ring-blue-500 z-50' : ''}`}
                                    style={provided.draggableProps.style}
                                  >
                                    <div className="flex justify-between items-center gap-1">
                                      <span className="font-bold text-blue-700 dark:text-blue-400">{order.order_number}</span>
                                      <Badge variant="outline" className="h-3 px-1 text-[8px]">
                                        {order.priority === 0 ? 'S/P' : `P${order.priority}`}
                                      </Badge>
                                    </div>
                                    {order.client_name && <div className="truncate text-[9px] text-slate-500 italic">{order.client_name}</div>}
                                    <div className="truncate text-[9px] text-slate-600 dark:text-slate-400">
                                      {order.product_article_code || '—'}
                                    </div>
                                    {order.product_name && <div className="truncate text-[8px] text-slate-500 italic">{order.product_name}</div>}
                                    <div className="flex items-center gap-1 text-[8px] text-slate-500 mt-0.5">
                                      {(order.quantity || order.multi_qty) && <span>{order.multi_qty || order.quantity} uds</span>}
                                      {(() => {
                                        const ops = getRequiredOperators(order);
                                        return ops !== null && (
                                          <span className="flex items-center gap-0.5 text-blue-600 font-medium">
                                            <Users className="w-2 h-2" />{ops}
                                          </span>
                                        );
                                      })()}
                                    </div>
                                    {onFocusOrder && parsePlanningDate(order.start_date) && (
                                      <button type="button" className="mt-1 text-[10px] font-medium text-primary underline underline-offset-2"
                                        onClick={(event) => { event.stopPropagation(); onFocusOrder(order); }}>
                                        Ver en timeline
                                      </button>
                                    )}
                                  </div>
                                )}
                              </Draggable>
                            ))}
                            {provided.placeholder}
                          </div>
                        )}
                      </Droppable>
                    </div>
                  </div>

                  {/* Timeline Grid */}
                  <div className="flex relative flex-shrink-0" style={{ width: days.length * zoom.dayWidth, minHeight: rowHeightPx }}>
                    {days.map(day => {
                      const dateStr = format(day, 'yyyy-MM-dd');
                      return (
                        <Droppable key={dateStr} droppableId={`timeline|${machine.id}|${dateStr}`}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className={`border-r transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50/50 dark:bg-blue-900/20' : 'bg-transparent'}`}
                              style={{ width: `${zoom.dayWidth}px`, minWidth: `${zoom.dayWidth}px`, minHeight: `${rowHeightPx}px` }}
                            >
                              <div className="opacity-0 pointer-events-none">{provided.placeholder}</div>
                            </div>
                          )}
                        </Droppable>
                      );
                    })}

                    {/* Scheduled orders — absolutely positioned */}
                    <div className="absolute inset-0 overflow-visible pointer-events-none">
                      {machine.scheduled.map(order => (
                        <GanttOrderBlock key={order.id} order={order} zoom={zoom}
                          colorClass={getPriorityColor(order.priority)} requiredOps={getRequiredOperators(order)}
                          staffDetail={getStaffDetail(order)} onEditOrder={onEditOrder} />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </DragDropContext>
  );
}