import { KeyRound, Plus, RefreshCw, UserMinus, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { DIAS_SEMANA } from "../datos/negocio.js";
import { recargarDatos } from "../datos/usar-datos.js";
import { AvisoDemo } from "./PanelLayout.jsx";
import { usarSesion } from "./sesion.jsx";

// Ajustes de la barbería (solo el admin): barberos, servicios y precios, días y horarios.
// Todo se valida y se guarda en el servidor; en la cuenta de la demo el servidor responde que no se guarda.
export default function Ajustes() {
  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Ajustes</p>
          <h1 className="h1">La barbería</h1>
        </div>
      </div>
      <AvisoDemo />
      <div className="ajustes">
        <Barberos />
        <Servicios />
        <Horarios />
      </div>
    </>
  );
}

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const mensajeDe = (err) => (err.campos?.length && err.estado === 400 ? err.campos[0].mensaje : err.message);
// La cuenta de la demo no guarda: ese aviso va en amarillo, no como un error
const avisoDeError = (err) => ({ tipo: err.estado === 403 && err.message.startsWith("Disponible") ? "demo" : "error", texto: mensajeDe(err) });

function Aviso({ aviso }) {
  if (!aviso) return null;
  return (
    <p className={`mensaje mensaje-${aviso.tipo}`} role={aviso.tipo === "ok" ? "status" : "alert"}>
      {aviso.texto}
    </p>
  );
}

// Contraseña inicial al azar, para dársela al barbero (él la cambia la primera vez que entra)
function contrasenaAlAzar() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(14)), (n) => letras[n % letras.length]).join("");
}

// ---------- Barberos ----------

function Barberos() {
  const { barbero: yo } = usarSesion();
  const [lista, setLista] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [claveDe, setClaveDe] = useState(null); // id del barbero al que le ponemos contraseña nueva

  const cargar = useCallback(() => api("/admin/barberos").then(setLista).catch((e) => setAviso({ tipo: "error", texto: e.message })), []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cambiar(b, datos, textoOk) {
    setAviso(null);
    try {
      await api(`/admin/barberos/${b.id}`, { metodo: "PATCH", cuerpo: datos });
      setAviso({ tipo: "ok", texto: textoOk });
      setClaveDe(null);
      recargarDatos();
      await cargar();
    } catch (e) {
      setAviso(avisoDeError(e));
    }
  }

  return (
    <section className="tarjeta-panel" aria-labelledby="titulo-barberos">
      <h2 id="titulo-barberos" className="h3">Barberos</h2>
      <p className="chico suave">Cada uno entra al panel con su usuario y ve solo sus turnos. Los que das de baja dejan de aparecer en la reserva y no pueden entrar.</p>
      <Aviso aviso={aviso} />
      {lista === null && <p className="suave" role="status">Cargando…</p>}
      <ul className="lista-ajustes">
        {lista?.map((b) => (
          <li key={b.id} className={`fila-ajuste${b.activo ? "" : " fila-cancelada"}`}>
            <div className="fila-cuerpo">
              <p>
                <strong>{b.nombre}</strong> <span className="chico suave">@{b.usuario}</span>
              </p>
              <p className="etiquetas">
                {b.esAdmin && <span className="estado estado-reservado">Admin</span>}
                {!b.activo && <span className="estado estado-cancelado">De baja</span>}
                {b.activo && b.debeCambiarContrasena && <span className="estado estado-bloqueado">Falta que elija su contraseña</span>}
                {b.id === yo.id && <span className="micro suave">Sos vos</span>}
              </p>
              {claveDe === b.id && (
                <NuevaContrasena nombre={b.nombre} onCancelar={() => setClaveDe(null)} onGuardar={(password) => cambiar(b, { password }, `Listo: pasale la contraseña nueva a ${b.nombre}. La va a cambiar cuando entre.`)} />
              )}
            </div>
            {b.id !== yo.id && claveDe !== b.id && (
              <div className="fila-acciones">
                {b.activo && (
                  <button type="button" className="boton boton-secundario chico" onClick={() => setClaveDe(b.id)}>
                    <KeyRound size={16} strokeWidth={1.5} aria-hidden="true" /> Nueva contraseña
                  </button>
                )}
                {b.activo ? (
                  <button type="button" className="boton boton-secundario chico" onClick={() => cambiar(b, { activo: false }, `${b.nombre} quedó dado de baja.`)}>
                    <UserMinus size={16} strokeWidth={1.5} aria-hidden="true" /> Dar de baja
                  </button>
                ) : (
                  <button type="button" className="boton boton-secundario chico" onClick={() => cambiar(b, { activo: true }, `${b.nombre} volvió a estar activo.`)}>
                    <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" /> Reactivar
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <NuevoBarbero onListo={cargar} />
    </section>
  );
}

function NuevaContrasena({ nombre, onCancelar, onGuardar }) {
  const [clave, setClave] = useState(contrasenaAlAzar);
  return (
    <form className="form-en-linea" onSubmit={(e) => (e.preventDefault(), onGuardar(clave))}>
      <div className="campo">
        <label htmlFor="nueva-clave">Contraseña nueva para {nombre}</label>
        <input id="nueva-clave" value={clave} onChange={(e) => setClave(e.target.value)} minLength={12} autoComplete="off" spellCheck={false} required />
      </div>
      <div className="fila-botones">
        <button type="submit" className="boton boton-secundario chico">Guardar</button>
        <button type="button" className="boton-discreto chico" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

function NuevoBarbero({ onListo }) {
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState({ nombre: "", usuario: "", password: "" });
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState(null);
  const cambiar = (c) => (e) => setForm((f) => ({ ...f, [c]: e.target.value }));

  if (!abierto) {
    return (
      <button type="button" className="boton boton-secundario boton-agregar" onClick={() => (setAbierto(true), setForm((f) => ({ ...f, password: contrasenaAlAzar() })))}>
        <UserPlus size={18} strokeWidth={1.5} aria-hidden="true" /> Agregar barbero
      </button>
    );
  }

  async function enviar(e) {
    e.preventDefault();
    setErrores({});
    setAviso(null);
    try {
      await api("/admin/barberos", { metodo: "POST", cuerpo: form });
      setAviso({ tipo: "ok", texto: `Listo. Pasale a ${form.nombre} su usuario (${form.usuario}) y la contraseña: la cambia la primera vez que entra.` });
      setForm({ nombre: "", usuario: "", password: contrasenaAlAzar() });
      recargarDatos();
      onListo();
    } catch (err) {
      if (err.campos?.length) setErrores(Object.fromEntries(err.campos.map((c) => [c.campo, c.mensaje])));
      setAviso({ ...avisoDeError(err), texto: err.message });
    }
  }

  const ayuda = (c) => (errores[c] ? <p id={`nb-error-${c}`} className="error-campo">{errores[c]}</p> : null);
  const accesible = (c) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `nb-error-${c}` : undefined });

  return (
    <form className="subform" onSubmit={enviar} noValidate>
      <h3 className="h4">Nuevo barbero</h3>
      <div className="tres-columnas">
        <div className="campo">
          <label htmlFor="nb-nombre">Nombre</label>
          <input id="nb-nombre" value={form.nombre} onChange={cambiar("nombre")} maxLength={40} {...accesible("nombre")} required />
          {ayuda("nombre")}
        </div>
        <div className="campo">
          <label htmlFor="nb-usuario">Usuario</label>
          <input id="nb-usuario" value={form.usuario} onChange={cambiar("usuario")} autoCapitalize="none" spellCheck={false} maxLength={30} {...accesible("usuario")} required />
          {ayuda("usuario")}
        </div>
        <div className="campo">
          <label htmlFor="nb-password">Contraseña inicial</label>
          <input id="nb-password" value={form.password} onChange={cambiar("password")} autoComplete="off" spellCheck={false} {...accesible("password")} required />
          {ayuda("password")}
        </div>
      </div>
      <Aviso aviso={aviso} />
      <div className="fila-botones">
        <button type="submit" className="boton boton-principal">Crear cuenta</button>
        <button type="button" className="boton-discreto chico" onClick={() => setAbierto(false)}>Cerrar</button>
      </div>
    </form>
  );
}

// ---------- Servicios ----------

function Servicios() {
  const [lista, setLista] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [nuevo, setNuevo] = useState({ nombre: "", precio: "" });

  const cargar = useCallback(() => api("/admin/servicios").then(setLista).catch((e) => setAviso({ tipo: "error", texto: e.message })), []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  async function guardar(ruta, metodo, cuerpo, textoOk) {
    setAviso(null);
    try {
      await api(ruta, { metodo, cuerpo });
      setAviso({ tipo: "ok", texto: textoOk });
      recargarDatos();
      await cargar();
      return true;
    } catch (e) {
      setAviso(avisoDeError(e));
      return false;
    }
  }

  async function agregar(e) {
    e.preventDefault();
    if (await guardar("/admin/servicios", "POST", { nombre: nuevo.nombre, precio: nuevo.precio }, `Agregamos ${nuevo.nombre}.`)) setNuevo({ nombre: "", precio: "" });
  }

  return (
    <section className="tarjeta-panel" aria-labelledby="titulo-servicios">
      <h2 id="titulo-servicios" className="h3">Servicios y precios</h2>
      <p className="chico suave">Un precio nuevo vale para los turnos que se reserven desde ahora: los que ya estaban reservados mantienen el suyo.</p>
      <Aviso aviso={aviso} />
      {lista === null && <p className="suave" role="status">Cargando…</p>}
      <ul className="lista-ajustes">
        {lista?.map((s) => (
          <FilaServicio key={s.id} servicio={s} onGuardar={guardar} />
        ))}
      </ul>
      <form className="subform" onSubmit={agregar}>
        <h3 className="h4">Nuevo servicio</h3>
        <div className="fila-servicio">
          <div className="campo">
            <label htmlFor="ns-nombre">Nombre</label>
            <input id="ns-nombre" value={nuevo.nombre} onChange={(e) => setNuevo((n) => ({ ...n, nombre: e.target.value }))} maxLength={40} required />
          </div>
          <div className="campo campo-precio">
            <label htmlFor="ns-precio">Precio</label>
            <input id="ns-precio" type="number" inputMode="numeric" min={0} step={100} value={nuevo.precio} onChange={(e) => setNuevo((n) => ({ ...n, precio: e.target.value }))} required />
          </div>
          <button type="submit" className="boton boton-secundario">
            <Plus size={18} strokeWidth={1.5} aria-hidden="true" /> Agregar
          </button>
        </div>
      </form>
    </section>
  );
}

function FilaServicio({ servicio, onGuardar }) {
  const [form, setForm] = useState({ nombre: servicio.nombre, precio: String(servicio.precio) });
  const cambio = form.nombre !== servicio.nombre || Number(form.precio) !== servicio.precio;
  const id = `sv-${servicio.id}`;

  return (
    <li className={`fila-ajuste${servicio.activo ? "" : " fila-cancelada"}`}>
      <form
        className="fila-servicio"
        onSubmit={(e) => (e.preventDefault(), onGuardar(`/admin/servicios/${servicio.id}`, "PATCH", { nombre: form.nombre, precio: form.precio }, `Guardamos ${form.nombre}.`))}
      >
        <div className="campo">
          <label htmlFor={`${id}-nombre`} className="solo-lector">Nombre</label>
          <input id={`${id}-nombre`} value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} maxLength={40} required />
        </div>
        <div className="campo campo-precio">
          <label htmlFor={`${id}-precio`} className="solo-lector">Precio de {servicio.nombre}</label>
          <span className="prefijo-precio" aria-hidden="true">$</span>
          <input id={`${id}-precio`} type="number" inputMode="numeric" min={0} step={100} value={form.precio} onChange={(e) => setForm((f) => ({ ...f, precio: e.target.value }))} required />
        </div>
        <div className="fila-botones">
          {cambio && <button type="submit" className="boton boton-secundario chico">Guardar</button>}
          <button
            type="button"
            className="boton-discreto chico"
            onClick={() => onGuardar(`/admin/servicios/${servicio.id}`, "PATCH", { activo: !servicio.activo }, servicio.activo ? `${servicio.nombre} ya no se ofrece.` : `${servicio.nombre} se ofrece de nuevo.`)}
          >
            {servicio.activo ? "Dejar de ofrecer" : "Volver a ofrecer"}
          </button>
        </div>
      </form>
    </li>
  );
}

// ---------- Horarios ----------

const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
const HORAS = Array.from({ length: 36 }, (_, i) => {
  const m = 360 + i * 30; // de 06:00 a 23:30
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`;
});

function Horarios() {
  const [dias, setDias] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api("/admin/horarios").then(setDias).catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, []);

  const cambiar = (dia, datos) => setDias((ds) => ds.map((d) => (d.dia === dia ? { ...d, ...datos } : d)));

  async function guardar(e) {
    e.preventDefault();
    setAviso(null);
    setGuardando(true);
    try {
      setDias(await api("/admin/horarios", { metodo: "PUT", cuerpo: dias }));
      setAviso({ tipo: "ok", texto: "Guardamos los horarios. Los turnos que ya estaban reservados no cambian." });
      recargarDatos();
    } catch (err) {
      setAviso(avisoDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="tarjeta-panel" aria-labelledby="titulo-horarios">
      <h2 id="titulo-horarios" className="h3">Días y horarios</h2>
      <p className="chico suave">Iguales para todos los barberos. El último turno empieza media hora antes del cierre.</p>
      {dias === null && (aviso ? <Aviso aviso={aviso} /> : <p className="suave" role="status">Cargando…</p>)}
      {dias && (
        <form onSubmit={guardar} className="form-horarios">
          <ul className="lista-horarios">
            {ORDEN_DIAS.map((n) => {
              const d = dias.find((x) => x.dia === n);
              const nombre = mayuscula(DIAS_SEMANA[n]);
              return (
                <li key={n} className="fila-horario">
                  <label className="dia-abierto">
                    <input type="checkbox" checked={d.abierto} onChange={(e) => cambiar(n, { abierto: e.target.checked })} />
                    <span>{nombre}</span>
                  </label>
                  {d.abierto ? (
                    <span className="horas-dia">
                      <label className="solo-lector" htmlFor={`ho-abre-${n}`}>{nombre}: abre</label>
                      <select id={`ho-abre-${n}`} value={d.abre} onChange={(e) => cambiar(n, { abre: e.target.value })}>
                        {HORAS.map((h) => <option key={h}>{h}</option>)}
                      </select>
                      <span className="suave" aria-hidden="true">a</span>
                      <label className="solo-lector" htmlFor={`ho-cierra-${n}`}>{nombre}: cierra</label>
                      <select id={`ho-cierra-${n}`} value={d.cierra} onChange={(e) => cambiar(n, { cierra: e.target.value })}>
                        {HORAS.map((h) => <option key={h}>{h}</option>)}
                      </select>
                    </span>
                  ) : (
                    <span className="chico suave">Cerrado</span>
                  )}
                </li>
              );
            })}
          </ul>
          <Aviso aviso={aviso} />
          <button type="submit" className="boton boton-principal" disabled={guardando}>{guardando ? "Guardando…" : "Guardar horarios"}</button>
        </form>
      )}
    </section>
  );
}
