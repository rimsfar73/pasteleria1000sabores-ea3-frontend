import { Link, useNavigate, useParams } from "react-router-dom";
import FormularioUsuario from "../../components/FormularioUsuario";
import { useUsuarios } from "../../hooks/useUsuarios.js";
import "./EditarUsuario.css";
export default function EditarUsuario() { const { id } = useParams(); const { usuarios, actualizar } = useUsuarios(); const navegar = useNavigate(); const usuario = usuarios.find(u => u.id === id);
  if (!usuario) return <section className="usuario-contenedor"><h1>Usuario no encontrado</h1><Link to="/admin/usuarios">Volver</Link></section>;
  async function enviar(datos) { const r = await actualizar(id, datos); if (r.ok) navegar("/admin/usuarios"); return r; }
  return <section className="usuario-contenedor"><h1>Editar usuario</h1><FormularioUsuario inicial={usuario} enviar={enviar} editar administrador bloquearRun/><div className="editar-usuario-acciones">
    <Link
      to="/admin/usuarios"
      className="editar-usuario-volver"
    >
      <span aria-hidden="true">←</span>
      Volver al listado
    </Link>
  </div></section>;
}
