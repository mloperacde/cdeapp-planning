import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import { PRIORITY_OPTIONS, weightOf } from "@/utils/workloadBalance";

const PRIORITY_BADGE = {
  Alta: "bg-red-100 text-red-700",
  Media: "bg-amber-100 text-amber-700",
  Baja: "bg-green-100 text-green-700",
};

export default function WorkloadRoomRow({ room, candidates, onPatch, onDelete }) {
  const [cliente, setCliente] = useState(room.cliente || "");
  const [tipo, setTipo] = useState(room.tipo_maquinaria || "");

  const commit = (field, value) => {
    if ((room[field] || "") !== value) onPatch(room.id, { [field]: value });
  };

  return (
    <tr className="border-b last:border-0 hover:bg-slate-50/70">
      <td className="px-3 py-2 font-semibold text-sm whitespace-nowrap">{room.codigo}</td>
      <td className="px-3 py-2">
        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 whitespace-nowrap">
          {room.area}
        </span>
      </td>
      <td className="px-3 py-2">
        <Select value={room.prioridad || "Media"} onValueChange={(v) => onPatch(room.id, { prioridad: v })}>
          <SelectTrigger className="h-8 w-[110px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITY_OPTIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="px-3 py-2">
        <span
          className={`inline-flex min-w-[26px] justify-center rounded px-1.5 py-0.5 text-xs font-bold ${
            PRIORITY_BADGE[room.prioridad] || PRIORITY_BADGE.Media
          }`}
        >
          {weightOf(room)}
        </span>
      </td>
      <td className="px-3 py-2">
        <Input
          value={cliente}
          onChange={(e) => setCliente(e.target.value)}
          onBlur={() => commit("cliente", cliente)}
          placeholder="Cliente"
          className="h-8 min-w-[140px] text-xs"
        />
      </td>
      <td className="px-3 py-2">
        <Input
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          onBlur={() => commit("tipo_maquinaria", tipo)}
          placeholder="Tipo de maquinaria"
          className="h-8 min-w-[150px] text-xs"
        />
      </td>
      <td className="px-3 py-2">
        <Select
          value={room.asignado_empleado_id || "none"}
          onValueChange={(v) => {
            if (v === "none") {
              onPatch(room.id, { asignado_empleado_id: "", asignado_nombre: "", asignado_rol: "" });
              return;
            }
            const p = candidates.find((c) => c.id === v);
            onPatch(room.id, {
              asignado_empleado_id: v,
              asignado_nombre: p?.nombre || "",
              asignado_rol: p?.rol || "",
            });
          }}
        >
          <SelectTrigger className="h-8 w-[190px] text-xs">
            <SelectValue placeholder="Sin asignar" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">— Sin asignar —</SelectItem>
            {candidates.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre} · {c.rol}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="px-2 py-2 text-right">
        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-600" onClick={() => onDelete(room)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
}