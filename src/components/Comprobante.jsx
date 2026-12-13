import { formatoPrecio } from "../utils/formatoPrecio";
import "./Comprobante.css";

// Usamos los importes guardados en el pedido, incluso si cambia el catálogo.
export default function Comprobante({ pedido, volver }) {
  const calle = [pedido.direccion, pedido.numero].filter(Boolean).join(" ");
  const entrega = [calle, pedido.comuna, pedido.region].filter(Boolean).join(", ");

  return (
    <article className="comprobante">
      {/* Los controles se ocultan al imprimir. */}
      <div className="comprobante-acciones">
        <button type="button" onClick={volver}>
          Volver al pedido
        </button>
        <button type="button" onClick={() => window.print()}>
          Imprimir o guardar PDF
        </button>
      </div>

      {/* Identificación de la tienda y del pedido. */}
      <p className="comprobante-marca">Pastelería Mil Sabores</p>
      <h1>Comprobante de compra</h1>
      <p>Pedido {pedido.id}</p>
      <p>{new Date(pedido.fecha).toLocaleString("es-CL")} · Confirmado</p>

      {/* Solo mostramos los datos de entrega disponibles. */}
      <h2>Datos de entrega</h2>
      {pedido.nombreReceptor && <strong>{pedido.nombreReceptor}</strong>}
      {pedido.correoReceptor && <p>{pedido.correoReceptor}</p>}
      <p>{entrega}</p>

      {/* El precio unitario y el subtotal corresponden al momento de compra. */}
      <table>
        <caption className="visually-hidden">Productos del pedido</caption>
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Cant.</th>
            <th scope="col">Precio</th>
            <th scope="col">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {pedido.items.map((item, indice) => (
            <tr key={item.codigo ?? indice}>
              <th scope="row">{item.nombre}</th>
              <td>{item.cantidad}</td>
              <td>{formatoPrecio(item.precio)}</td>
              <td>{formatoPrecio(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* El total ya incluye el IVA informado por el servidor. */}
      <dl>
        <dt>Subtotal</dt>
        <dd>{formatoPrecio(pedido.subtotal)}</dd>

        <dt>Descuento</dt>
        <dd>{formatoPrecio(pedido.descuento)}</dd>

        <dt>Neto</dt>
        <dd>{formatoPrecio(pedido.totalNeto)}</dd>

        <dt>IVA incluido</dt>
        <dd>{formatoPrecio(pedido.totalIva)}</dd>

        <dt>Total (CLP)</dt>
        <dd>{formatoPrecio(pedido.total)}</dd>
      </dl>

      <p className="comprobante-aviso">
        Comprobante de demostración sin validez tributaria.
      </p>
    </article>
  );
}
