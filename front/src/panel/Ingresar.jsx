import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Link, Navigate } from "react-router-dom";
import { usarSesion } from "./sesion.jsx";
import "./panel.css";

export default function Ingresar() {
  const { barbero, cargando, ingresar } = usarSesion();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [demo, setDemo] = useState(null);

  useEffect(() => {
    api("/publico/demo").then(setDemo).catch(() => {});
  }, []);

  if (cargando) return null;
  if (barbero) return <Navigate to="/panel" replace />;

  async function entrar(u, p) {
    setError("");
    setEnviando(true);
    try {
      await ingresar(u, p);
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }

  function enviar(e) {
    e.preventDefault();
    entrar(usuario.trim(), password);
  }

  return (
    <main className="ingresar">
      <Link to="/" className="marca-panel">
        BARBERÍA <span>OESTE</span>
      </Link>
      <form className="tarjeta-ingresar" onSubmit={enviar}>
        <span className="icono-ingresar" aria-hidden="true">
          <Lock size={20} strokeWidth={1.5} />
        </span>
        <h1 className="h2">Panel de barberos</h1>
        <div className="campo">
          <label htmlFor="usuario">Usuario</label>
          <input id="usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" required />
        </div>
        <div className="campo">
          <label htmlFor="password">Contraseña</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
        <button type="submit" className="boton boton-principal" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      {demo?.activa && (
        <section className="tarjeta-demo" aria-labelledby="titulo-demo">
          <h2 id="titulo-demo" className="h4">Probá la demo</h2>
          <p className="chico suave">Entrá con una de estas cuentas. Todo lo que hagas se borra cada noche.</p>
          <ul className="cuentas-demo">
            {demo.cuentas.map((c) => (
              <li key={c.usuario}>
                <div>
                  <p><strong>{c.rol}</strong></p>
                  <p className="chico suave">{c.detalle}</p>
                  <p className="chico datos-demo">
                    Usuario <code>{c.usuario}</code> · Contraseña <code>{c.password}</code>
                  </p>
                </div>
                <button type="button" className="boton boton-secundario chico" disabled={enviando} onClick={() => entrar(c.usuario, c.password)}>
                  Entrar como {c.rol.toLowerCase()}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to="/" className="chico suave volver-sitio">Volver a la página de la barbería</Link>
    </main>
  );
}
