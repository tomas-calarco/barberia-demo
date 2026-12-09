import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api.js";
import { DIAS_CORTOS, DIAS_SEMANA, pesos } from "../datos/negocio.js";
import { hoy, primeroDelMes, sumarDias } from "./fechas.js";

// Colores de los gráficos: los mismos tokens de DESIGN.md (Recharts dibuja SVG y necesita el valor)
const C = { barra: "#ff7a3d", grilla: "#2e2e33", ejes: "#a3a09a", superficie: "#17171a" };

function rangosRapidos() {
  const h = hoy();
  const inicioMes = primeroDelMes(h);
  const finMesPasado = sumarDias(inicioMes, -1);
  return [
    { id: "mes", texto: "Este mes", desde: inicioMes, hasta: h },
    { id: "pasado", texto: "Mes pasado", desde: primeroDelMes(finMesPasado), hasta: finMesPasado },
    { id: "30", texto: "Últimos 30 días", desde: sumarDias(h, -29), hasta: h },
    { id: "60", texto: "Últimos 60 días", desde: sumarDias(h, -59), hasta: h },
  ];
}

// Dashboard del dueño: cortes, facturación, por barbero, por servicio, días y horarios con más gente
export default function Dashboard() {
  const rapidos = rangosRapidos();
  const [rango, setRango] = useState({ desde: rapidos[1].desde, hasta: rapidos[1].hasta });
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    if (!rango.desde || !rango.hasta || rango.desde > rango.hasta) {
      setError("Elegí un rango válido: el primer día tiene que ser antes que el último.");
      return;
    }
    setError("");
    api(`/admin/dashboard?desde=${rango.desde}&hasta=${rango.hasta}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [rango]);

  const cambiar = (c) => (e) => setRango((r) => ({ ...r, [c]: e.target.value }));
  const t = datos?.totales;
  const porDia = datos?.porDia.filter((d) => d.cortes > 0).map((d) => ({ ...d, nombre: DIAS_CORTOS[d.dia], largo: DIAS_SEMANA[d.dia] }));

  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Números de la barbería</p>
          <h1 className="h1">Dashboard</h1>
        </div>
      </div>

      <div className="filtros-dashboard">
        <div className="rangos-rapidos" role="group" aria-label="Rangos rápidos">
          {rapidos.map((r) => (
            <button
              key={r.id}
              type="button"
              className="chip"
              aria-pressed={rango.desde === r.desde && rango.hasta === r.hasta}
              onClick={() => setRango({ desde: r.desde, hasta: r.hasta })}
            >
              {r.texto}
            </button>
          ))}
        </div>
        <div className="rango-fechas">
          <div className="campo">
            <label htmlFor="db-desde">Desde</label>
            <input id="db-desde" type="date" value={rango.desde} onChange={cambiar("desde")} />
          </div>
          <div className="campo">
            <label htmlFor="db-hasta">Hasta</label>
            <input id="db-hasta" type="date" value={rango.hasta} onChange={cambiar("hasta")} />
          </div>
        </div>
      </div>

      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      {!datos && !error && <p className="suave" role="status">Cargando…</p>}

      {datos && (
        <div className="dashboard" aria-live="polite">
          <div className="tiles">
            <Tile etiqueta="Cortes hechos" valor={t.cortes.toLocaleString("es-AR")} />
            <Tile etiqueta="Facturado" valor={pesos(t.facturado)} />
            <Tile etiqueta="Promedio por corte" valor={t.cortes ? pesos(Math.round(t.facturado / t.cortes)) : "—"} />
            <Tile etiqueta="No vinieron" valor={`${t.porcentajeNoVino}%`} detalle={`${t.noVino} de ${t.cortes + t.noVino} turnos`} />
          </div>
          {t.cortes === 0 && <p className="suave">No hay cortes marcados como atendidos en estas fechas.</p>}

          {t.cortes > 0 && (
            <div className="graficos">
              <Tarjeta titulo="Por barbero" subtitulo="Cortes hechos">
                <BarrasHorizontales datos={datos.porBarbero} />
                <TablaResumen filas={datos.porBarbero} columna="Barbero" total={t} />
              </Tarjeta>
              <Tarjeta titulo="Por servicio" subtitulo="Cortes hechos">
                <BarrasHorizontales datos={datos.porServicio} />
                <TablaResumen filas={datos.porServicio} columna="Servicio" total={t} />
              </Tarjeta>
              <section className="tarjeta-grafico tarjeta-ancha">
                <h2 className="h3">Servicios por barbero</h2>
                <p className="chico suave">Cuántos de cada servicio hizo cada uno</p>
                <TablaCruzada barberos={datos.porBarbero} servicios={datos.porServicio} />
              </section>
              <Tarjeta titulo="Días con más gente" subtitulo="Cortes hechos por día de la semana">
                <Columnas datos={porDia} clave="nombre" etiqueta={(d) => d.largo} />
                <TablaOculta titulo="Cortes por día" filas={porDia.map((d) => [d.largo, d.cortes])} />
              </Tarjeta>
              <Tarjeta titulo="Horarios con más gente" subtitulo="Cortes hechos según la hora del turno">
                <Columnas datos={datos.porHora} clave="hora" formato={(h) => `${Number(h.slice(0, 2))}h`} etiqueta={(d) => `De ${d.hora} a ${String(Number(d.hora.slice(0, 2)) + 1).padStart(2, "0")}:00`} />
                <TablaOculta titulo="Cortes por horario" filas={datos.porHora.map((d) => [d.hora, d.cortes])} />
              </Tarjeta>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Tile({ etiqueta, valor, detalle }) {
  return (
    <div className="tile">
      <p className="chico suave">{etiqueta}</p>
      <p className="tile-valor numeros">{valor}</p>
      {detalle && <p className="micro suave">{detalle}</p>}
    </div>
  );
}

function Tarjeta({ titulo, subtitulo, children }) {
  return (
    <section className="tarjeta-grafico">
      <h2 className="h3">{titulo}</h2>
      <p className="chico suave">{subtitulo}</p>
      {children}
    </section>
  );
}

function Globo({ active, payload, etiqueta }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="globo">
      <p className="chico">{etiqueta(d)}</p>
      <p className="numeros">
        <strong>{d.cortes}</strong> corte{d.cortes === 1 ? "" : "s"}
        {d.facturado != null && <span className="suave"> · {pesos(d.facturado)}</span>}
      </p>
    </div>
  );
}

const ejes = { stroke: C.ejes, fontSize: 12, tickLine: false, axisLine: false };

// Barbero / servicio: barras horizontales, con el número en la punta
function BarrasHorizontales({ datos }) {
  const alto = datos.length * 44 + 8;
  return (
    <div className="grafico" style={{ height: alto }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="nombre" width={110} {...ejes} tick={{ fill: C.ejes, fontSize: 13 }} />
          <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.04)" }} content={<Globo etiqueta={(d) => d.nombre} />} />
          <Bar
            dataKey="cortes"
            fill={C.barra}
            barSize={20}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            label={{ position: "right", fill: "#f2f0eb", fontSize: 13, fontWeight: 600 }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Días y horarios: columnas con grilla suave
function Columnas({ datos, clave, etiqueta, formato }) {
  return (
    <div className="grafico" style={{ height: 220 }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke={C.grilla} />
          <XAxis dataKey={clave} {...ejes} tick={{ fill: C.ejes, fontSize: 12 }} tickFormatter={formato} interval="preserveStartEnd" minTickGap={4} />
          <YAxis allowDecimals={false} {...ejes} tick={{ fill: C.ejes, fontSize: 12 }} />
          <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.04)" }} content={<Globo etiqueta={etiqueta} />} />
          <Bar dataKey="cortes" fill={C.barra} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Tabla visible con los números exactos (barbero y servicio): también es la versión accesible del gráfico
function TablaResumen({ filas, columna, total }) {
  return (
    <table className="tabla-resumen chico">
      <thead>
        <tr>
          <th scope="col">{columna}</th>
          <th scope="col" className="num">Cortes</th>
          <th scope="col" className="num">Facturado</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.id}>
            <th scope="row">{f.nombre}</th>
            <td className="num numeros">{f.cortes}</td>
            <td className="num numeros">{pesos(f.facturado)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td className="num numeros">{total.cortes}</td>
          <td className="num numeros">{pesos(total.facturado)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

// Barberos en filas, servicios en columnas: la tabla es la forma más clara de leer "Martín 3 colores, Lucas 5"
function TablaCruzada({ barberos, servicios }) {
  return (
    <div className="tabla-scroll">
      <table className="tabla-resumen chico">
        <thead>
          <tr>
            <th scope="col">Barbero</th>
            {servicios.map((s) => <th key={s.id} scope="col" className="num">{s.nombre}</th>)}
            <th scope="col" className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {barberos.map((b) => (
            <tr key={b.id}>
              <th scope="row">{b.nombre}</th>
              {servicios.map((s) => <td key={s.id} className="num numeros">{b.porServicio[s.id]}</td>)}
              <td className="num numeros"><strong>{b.cortes}</strong></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {servicios.map((s) => <td key={s.id} className="num numeros">{s.cortes}</td>)}
            <td className="num numeros">{barberos.reduce((n, b) => n + b.cortes, 0)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// Para lectores de pantalla: los gráficos de días y horarios como tabla
function TablaOculta({ titulo, filas }) {
  return (
    <table className="solo-lector">
      <caption>{titulo}</caption>
      <tbody>
        {filas.map(([a, b]) => (
          <tr key={a}>
            <th scope="row">{a}</th>
            <td>{b} cortes</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
