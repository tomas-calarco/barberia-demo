import { ArrowLeft, Check, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import FotoBarbero from "../componentes/FotoBarbero.jsx";
import { DIAS_CORTOS, DIAS_SEMANA, NEGOCIO, fechaADate, fechaCorta, fechaLarga, pesos } from "../datos/negocio.js";
import { usarDatos } from "../datos/usar-datos.js";
import "./reservar.css";

const TOTAL_PASOS = 4;
const TITULOS = {
  1: "¿Con quién te cortás?",
  2: "¿Qué día?",
  3: "¿A qué hora?",
  4: "Último paso",
};

export default function Reservar() {
  const { datos, error } = usarDatos();
  const [params] = useSearchParams();
  const [eleccion, setEleccion] = useState({ barbero: null, fecha: null, hora: null });
  const [paso, setPaso] = useState(1);
  const [turno, setTurno] = useState(null); // la reserva confirmada
  const [aviso, setAviso] = useState(""); // por ejemplo, si el horario se ocupó
  const titulo = useRef(null);

  // Desde "Reservar con Martín" en el inicio: el barbero ya viene elegido
  useEffect(() => {
    if (!datos) return;
    const id = Number(params.get("barbero"));
    if (datos.barberos.some((b) => b.id === id)) {
      setEleccion((e) => ({ ...e, barbero: id }));
      setPaso(2);
    }
  }, [datos, params]);

  // Al cambiar de paso, el foco va al título (así el lector de pantalla anuncia el paso nuevo)
  const primerRender = useRef(true);
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    titulo.current?.focus();
    window.scrollTo({ top: 0 });
  }, [paso, turno]);

  if (error) return <Contenedor><p className="mensaje mensaje-error" role="alert">{error.message}</p></Contenedor>;
  if (!datos) return <Contenedor><p className="suave" role="status">Cargando…</p></Contenedor>;
  if (turno) return <Confirmacion turno={turno} titulo={titulo} />;

  const barbero = datos.barberos.find((b) => b.id === eleccion.barbero);
  const nombreBarbero = eleccion.barbero === "cualquiera" ? "Cualquiera" : barbero?.nombre;

  const elegir = (cambio, siguiente) => {
    setAviso("");
    setEleccion((e) => ({ ...e, ...cambio }));
    setPaso(siguiente);
  };

  return (
    <Contenedor>
      <div className="reserva-cabeza">
        {paso > 1 && (
          <button type="button" className="boton-discreto volver" onClick={() => setPaso(paso - 1)}>
            <ArrowLeft size={20} strokeWidth={1.5} aria-hidden="true" /> Volver
          </button>
        )}
        <p className="micro suave">
          Paso {paso} de {TOTAL_PASOS}
        </p>
        <h1 className="h2" ref={titulo} tabIndex={-1}>
          {TITULOS[paso]}
        </h1>
      </div>

      {paso > 1 && (
        <ul className="resumen chico" aria-label="Lo que elegiste">
          <li>
            <span className="suave">Barbero</span> {nombreBarbero}
            <button type="button" className="boton-discreto chico" onClick={() => setPaso(1)}>Cambiar</button>
          </li>
          {paso > 2 && (
            <li>
              <span className="suave">Día</span> {fechaLarga(eleccion.fecha)}
              <button type="button" className="boton-discreto chico" onClick={() => setPaso(2)}>Cambiar</button>
            </li>
          )}
          {paso > 3 && (
            <li>
              <span className="suave">Hora</span> <span className="numeros">{eleccion.hora}</span>
              <button type="button" className="boton-discreto chico" onClick={() => setPaso(3)}>Cambiar</button>
            </li>
          )}
        </ul>
      )}

      {aviso && <p className="mensaje mensaje-error aviso-reserva" role="alert">{aviso}</p>}

      {paso === 1 && (
        <PasoBarbero barberos={datos.barberos} elegido={eleccion.barbero} onElegir={(b) => elegir({ barbero: b, hora: null }, 2)} />
      )}
      {paso === 2 && (
        <PasoDia dias={datos.dias} horarios={datos.horarios} barbero={eleccion.barbero} elegido={eleccion.fecha} onElegir={(f) => elegir({ fecha: f, hora: null }, 3)} />
      )}
      {paso === 3 && (
        <PasoHora barbero={eleccion.barbero} fecha={eleccion.fecha} elegido={eleccion.hora} onElegir={(h) => elegir({ hora: h }, 4)} onOtroDia={() => setPaso(2)} />
      )}
      {paso === 4 && (
        <PasoDatos
          servicios={datos.servicios}
          eleccion={eleccion}
          onListo={setTurno}
          onOcupado={(mensaje) => {
            setAviso(mensaje);
            setEleccion((e) => ({ ...e, hora: null }));
            setPaso(3);
          }}
        />
      )}
    </Contenedor>
  );
}

function Contenedor({ children }) {
  return <section className="contenedor-angosto reserva">{children}</section>;
}

// ---------- Paso 1: barbero ----------
function PasoBarbero({ barberos, elegido, onElegir }) {
  const opciones = [{ id: "cualquiera", nombre: "Cualquiera", detalle: "El primero libre en tu horario" }, ...barberos];
  return (
    <ul className="grilla-barberos">
      {opciones.map((b) => (
        <li key={b.id}>
          <button type="button" className="tarjeta-barbero" aria-pressed={elegido === b.id} onClick={() => onElegir(b.id)}>
            <FotoBarbero barbero={b} cualquiera={b.id === "cualquiera"} />
            <span className="h3">{b.nombre}</span>
            {b.detalle && <span className="chico suave">{b.detalle}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---------- Paso 2: día ----------
// Los días cerrados o sin ningún horario libre (para ese barbero) no se pueden elegir
const ETIQUETAS_DIA = { cerrado: "Cerrado", completo: "Completo" };

function PasoDia({ dias, horarios, barbero, elegido, onElegir }) {
  const abiertos = new Set(horarios.map((h) => h.dia));
  const [estados, setEstados] = useState(null); // { "2026-12-16": "libre" | "completo" | "cerrado" }

  useEffect(() => {
    let vigente = true;
    api(`/publico/dias?barbero=${barbero}`)
      .then((lista) => vigente && setEstados(Object.fromEntries(lista.map((d) => [d.fecha, d.estado]))))
      .catch(() => vigente && setEstados({})); // si falla, se muestran solo los cerrados y el paso 3 avisa si no hay horarios
    return () => {
      vigente = false;
    };
  }, [barbero]);

  return (
    <>
    <ul className="tira-dias" aria-busy={!estados}>
      {dias.map((fecha) => {
        const d = fechaADate(fecha);
        const estado = estados?.[fecha] ?? (abiertos.has(d.getDay()) ? "libre" : "cerrado");
        const disponible = estado === "libre";
        return (
          <li key={fecha}>
            <button
              type="button"
              className="dia"
              disabled={!disponible}
              aria-pressed={elegido === fecha}
              aria-label={`${fechaLarga(fecha)}${disponible ? "" : `, ${ETIQUETAS_DIA[estado].toLowerCase()}`}`}
              onClick={() => onElegir(fecha)}
            >
              <span className="micro">{DIAS_CORTOS[d.getDay()]}</span>
              <span className="dia-numero numeros">{d.getDate()}</span>
              {!disponible && <span className="micro dia-cerrado">{ETIQUETAS_DIA[estado]}</span>}
            </button>
          </li>
        );
      })}
    </ul>
    <p className="chico suave leyenda-dias">Los días en gris están cerrados o ya no tienen horarios libres.</p>
    </>
  );
}

// ---------- Paso 3: horario ----------
function PasoHora({ barbero, fecha, elegido, onElegir, onOtroDia }) {
  const [estado, setEstado] = useState({ cargando: true, horarios: [], error: null });

  useEffect(() => {
    let vigente = true;
    setEstado({ cargando: true, horarios: [], error: null });
    api(`/publico/disponibilidad?barbero=${barbero}&fecha=${fecha}`)
      .then((r) => vigente && setEstado({ cargando: false, horarios: r.horarios, error: null }))
      .catch((error) => vigente && setEstado({ cargando: false, horarios: [], error }));
    return () => {
      vigente = false;
    };
  }, [barbero, fecha]);

  if (estado.cargando) return <p className="suave" role="status">Buscando horarios libres…</p>;
  if (estado.error) return <p className="mensaje mensaje-error" role="alert">{estado.error.message}</p>;
  if (!estado.horarios.length) {
    return (
      <div className="vacio">
        <p>No quedan horarios libres el {fechaLarga(fecha)}.</p>
        <button type="button" className="boton boton-secundario" onClick={onOtroDia}>Elegir otro día</button>
      </div>
    );
  }

  // Agrupados en mañana y tarde para que la lista se lea más rápido
  const grupos = [
    ["Mañana", estado.horarios.filter((h) => h < "13:00")],
    ["Tarde", estado.horarios.filter((h) => h >= "13:00")],
  ].filter(([, lista]) => lista.length);

  return grupos.map(([nombre, lista]) => (
    <fieldset key={nombre} className="grupo-horas">
      <legend className="micro suave">{nombre}</legend>
      <ul className="grilla-horas">
        {lista.map((h) => (
          <li key={h}>
            <button type="button" className="hora numeros" aria-pressed={elegido === h} onClick={() => onElegir(h)}>
              {h}
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  ));
}

// ---------- Paso 4: servicio y datos ----------
function PasoDatos({ servicios, eleccion, onListo, onOcupado }) {
  const [servicioId, setServicioId] = useState(servicios[0]?.id);
  const [form, setForm] = useState({ nombre: "", celular: "", mail: "" });
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState("");

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErrores({});
    setErrorGeneral("");
    setEnviando(true);
    try {
      const turno = await api("/publico/turnos", {
        metodo: "POST",
        cuerpo: { ...eleccion, servicioId, ...form },
      });
      onListo(turno);
    } catch (error) {
      setEnviando(false);
      if (error.estado === 409) return onOcupado(error.message);
      if (error.campos.length) {
        setErrores(Object.fromEntries(error.campos.map((c) => [c.campo, c.mensaje])));
        return;
      }
      setErrorGeneral(error.message);
    }
  }

  const campo = (nombre, etiqueta, props) => (
    <div className="campo">
      <label htmlFor={`campo-${nombre}`}>{etiqueta}</label>
      <input
        id={`campo-${nombre}`}
        value={form[nombre]}
        onChange={cambiar(nombre)}
        aria-invalid={Boolean(errores[nombre])}
        aria-describedby={errores[nombre] ? `error-${nombre}` : undefined}
        required
        {...props}
      />
      {errores[nombre] && <p id={`error-${nombre}`} className="error-campo">{errores[nombre]}</p>}
    </div>
  );

  return (
    <form className="formulario-reserva" onSubmit={enviar} noValidate>
      <fieldset className="servicios">
        <legend className="micro suave">Servicio</legend>
        {servicios.map((s) => (
          <label key={s.id} className="opcion-servicio">
            <input type="radio" name="servicio" value={s.id} checked={servicioId === s.id} onChange={() => setServicioId(s.id)} />
            <span className="opcion-nombre">{s.nombre}</span>
            <span className="numeros opcion-precio">{pesos(s.precio)}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="datos-cliente">
        <legend className="micro suave">Tus datos</legend>
        {campo("nombre", "Nombre", { autoComplete: "given-name", maxLength: 60 })}
        {campo("celular", "Celular", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "11 2345-6789" })}
        {campo("mail", "Mail", { type: "email", autoComplete: "email", maxLength: 120 })}
        <p className="chico suave">Te mandamos la confirmación y el link para cancelar.</p>
      </fieldset>

      {errorGeneral && <p className="mensaje mensaje-error" role="alert">{errorGeneral}</p>}

      <button type="submit" className="boton boton-principal confirmar" disabled={enviando}>
        {enviando ? "Reservando…" : "Confirmar turno"}
      </button>
    </form>
  );
}

// ---------- Listo ----------
function Confirmacion({ turno, titulo }) {
  const d = fechaADate(turno.fecha);
  const textoWhatsapp =
    `¡Hola! Soy ${turno.nombre}. Acabo de reservar un turno de ${turno.servicio} con ${turno.barbero} ` +
    `para el ${DIAS_SEMANA[d.getDay()]} ${fechaCorta(turno.fecha)} a las ${turno.hora}. ¡Nos vemos!`;
  const linkCancelar = `${window.location.origin}/turno/${turno.codigo}`;

  return (
    <Contenedor>
      <div className="confirmado">
        <span className="confirmado-icono" aria-hidden="true">
          <Check size={28} strokeWidth={2} />
        </span>
        <h1 className="h1" ref={titulo} tabIndex={-1}>
          Turno reservado
        </h1>
        <dl className="ficha">
          <div><dt>Día</dt><dd>{fechaLarga(turno.fecha)}</dd></div>
          <div><dt>Hora</dt><dd className="numeros">{turno.hora}</dd></div>
          <div><dt>Barbero</dt><dd>{turno.barbero}</dd></div>
          <div><dt>Servicio</dt><dd>{turno.servicio} · <span className="numeros">{pesos(turno.precio)}</span></dd></div>
        </dl>

        <div className="acciones">
          <a
            className="boton boton-principal"
            href={`https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(textoWhatsapp)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={20} strokeWidth={1.5} aria-hidden="true" /> Avisar por WhatsApp
          </a>
          <Link to="/" className="boton boton-secundario">Volver al inicio</Link>
        </div>
        <p className="chico suave">Avisar por WhatsApp es opcional: el turno ya quedó reservado.</p>
        {turno.mail === "enviado" && (
          <p className="chico suave">Te mandamos la confirmación por mail. Si no la ves, revisá la carpeta de spam.</p>
        )}

        <p className="chico suave link-cancelar">
          ¿No podés ir? Cancelá hasta 1 hora antes desde{" "}
          <Link to={`/turno/${turno.codigo}`}>este link</Link>. Guardalo: <span className="link-texto">{linkCancelar}</span>
        </p>
      </div>
    </Contenedor>
  );
}
