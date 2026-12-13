import { useState } from "react";
import { comunasDeRegion, normalizarRegion, regionesComunas } from "../data/regionesComunas";
import { validarUsuario } from "../utils/validarUsuario";
import "../pages/UsuarioFormulario.css";

// Registro, perfil y administración comparten los mismos campos.
export default function FormularioUsuario({
  inicial = {},
  enviar,
  editar = false,
  administrador = false,
  bloquearRun = false,
}) {
  const [datos, setDatos] = useState({
    run: inicial.run ?? "",
    nombre: inicial.nombre ?? "",
    apellidos: inicial.apellidos ?? "",
    correo: inicial.correo ?? "",
    clave: "",
    confirmacion: "",
    direccion: inicial.direccion ?? "",
    region: normalizarRegion(inicial.region ?? ""),
    comuna: inicial.comuna ?? "",
    rol: inicial.rol ?? "cliente",
  });
  const [ocupado, setOcupado] = useState(false);
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState("");
  const [exito, setExito] = useState(false);

  // Limpiamos solo el error del dato corregido y los campos que dependen de él.
  function cambiar(evento) {
    const { name, value } = evento.target;
    const nuevosDatos = { ...datos, [name]: value };
    const pendientes = { ...errores };
    delete pendientes[name];

    if (name === "region") {
      nuevosDatos.comuna = "";
      delete pendientes.comuna;
    }
    if (name === "clave" && (datos.confirmacion || editar)) {
      delete pendientes.confirmacion;
    }

    setDatos(nuevosDatos);
    setErrores(pendientes);
    setMensaje("");
  }

  // Respetamos el orden visual y omitimos el RUN si está bloqueado.
  function mostrarErrores(formulario, campos, aviso) {
    setExito(false);
    setErrores(campos);
    setMensaje(aviso ?? "Revisa los campos indicados.");

    const primero = Array.from(formulario.elements).find(
      campo => campos[campo.name] && !campo.readOnly
    );
    primero?.focus();
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (ocupado) return;
    const formulario = evento.currentTarget;

    // El servidor comprueba duplicados y permisos al guardar.
    const revision = validarUsuario(datos, [], inicial.id, { exigirClave: !editar });
    const campos = revision.errores;

    // El backend permite conservar el RUN y el correo interno de cuentas existentes.
    if (editar && bloquearRun) delete campos.run;
    if (editar && datos.correo === inicial.correo && datos.correo.endsWith("@pasteleria.cl")) {
      delete campos.correo;
    }
    if (editar && !datos.clave && datos.confirmacion) {
      campos.confirmacion = "Ingresa la nueva contraseña o deja ambos campos vacíos.";
    }

    if (Object.keys(campos).length > 0) {
      mostrarErrores(formulario, campos);
      return;
    }

    if (administrador && !editar) {
      const confirmar = window.confirm("Revisa bien los datos. ¿Confirmas el registro del usuario?");
      if (!confirmar) return;
    }

    // Conservamos los datos escritos cuando la API rechaza el envío.
    setOcupado(true);
    try {
      const resultado = await enviar({ ...datos, ...revision.usuario });
      if (!resultado.ok) {
        mostrarErrores(formulario, resultado.errores ?? {}, resultado.mensaje);
        return;
      }

      setExito(true);
      setErrores({});
      setMensaje("Operación realizada correctamente.");
    } finally {
      setOcupado(false);
    }
  }

  // Cada control queda vinculado al texto de su error.
  function control(nombre) {
    return {
      id: "usuario-" + nombre,
      name: nombre,
      value: datos[nombre],
      onChange: cambiar,
      "aria-invalid": Boolean(errores[nombre]),
      "aria-describedby": errores[nombre] ? "error-" + nombre : undefined,
    };
  }

  function error(nombre) {
    return errores[nombre] && (
      <small className="usuario-error" id={"error-" + nombre}>
        {errores[nombre]}
      </small>
    );
  }

  return (
    <form className="usuario-form" onSubmit={guardar} noValidate>
      {/* Identificación y contacto */}
      <label>
        RUN (sin puntos ni guion)
        <input {...control("run")} readOnly={bloquearRun} maxLength={9} required />
        {error("run")}
      </label>

      <label>
        Nombre
        <input {...control("nombre")} autoComplete="given-name" maxLength={50} required />
        {error("nombre")}
      </label>

      <label>
        Apellidos
        <input {...control("apellidos")} autoComplete="family-name" maxLength={100} required />
        {error("apellidos")}
      </label>

      <label>
        Correo electrónico
        <input {...control("correo")} type="email" autoComplete="email" maxLength={100} required />
        {error("correo")}
      </label>

      {/* El administrador no modifica contraseñas de otras cuentas. */}
      {!(administrador && editar) && (
        <>
          <label>
            Contraseña {editar && "(dejar vacía para conservar)"}
            <input
              {...control("clave")}
              type="password"
              autoComplete="new-password"
              required={!editar}
            />
            {error("clave")}
            {/* Evitamos repetir la regla cuando ya se muestra el error. */}
            {!errores.clave && (
              <span className="usuario-ayuda">
                Usa de 8 a 10 caracteres, solo letras y números. Incluye ambos.
              </span>
            )}
          </label>

          <label>
            Confirmar contraseña
            <input
              {...control("confirmacion")}
              type="password"
              autoComplete="new-password"
              required={!editar}
            />
            {error("confirmacion")}
          </label>
        </>
      )}

      {/* La lista de comunas depende de la región seleccionada. */}
      <label>
        Dirección
        <input {...control("direccion")} autoComplete="street-address" maxLength={300} required />
        {error("direccion")}
      </label>

      <label>
        Región
        <select
          {...control("region")}
          autoComplete="address-level1"
          required
        >
          <option value="">Selecciona una región</option>
          {Object.keys(regionesComunas).map(region => (
            <option key={region}>{region}</option>
          ))}
        </select>
        {error("region")}
      </label>

      <label>
        Comuna
        <select
          {...control("comuna")}
          autoComplete="address-level2"
          required
        >
          <option value="">Selecciona una comuna</option>
          {comunasDeRegion(datos.region).map(comuna => (
            <option key={comuna}>{comuna}</option>
          ))}
        </select>
        {error("comuna")}
      </label>

      {/* Solo el administrador puede elegir el rol. */}
      {administrador && (
        <label>
          Rol
          <select {...control("rol")}>
            <option value="cliente">Cliente</option>
            <option value="admin">Administrador</option>
            <option value="vendedor">Vendedor</option>
          </select>
          {error("rol")}
        </label>
      )}

      {/* Resultado del guardado */}
      {mensaje && (
        <p role="status" className={exito ? "usuario-exito" : "usuario-error"}>
          {mensaje}
        </p>
      )}
      <button type="submit" disabled={ocupado}>
        {editar ? "Guardar cambios" : "Registrar usuario"}
      </button>
    </form>
  );
}
