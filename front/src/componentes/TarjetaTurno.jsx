import { CalendarCheck, CalendarDays, CalendarX } from "lucide-react";

const TIPOS = {
  reservado: { titulo: "Turno reservado", Icono: CalendarCheck },
  cancelado: { titulo: "Turno cancelado", Icono: CalendarX },
  lista: { titulo: "Tu turno", Icono: CalendarDays },
};

// Los datos del turno adentro de una burbuja del bot (los manda el servidor, no la IA). La usan el chat y el panel.
export default function TarjetaTurno({ tarjeta }) {
  const tipo = TIPOS[tarjeta?.tipo];
  if (!tipo) return null;
  return tarjeta.turnos.map((t, i) => (
    <div key={i} className={`tarjeta-turno tarjeta-turno-${tarjeta.tipo}`}>
      <p className="tarjeta-turno-titulo micro">
        <tipo.Icono size={16} strokeWidth={1.5} aria-hidden="true" /> {tipo.titulo}
      </p>
      <dl>
        {[["Día", t.dia], ["Hora", t.hora], ["Barbero", t.barbero], ["Servicio", t.servicio], ["Precio", t.precio]].map(([dato, valor]) => (
          <div key={dato}>
            <dt>{dato}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  ));
}
