import { useEffect, useState } from "react";
import { api, mensajeError } from "../../services/api";

import "./CategoriasAdmin.css";

export default function CategoriasAdmin() {
  const [categorias, setCategorias] = useState([]);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");

  // Consultamos la lista al entrar y después de cada cambio.
  function cargar() {
    return api.get("/categorias")
      .then(({ data }) => {
        setCategorias(data);
        setError("");
      })
      .catch((error) => setError(mensajeError(error)));
  }

  useEffect(() => {
    cargar();
  }, []);

  // Un nombre compuesto solo por espacios no es válido.
  async function crear(evento) {
    evento.preventDefault();
    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      setError("Ingresa el nombre de la categoría.");
      return;
    }

    try {
      await api.post("/categorias", { nombre: nombreLimpio });
      setNombre("");
      await cargar();
    } catch (error) {
      setError(mensajeError(error));
    }
  }

  // Pedimos confirmación antes de enviar la solicitud.
  async function eliminar(categoria) {
    if (!window.confirm("¿Eliminar categoría sin productos?")) {
      return;
    }

    try {
      await api.delete("/categorias/" + encodeURIComponent(categoria));
      await cargar();
    } catch (error) {
      setError(mensajeError(error));
    }
  }

  return (
    <section className="ea3-pagina categorias-admin">
      <h1>Categorías</h1>

      {/* Formulario de creación y mensajes de error. */}
      <form className="categorias-formulario" onSubmit={crear}>
        <label htmlFor="categoria-nombre">
          Nombre
          <input
            id="categoria-nombre"
            name="nombre"
            value={nombre}
            onChange={(evento) => setNombre(evento.target.value)}
            maxLength={100}
            required
          />
        </label>
        <button type="submit">Crear categoría</button>
      </form>

      {error && <p role="alert">{error}</p>}

      {/* Cada botón identifica la categoría para los lectores de pantalla. */}
      <ul className="categorias-lista">
        {categorias.map((categoria) => (
          <li key={categoria}>
            <span>{categoria}</span>
            <button
              type="button"
              aria-label={"Eliminar categoría " + categoria}
              onClick={() => eliminar(categoria)}
            >
              Eliminar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
