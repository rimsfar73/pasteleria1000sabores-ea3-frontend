import { useState } from "react";
import { api, mensajeError } from "../../services/api";
import { useUsuarios } from "../../hooks/useUsuarios.js";
import { Link } from "react-router-dom";
import { formatoPrecio } from "../../utils/formatoPrecio";
import PanelVendedor from "../../components/PanelVendedor";
import "./ProductosAdmin.css";

export default function ProductosAdmin({ productos, actualizarProductos }) {
  const { sesion } = useUsuarios();
  const administrador = sesion?.rol === "admin";
  const [error, setError] = useState("");

  // El vendedor solo necesita consultar el inventario.
  if (sesion?.rol === "vendedor") {
    return <PanelVendedor productos={productos} />;
  }

  // Solo el administrador tiene acceso a estas acciones.
  async function eliminar(codigo) {
    if (!window.confirm("¿Eliminar este producto del catálogo?")) return;
    try { await api.delete(`/productos/${codigo}`); await actualizarProductos(); } catch(e) { setError(mensajeError(e)); }
  }
  return (
    <section className="productos-admin">
      <h1>{administrador ? "Administrar productos" : "Consultar productos"}</h1>
      {error && <p role="alert">{error}</p>}
      {administrador && <Link className="accion-nuevo" to="/admin/producto/nuevo">Nuevo producto</Link>}
      {productos.length === 0 ? <p>No hay productos registrados.</p> : (
        <div className="tabla-productos-contenedor">
          <table>
            <thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{productos.map((p) => (
              <tr key={p.codigo}>
                <td>{p.codigo}</td><td>{p.nombre}</td><td>{p.categoria}</td>
                <td>{formatoPrecio(p.precio)}</td>
                <td>{Number.isInteger(p.stock) && p.stock >= 0 ? p.stock : "Pendiente"}</td>
                <td>{p.disponible ? "Disponible" : "No disponible"}</td>
                <td>
                  <div className="acciones-producto">
                    <Link
                      to={`/admin/producto/${p.codigo}`}
                      className="accion-producto-boton"
                    >
                      Ver
                    </Link>

                    {administrador && <>
                    <Link
                      to={`/admin/producto/${p.codigo}/editar`}
                      className="accion-producto-boton"
                    >
                      Editar
                    </Link>

                    <button
                      type="button"
                      className="accion-producto-boton accion-producto-eliminar"
                      onClick={() => eliminar(p.codigo)}
                      aria-label={`Eliminar ${p.nombre}`}
                    >
                      Eliminar
                    </button></>}
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
