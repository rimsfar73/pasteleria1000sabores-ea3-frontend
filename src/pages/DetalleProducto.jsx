import { Link, useParams } from "react-router-dom";
import { formatoPrecio } from "../utils/formatoPrecio";
import "./DetalleProducto.css";

export default function DetalleProducto({ productos = [] }) {
  const { codigo } = useParams();
  const producto = productos.find((p) => p.codigo === codigo);
  // Si el código no existe, ofrecemos una salida al catálogo.
  if (!producto) {
    return (
      <section className="detalle-producto">
        <div>
          <h1>Producto no encontrado</h1>
          <p>El producto solicitado no existe o fue eliminado.</p>
          <Link to="/productos" className="detalle-producto-volver">
            ← Volver al catálogo
          </Link>
        </div>
      </section>
    );
  }

  // Un stock desconocido es distinto de un producto agotado.
  const stockValido = Number.isInteger(producto.stock) && producto.stock >= 0;
  let estado = "Disponible";

  if (!producto.disponible) {
    estado = "No disponible";
  } else if (!stockValido) {
    estado = "Stock pendiente";
  } else if (producto.stock === 0) {
    estado = "Sin stock";
  }

  return (
    <section className="detalle-producto">
      <div>
        <h1>{producto.nombre}</h1>
        <p><strong>Código:</strong> {producto.codigo}</p>
        <p><strong>Descripción:</strong> {producto.descripcion}</p>
        <p><strong>Categoría:</strong> {producto.categoria}</p>
        <p className="precio"><strong>Precio:</strong> {formatoPrecio(producto.precio)}</p>
        <p><strong>Stock:</strong> {stockValido ? `${producto.stock} unidades` : "Stock pendiente"}</p>
        <p className={producto.disponible ? "estado" : "no-disponible"}>
          {estado}
        </p>
        <p><strong>Personalizable:</strong> {producto.personalizable ? "Sí" : "No"}</p>
        <Link to="/productos" className="detalle-producto-volver">← Volver al catálogo</Link>
      </div>
      {/* Usamos la imagen de respaldo una sola vez si falla la original. */}
      <img
        src={producto.imagen || "/img/producto-sin-imagen.svg"}
        alt={producto.nombre}
        className="detalle-producto-imagen"
        onError={(evento) => {
          const imagen = evento.currentTarget;
          if (!imagen.src.endsWith("/img/producto-sin-imagen.svg")) {
            imagen.src = "/img/producto-sin-imagen.svg";
          }
        }}
      />
    </section>
  );
}
