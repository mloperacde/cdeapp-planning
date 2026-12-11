import { format } from 'date-fns';
import { AlertCircle, Users } from 'lucide-react';
import { getPlanningInterval } from '@/components/planning/planningTimeline';

export default function GanttOrderBlock({ order, zoom, colorClass, requiredOps, staffDetail, onEditOrder }) {
  const { start, end, endValue } = getPlanningInterval(order);
  const { left, width, clipped } = order._position;
  const qty = order.multi_qty || order.quantity || '';
  const isLate = end < new Date();
  const tooltip = [
    `Nº ${order.order_number} | ${order.priority ? `Pry ${order.priority}` : 'Sin Pry'}`,
    `Artículo: ${order.product_article_code || '-'} — ${order.product_name || '-'}`,
    `Cliente: ${order.client_name || '-'} | Cantidad: ${qty || '-'}`,
    `Inicio: ${order.start_date} | Fin producción: ${endValue || order.start_date}`,
    `Entrega: ${order.committed_delivery_date || '-'}`,
    ...(clipped ? ['Se muestra el tramo de producción dentro del rango visible.'] : []),
    requiredOps !== null ? `Operarios req.: ${requiredOps}${staffDetail ? ` (${staffDetail})` : ''}` : 'Operarios req.: no configurado',
  ].join('\n');
  return (
    <button type="button" data-gantt-order-id={order.id} onClick={() => onEditOrder(order)} title={tooltip}
      aria-label={`Abrir orden ${order.order_number}`}
      className={`absolute rounded shadow border cursor-pointer flex flex-col items-stretch justify-start gap-0.5 text-left font-normal text-primary-foreground pointer-events-auto hover:brightness-110 hover:shadow-lg ${colorClass} ${isLate ? 'ring-1 ring-yellow-400' : ''} ${clipped ? 'border-dashed border-2' : ''}`}
      style={{ left: left + 2, width: width - 4, top: order._row * zoom.rowHeight + 4, height: zoom.rowHeight - 8, padding: '3px 6px', overflow: 'hidden', zIndex: 10 }}>
      <div className="flex items-center gap-1 min-w-0 w-full">
        <span className="font-bold text-[9px] shrink-0 rounded px-1 leading-tight">{order.priority ? `P${order.priority}` : 'S/P'}</span>
        <span className="font-bold text-[10px] truncate flex-1">{order.order_number}</span>
        {order.client_name && <span className="text-[9px] opacity-80 italic truncate max-w-[60px] shrink-0">{order.client_name}</span>}
        {isLate && <AlertCircle className="w-2.5 h-2.5 shrink-0" />}
      </div>
      {(order.product_article_code || order.product_name) && (
        <div className="truncate text-[9px] opacity-90 leading-tight w-full">
          {order.product_article_code && <span className="font-mono opacity-75 mr-1">{order.product_article_code}</span>}{order.product_name}
        </div>
      )}
      <div className="flex items-center gap-1 min-w-0 w-full text-[8px] opacity-80 border-t pt-0.5 mt-0.5">
        {qty !== '' && <span className="rounded px-1 shrink-0">{qty} uds</span>}
        {requiredOps !== null && <span className="rounded px-1 shrink-0 flex items-center gap-0.5"><Users className="w-2 h-2" />{requiredOps}</span>}
        <span>▶ {format(start, 'dd/MM')}</span><span>✓ {format(end, 'dd/MM')}</span>
      </div>
    </button>
  );
}