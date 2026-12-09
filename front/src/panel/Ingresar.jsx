import { Lock } from "lucide-react";
import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { usarSesion } from "./sesion.jsx";
import "./panel.css";

export default function Ingresar() {
  const { barbero, cargando, ingresar } = usarSesion();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (cargando) return null;
  if (barbero) return <Navigate to="/panel" replace />;

  async function enviar(e) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await ingresar(usuario.trim(), password);
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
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
      <Link to="/" className="chico suave volver-sitio">Volver a la página de la barbería</Link>
    </main>
  );
}
