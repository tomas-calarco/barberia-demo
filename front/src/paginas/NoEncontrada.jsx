import { Link } from "react-router-dom";

export default function NoEncontrada() {
  return (
    <section className="contenedor-angosto" style={{ paddingTop: "var(--e9)" }}>
      <h1 className="h1">Esta página no existe</h1>
      <p className="suave" style={{ margin: "var(--e4) 0 var(--e6)" }}>
        Puede que el link esté mal copiado.
      </p>
      <Link to="/" className="boton boton-secundario">
        Volver al inicio
      </Link>
    </section>
  );
}
