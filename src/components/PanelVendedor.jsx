import { useState } from "react";
import { Link } from "react-router-dom";
import { formatoPrecio } from "../utils/formatoPrecio";
import "./PanelVendedor.css";

// La búsqueda admite mayúsculas y palabras sin tilde.
function normalizar(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Distinguimos el inventario físico del estado comercial del producto.
function Stock({ cantidad }) {
  if (!Number.isInteger(cantidad) || cantidad < 0) {
    return <span>Pendiente</span>;
  }

  if (cantidad === 0) {
    return <span className="indicador agotado">Sin stock</span>;
  }

  return <span className="indicador disponible">{cantidad} unidades</span>;
}

// El vendedor consulta el catálogo que ya obtuvo la aplicación.
export default function PanelVendedor({ productos }) {
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [estado, setEstado] = useState("");

  // Cada categoría aparece una sola vez en el selector.
  const categorias = [...new Set(productos.map(p => p.categoria))];
  const texto = normalizar(busqueda.trim());

  // Aplicamos los tres filtros juntos sin alterar el catálogo original.
  const resultados = productos.filter(producto => {
    const datos = producto.codigo + " " + producto.nombre;
    const disponibilidad = producto.disponible ? "Disponible" : "No disponible";

    if (categoria && producto.categoria !== categoria) return false;
    if (estado && disponibilidad !== estado) return false;

    return normalizar(datos).includes(texto);
  });

  function limpiarFiltros() {
    setBusqueda("");
    setCategoria("");
    setEstado("");
  }

  return (
    <section className="panel-consulta">
      <h1>Consultar productos</h1>

      {/* Los controles se distribuyen en columnas según el ancho disponible. */}
      <div className="row g-3 align-items-end mb-3">
        <label className="col-12 col-lg-4">
          Buscar por nombre o código
          <input
            type="search"
            className="form-control"
            placeholder="Ej. TC001 o chocolate"
            value={busqueda}
            onChange={evento => setBusqueda(evento.target.value)}
          />
        </label>

        <label className="col-12 col-md-6 col-lg-3">
          Categoría
          <select
            className="form-select"
            value={categoria}
            onChange={evento => setCategoria(evento.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categorias.map(nombre => (
              <option key={nombre}>{nombre}</option>
            ))}
          </select>
        </label>

        <label className="col-12 col-md-6 col-lg-3">
          Disponibilidad
          <select
            className="form-select"
            value={estado}
            onChange={evento => setEstado(evento.target.value)}
          >
            <option value="">Todos los estados</option>
            <option>Disponible</option>
            <option>No disponible</option>
          </select>
        </label>

        <div className="col-12 col-lg-2">
          <button type="button" className="boton-panel w-100" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Diferenciamos un catálogo vacío de una búsqueda sin resultados. */}
      <p role="status">
        {resultados.length} de {productos.length} productos
      </p>
      {productos.length === 0 && <p>No hay productos registrados.</p>}
      {productos.length > 0 && resultados.length === 0 && (
        <p>No hay coincidencias. Prueba otro nombre o limpia los filtros.</p>
      )}

      {/* La única acción disponible es consultar el detalle. */}
      {resultados.length > 0 && (
        <div className="table-responsive">
          <table className="table align-middle">
            <caption className="visually-hidden">Inventario de productos</caption>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map(producto => (
                <tr key={producto.codigo}>
                  <td data-label="Código">{producto.codigo}</td>
                  <td data-label="Nombre">{producto.nombre}</td>
                  <td data-label="Categoría">{producto.categoria}</td>
                  <td data-label="Precio">{formatoPrecio(producto.precio)}</td>
                  <td data-label="Stock">
                    <Stock cantidad={producto.stock} />
                  </td>
                  <td data-label="Estado">
                    {producto.disponible ? "Disponible" : "No disponible"}
                  </td>
                  <td data-label="Detalle">
                    <Link
                      className="boton-panel"
                      to={"/admin/producto/" + producto.codigo}
                      aria-label={"Ver " + producto.nombre}
                    >
                      Ver
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
