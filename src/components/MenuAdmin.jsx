// Importamos NavLink para navegar entre las páginas.
import { NavLink, useMatch } from "react-router-dom";

// Importamos el hook que permite obtener la sesión del usuario.
import { useUsuarios } from "../hooks/useUsuarios.js";

// Importamos los estilos del menú.
import "./MenuAdmin.css";

export default function MenuAdmin() {
  // Obtenemos los datos del usuario autenticado.
  const { sesion } = useUsuarios();

  // La ruta de detalle utiliza producto en singular.
  const enDetalle = useMatch("/admin/producto/*");

  // Identificamos si el usuario es administrador o vendedor.
  const esAdministrador = sesion?.rol === "admin";
  const esVendedor = sesion?.rol === "vendedor";

  // Definimos el nombre del menú según el rol del usuario.
  let nombreMenu = "Administración";

  if (esVendedor) {
    nombreMenu = "Panel del vendedor";
  }

  return (
    <header className="ea3-menu">
      {/* Menú de navegación según el rol del usuario */}
      <nav aria-label={nombreMenu}>
        {/* Productos disponibles para administrador y vendedor */}
        <NavLink
          to="/admin/productos"
          className={enDetalle ? "active" : ""}
        >
          Productos
        </NavLink>

        {/* Pedidos disponibles para administrador y vendedor */}
        <NavLink to="/admin/pedidos">Pedidos</NavLink>

        {/* El aviso explica por qué no aparecen acciones de edición. */}
        {esVendedor && <span>Solo lectura</span>}

        {/* Opciones exclusivas del administrador */}
        {esAdministrador && (
          <>
            {/* Gestión de usuarios */}
            <NavLink to="/admin/usuarios">Usuarios</NavLink>

            {/* Consultas realizadas por los clientes */}
            <NavLink to="/admin/consultas">Consultas</NavLink>

            {/* Gestión de categorías de productos */}
            <NavLink to="/admin/categorias">Categorías</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
