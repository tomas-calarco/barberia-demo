import { lazy, Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import Encabezado from "./componentes/Encabezado.jsx";
import Pie from "./componentes/Pie.jsx";
import Cancelar from "./paginas/Cancelar.jsx";
import Chat from "./paginas/Chat.jsx";
import Inicio from "./paginas/Inicio.jsx";
import NoEncontrada from "./paginas/NoEncontrada.jsx";
import Reservar from "./paginas/Reservar.jsx";
import Ajustes from "./panel/Ajustes.jsx";
import Agenda from "./panel/Agenda.jsx";
import Bloqueos from "./panel/Bloqueos.jsx";
import Ingresar from "./panel/Ingresar.jsx";
import Numeros from "./panel/Numeros.jsx";
import PanelLayout, { SoloAdmin } from "./panel/PanelLayout.jsx";
import TodosLosTurnos from "./panel/TodosLosTurnos.jsx";
import { SesionProvider } from "./panel/sesion.jsx";
import Charlas from "./panel/whatsapp/Charlas.jsx";
import InfoBot from "./panel/whatsapp/InfoBot.jsx";
import NumerosBot from "./panel/whatsapp/NumerosBot.jsx";
import WhatsappLayout from "./panel/whatsapp/WhatsappLayout.jsx";

// El dashboard usa la librería de gráficos (pesada): se descarga solo cuando el admin lo abre
const Dashboard = lazy(() => import("./panel/Dashboard.jsx"));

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
        <Route path="/chat" element={<Chat />} />
        <Route path="/turno/:codigo" element={<Cancelar />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
      <Route path="/panel" element={<SesionProvider><Outlet /></SesionProvider>}>
        <Route path="ingresar" element={<Ingresar />} />
        <Route element={<PanelLayout />}>
          <Route index element={<Agenda />} />
          <Route path="bloqueos" element={<Bloqueos />} />
          <Route path="numeros" element={<Numeros />} />
          <Route path="turnos" element={<SoloAdmin><TodosLosTurnos /></SoloAdmin>} />
          <Route path="dashboard" element={<SoloAdmin><Suspense fallback={<p className="suave" role="status">Cargando…</p>}><Dashboard /></Suspense></SoloAdmin>} />
          <Route path="whatsapp" element={<WhatsappLayout />}>
            <Route index element={<Charlas />} />
            <Route path="info" element={<SoloAdmin><InfoBot /></SoloAdmin>} />
            <Route path="numeros" element={<SoloAdmin><NumerosBot /></SoloAdmin>} />
          </Route>
          <Route path="ajustes" element={<SoloAdmin><Ajustes /></SoloAdmin>} />
        </Route>
      </Route>
    </Routes>
  );
}
