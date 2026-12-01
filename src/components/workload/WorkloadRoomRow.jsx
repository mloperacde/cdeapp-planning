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
import { PRIORITY_OPTIONS, WORKLOAD_MODULES, weightOf } from "@/utils/workloadBalance";

const PRIORITY_BADGE = {
  Alta: "bg-red-100 text-red-700",
  Media: "bg-amber-100 text-amber-700",
  Baja: "bg-green-100 text-green-700",
};

export default function WorkloadRoomRow({ room, candidates, moduleKey, onPatch, onDelete }) {
  const [cliente, setCliente] = useState(room.cliente || "");
  const [tipo, setTipo] = useState(room.tipo_maquinaria || "");
  const { idField, nameField, label, shifts } = WORKLOAD_MODULES[moduleKey];
  const assignedId = room[idField] || "";
  const assignedName = room[nameField] || "";
  const isMissing = assignedId && !candidates.some((c) => c.id === assignedId);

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
          className="h-8 min-w-[130px] text-xs"
        />
      </td>
      <td className="px-3 py-2">
        <Input
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          onBlur={() => commit("tipo_maquinaria", tipo)}
          placeholder="Tipo de maquinaria"
          className="h-8 min-w-[140px] text-xs"
        />
      </td>
      {!shifts?.length && (
      <td className="px-3 py-2">
        <Select
          value={assignedId || "none"}
          onValueChange={(v) => {
            if (v === "none") {
              onPatch(room.id, { [idField]: "", [nameField]: "" });
              return;
            }
            const p = candidates.find((c) => c.id === v);
            onPatch(room.id, { [idField]: v, [nameField]: p?.nombre || "" });
          }}
        >
          <SelectTrigger className="h-8 w-[190px] text-xs">
            <SelectValue placeholder={`Sin ${label.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">— Sin asignar —</SelectItem>
            {isMissing && <SelectItem value={assignedId}>{assignedName} (no disponible)</SelectItem>}
            {candidates.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      )}
      {(shifts || []).map((s) => {
        const shiftId = room[s.idField] || "";
        const shiftName = room[s.nameField] || "";
        const options = candidates.filter((c) => (c.turno || "") === s.label);
        const shiftMissing = shiftId && !options.some((c) => c.id === shiftId);
        return (
          <td key={s.key} className="px-3 py-2">
            <Select
              value={shiftId || "none"}
              onValueChange={(v) => {
                if (v === "none") {
                  onPatch(room.id, { [s.idField]: "", [s.nameField]: "" });
                  return;
                }
                const p = options.find((c) => c.id === v);
                onPatch(room.id, { [s.idField]: v, [s.nameField]: p?.nombre || "" });
              }}
            >
              <SelectTrigger className="h-8 w-[170px] text-xs">
                <SelectValue placeholder={`Sin ${s.label.toLowerCase()}`} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Sin asignar —</SelectItem>
                {shiftMissing && <SelectItem value={shiftId}>{shiftName} (no disponible)</SelectItem>}
                {options.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        );
      })}
      <td className="px-2 py-2 text-right">
        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-600" onClick={() => onDelete(room)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
}