import { Route, Routes } from "react-router-dom";
import Encabezado from "./componentes/Encabezado.jsx";
import Pie from "./componentes/Pie.jsx";
import Cancelar from "./paginas/Cancelar.jsx";
import Inicio from "./paginas/Inicio.jsx";
import NoEncontrada from "./paginas/NoEncontrada.jsx";
import Reservar from "./paginas/Reservar.jsx";

export default function App() {
  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Encabezado />
      <main id="contenido">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/reservar" element={<Reservar />} />
          <Route path="/turno/:codigo" element={<Cancelar />} />
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </main>
      <Pie />
    </>
  );
}
