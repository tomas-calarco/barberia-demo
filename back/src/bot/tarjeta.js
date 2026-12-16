// La tarjeta con los datos del turno que aparece en el chat. La arma el servidor con lo que dice la base:
// aunque la IA se equivoque al escribir, los datos de la tarjeta son los reales.
// (Un canal que no pueda mostrar tarjetas, como WhatsApp, las puede mandar como texto.)
import { aLocal, diaDeLaSemana } from "../turnos/tiempo.js";

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// tipo: "reservado" | "cancelado" | "lista". Los turnos vienen con su barbero y su servicio.
export const armarTarjeta = (tipo, turnos) => ({
  tipo,
  turnos: turnos.map((t) => {
    const { fecha, hora } = aLocal(t.inicio);
    return {
      dia: `${DIAS[diaDeLaSemana(fecha)]} ${Number(fecha.slice(8))}/${Number(fecha.slice(5, 7))}`,
      hora,
      barbero: t.barbero.nombre,
      servicio: t.servicio.nombre,
      precio: `$${t.precio.toLocaleString("es-AR")}`,
    };
  }),
});
