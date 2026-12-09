// Quién está conectado al panel. La sesión vive en una cookie httpOnly que maneja el servidor:
// acá solo preguntamos /api/panel/yo para saber si hay alguien y quién es.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api.js";

const Contexto = createContext(null);

export function SesionProvider({ children }) {
  const [estado, setEstado] = useState({ cargando: true, barbero: null });

  const recargar = useCallback(async () => {
    try {
      setEstado({ cargando: false, barbero: await api("/panel/yo") });
    } catch {
      setEstado({ cargando: false, barbero: null });
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const ingresar = async (usuario, password) => {
    const barbero = await api("/panel/login", { metodo: "POST", cuerpo: { usuario, password } });
    setEstado({ cargando: false, barbero });
  };

  const salir = async () => {
    await api("/panel/salir", { metodo: "POST", cuerpo: {} }).catch(() => {});
    setEstado({ cargando: false, barbero: null });
  };

  return <Contexto.Provider value={{ ...estado, recargar, ingresar, salir }}>{children}</Contexto.Provider>;
}

export const usarSesion = () => useContext(Contexto);
