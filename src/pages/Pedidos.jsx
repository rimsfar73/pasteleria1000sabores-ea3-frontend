import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, mensajeError } from "../services/api";
import { formatoPrecio } from "../utils/formatoPrecio";
import Comprobante from "../components/Comprobante";
import "../components/PanelVendedor.css";

// Conservamos el identificador completo en la ruta y en el detalle.
function EstadoPedido({ estado }) {
  const color = estado === "CONFIRMADO" ? "disponible" : "pendiente";
  return <span className={"indicador " + color}>{estado}</span>;
}

// Los importes provienen del servidor para evitar diferencias de redondeo.
function DetallePedido({ pedido, base }) {
  const [mostrarComprobante, setMostrarComprobante] = useState(false);

  // Evitamos imprimir importes incompletos como si fueran cero.
  const importes = [
    pedido.subtotal,
    pedido.descuento,
    pedido.totalNeto,
    pedido.totalIva,
    pedido.total,
  ];

  const disponible =
    pedido.estado === "CONFIRMADO" &&
    importes.every(Number.isFinite) &&
    Array.isArray(pedido.items) &&
    pedido.items.length > 0 &&
    pedido.items.every(item =>
      Number.isFinite(item.precio) &&
      Number.isFinite(item.cantidad) &&
      Number.isFinite(item.subtotal)
    );

  // La vista utiliza el mismo pedido autorizado por el servidor.
  if (mostrarComprobante && disponible) {
    return (
      <Comprobante
        pedido={pedido}
        volver={() => setMostrarComprobante(false)}
      />
    );
  }

  const calle = [pedido.direccion, pedido.numero].filter(Boolean).join(" ");
  const direccion = [calle, pedido.comuna, pedido.region].filter(Boolean).join(", ");

  return (
    <section className="panel-consulta">
      <h1>Detalle del pedido</h1>
      <p>Número de pedido: {pedido.id}</p>
      <p>
        {new Date(pedido.fecha).toLocaleString("es-CL")} ·{" "}
        <EstadoPedido estado={pedido.estado} />
      </p>

      {/* Las dos columnas se apilan en pantallas pequeñas. */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-md-6">
          <article className="tarjeta-panel">
            <h2>Datos de entrega</h2>
            {pedido.nombreReceptor && <p>{pedido.nombreReceptor}</p>}
            <p>{direccion}</p>
            {pedido.telefono && <p>Contacto: {pedido.telefono}</p>}
            {pedido.observaciones && <p>Observaciones: {pedido.observaciones}</p>}
          </article>
        </div>

        <div className="col-12 col-md-6">
          <article className="tarjeta-panel">
            <h2>Resumen de compra</h2>
            {Array.isArray(pedido.items) && pedido.items.length > 0 ? (
              pedido.items.map((item, indice) => (
                <p key={item.codigo ?? indice}>
                  {item.nombre} × {item.cantidad}: {formatoPrecio(item.subtotal)}
                </p>
              ))
            ) : (
              <p>Detalle de productos no disponible en la respuesta del servidor.</p>
            )}
            <hr />
            <p>Descuento: {formatoPrecio(pedido.descuento)}</p>
            <p>Neto: {formatoPrecio(pedido.totalNeto)}</p>
            <p>IVA incluido: {formatoPrecio(pedido.totalIva)}</p>
            <strong className="fs-5">Total: {formatoPrecio(pedido.total)}</strong>
          </article>
        </div>
      </div>

      {/* Solo los pedidos confirmados y completos permiten imprimir. */}
      <div className="d-flex flex-wrap gap-3">
        <Link className="boton-panel" to={base}>
          Volver a pedidos
        </Link>

        {disponible && (
          <button
            type="button"
            className="boton-panel"
            onClick={() => setMostrarComprobante(true)}
          >
            Ver comprobante
          </button>
        )}
      </div>
    </section>
  );
}

// El cliente conserva su historial. El panel de gestión permite filtrar pedidos.
function ListaPedidos({ pedidos, gestion, base }) {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const estados = [...new Set(pedidos.map(p => p.estado))];
  const texto = busqueda.trim().toLowerCase();

  const resultados = pedidos.filter(pedido => {
    const datos = [pedido.id, pedido.nombreReceptor].join(" ").toLowerCase();
    return datos.includes(texto) && (!estado || pedido.estado === estado);
  });

  return (
    <section className="panel-consulta">
      <h1>{gestion ? "Pedidos" : "Mis pedidos"}</h1>

      {gestion && pedidos.length > 0 && (
        <div className="row g-3 mb-4">
          <label className="col-12 col-md-8">
            Buscar por número o destinatario
            <input
              className="form-control"
              type="search"
              value={busqueda}
              onChange={evento => setBusqueda(evento.target.value)}
            />
          </label>
          <label className="col-12 col-md-4">
            Estado del pedido
            <select
              className="form-select"
              value={estado}
              onChange={evento => setEstado(evento.target.value)}
            >
              <option value="">Todos los estados</option>
              {estados.map(valor => <option key={valor}>{valor}</option>)}
            </select>
          </label>
        </div>
      )}

      {/* Evitamos mostrar encabezados de tabla sin registros. */}
      {resultados.length === 0 ? (
        <p className="tarjeta-panel" role="status">
          {pedidos.length ? "No hay coincidencias con esos filtros." : "No hay pedidos registrados."}
        </p>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle">
            <caption className="visually-hidden">Listado de pedidos</caption>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                {gestion && <th>Destinatario</th>}
                <th>Estado</th>
                <th>Total</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map(pedido => (
                <tr key={pedido.id}>
                  <td data-label="Pedido">{String(pedido.id).slice(0, 8)}</td>
                  <td data-label="Fecha">{new Date(pedido.fecha).toLocaleString("es-CL")}</td>
                  {gestion && (
                    <td data-label="Destinatario">{pedido.nombreReceptor || "Sin datos"}</td>
                  )}
                  <td data-label="Estado">
                    <EstadoPedido estado={pedido.estado} />
                  </td>
                  <td data-label="Total">{formatoPrecio(pedido.total)}</td>
                  <td data-label="Detalle">
                    <Link className="boton-panel" to={base + "/" + pedido.id}>
                      Ver pedido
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

export default function Pedidos({ gestion = false }) {
  const { id } = useParams();
  return <ConsultaPedidos key={id || "lista"} id={id} gestion={gestion} />;
}

// Cada ruta inicia su propia consulta para evitar mostrar datos anteriores.
function ConsultaPedidos({ id, gestion }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const base = gestion ? "/admin/pedidos" : "/pedidos";

  // Ignoramos respuestas anteriores cuando se cambia de vista.
  useEffect(() => {
    let activo = true;


    async function consultar() {
      try {
        const respuesta = await api.get(id ? "/pedidos/" + id : "/pedidos");
        if (activo) setDatos(respuesta.data);
      } catch (errorApi) {
        if (activo) setError(mensajeError(errorApi));
      }
    }

    consultar();
    return () => {
      activo = false;
    };
  }, [id]);

  if (error) return <p role="alert">{error}</p>;
  if (!datos) return <p role="status">Cargando pedidos…</p>;
  if (id && !Array.isArray(datos)) return <DetallePedido pedido={datos} base={base} />;

  // Aceptamos tanto arreglos directos como respuestas paginadas.
  const pedidos = [datos, datos.content, datos.pedidos].find(Array.isArray);
  if (id || !pedidos) {
    return <p role="alert">No se pudo interpretar el listado de pedidos.</p>;
  }

  return <ListaPedidos pedidos={pedidos} gestion={gestion} base={base} />;
}
