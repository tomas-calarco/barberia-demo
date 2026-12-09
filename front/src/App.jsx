import { Outlet, Route, Routes } from "react-router-dom";
import Encabezado from "./componentes/Encabezado.jsx";
import Pie from "./componentes/Pie.jsx";
import Cancelar from "./paginas/Cancelar.jsx";
import Inicio from "./paginas/Inicio.jsx";
import NoEncontrada from "./paginas/NoEncontrada.jsx";
import Reservar from "./paginas/Reservar.jsx";
import Agenda from "./panel/Agenda.jsx";
import Bloqueos from "./panel/Bloqueos.jsx";
import Ingresar from "./panel/Ingresar.jsx";
import Numeros from "./panel/Numeros.jsx";
import PanelLayout from "./panel/PanelLayout.jsx";
import { SesionProvider } from "./panel/sesion.jsx";

// Páginas públicas: con encabezado y pie de la barbería
function Publico() {
  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Encabezado />
      <main id="contenido">
        <Outlet />
      </main>
      <Pie />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Publico />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/reservar" element={<Reservar />} />
        <Route path="/turno/:codigo" element={<Cancelar />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
      <Route path="/panel" element={<SesionProvider><Outlet /></SesionProvider>}>
        <Route path="ingresar" element={<Ingresar />} />
        <Route element={<PanelLayout />}>
          <Route index element={<Agenda />} />
          <Route path="bloqueos" element={<Bloqueos />} />
          <Route path="numeros" element={<Numeros />} />
        </Route>
      </Route>
    </Routes>
  );
}
