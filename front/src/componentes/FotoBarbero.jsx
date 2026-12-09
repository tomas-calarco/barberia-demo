import { Users } from "lucide-react";

// Foto del barbero en blanco y negro (pasa a color al elegirlo). Sin foto: sus iniciales.
// "Cualquiera" usa un ícono en lugar de foto.
export default function FotoBarbero({ barbero, cualquiera = false }) {
  if (cualquiera) {
    return (
      <span className="foto-barbero foto-icono" aria-hidden="true">
        <Users size={32} strokeWidth={1.5} />
      </span>
    );
  }
  if (barbero.foto) return <img className="foto-barbero" src={barbero.foto} alt="" />;
  const iniciales = barbero.nombre
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <span className="foto-barbero foto-iniciales" aria-hidden="true">
      {iniciales}
    </span>
  );
}
