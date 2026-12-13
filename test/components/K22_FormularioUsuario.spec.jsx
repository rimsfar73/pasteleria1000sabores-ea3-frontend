import { act } from "react";
import { useLocation } from "react-router-dom";
import FormularioUsuario from "../../src/components/FormularioUsuario";
import Registro from "../../src/pages/Registro";
import NuevoUsuario from "../../src/pages/admin/NuevoUsuario";
import EditarUsuario from "../../src/pages/admin/EditarUsuario";
import { escenarioV6 } from "../helpers/montajeV6";

function DestinoLogin() {
  const { state } = useLocation();
  return <p>{state?.aviso}</p>;
}

function DestinoUsuarios() {
  return <p>Listado de usuarios autorizado</p>;
}

describe("ETF K22 · formulario de usuario y navegación de cuentas", () => {
  let e;
  beforeEach(() => { e = escenarioV6(); });
  afterEach(async () => { await e.destruir(); });

  const campo = nombre => e.nodo.querySelector(`[name="${nombre}"]`);
  const formulario = () => e.nodo.querySelector("form");
  const boton = () => e.nodo.querySelector('button[type="submit"]');
  const estado = () => e.nodo.querySelector('[role="status"]');
  const enviarFormulario = () => e.enviar(formulario());

  // Las pruebas de respuesta del servidor necesitan un alta válida.
  async function completarAlta() {
    for (const nombre of ["run", "nombre", "apellidos", "correo", "direccion", "region", "comuna"]) {
      await e.escribir(campo(nombre), e.usuario[nombre]);
    }
    await e.escribir(campo("clave"), "Clave123");
    await e.escribir(campo("confirmacion"), "Clave123");
  }

  it("marca los campos vacíos antes de confirmar o enviar un alta", async () => {
    const enviar = jasmine.createSpy("enviar");
    const confirmar = spyOn(window, "confirm");
    await e.montar(<FormularioUsuario administrador enviar={enviar} />);
    await enviarFormulario();
    expect(confirmar).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(campo("run"));
    expect(campo("confirmacion").getAttribute("aria-invalid")).toBe("true");
    expect(e.nodo.querySelector("#error-confirmacion").textContent).toBe("Confirma tu contraseña.");
    expect(e.nodo.querySelector(".usuario-ayuda")).toBeNull();
    await e.escribir(campo("clave"), "Clave123");
    expect(e.nodo.querySelector(".usuario-ayuda")).not.toBeNull();
    expect(campo("confirmacion").getAttribute("aria-invalid")).toBe("true");
    expect(campo("run").getAttribute("aria-describedby")).toBe("error-run");
    await e.escribir(campo("run"), e.usuario.run);
    expect(campo("run").getAttribute("aria-invalid")).toBe("false");
    expect(campo("nombre").getAttribute("aria-invalid")).toBe("true");
  });

  it("impide confirmar una contraseña sin ingresar la nueva en perfil", async () => {
    const enviar = jasmine.createSpy("enviar");
    await e.montar(<FormularioUsuario inicial={e.usuario} editar bloquearRun enviar={enviar} />);
    await e.escribir(campo("confirmacion"), "Clave123");
    await enviarFormulario();
    expect(enviar).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(campo("confirmacion"));
  });

  it("permite conservar el correo interno al editar la cuenta existente", async () => {
    const inicial = { ...e.usuario, correo: "admin@pasteleria.cl" };
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: true });
    await e.montar(<FormularioUsuario inicial={inicial} editar administrador bloquearRun enviar={enviar} />);
    await enviarFormulario();
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("presenta todos los errores de campos y los elimina al guardar correctamente", async () => {
    const errores = {
      run: "RUN inválido", nombre: "Nombre requerido", apellidos: "Apellidos requeridos",
      correo: "Correo inválido", clave: "Clave inválida", confirmacion: "Confirmación incorrecta",
      direccion: "Dirección requerida", region: "Región inválida", comuna: "Comuna inválida",
    };
    const enviar = jasmine.createSpy("enviar").and.returnValues(
      Promise.resolve({ ok: false, errores, mensaje: "Corrige los datos" }),
      Promise.resolve({ ok: true }),
    );
    await e.montar(<FormularioUsuario enviar={enviar} />);
    await completarAlta();
    await enviarFormulario();
    for (const [nombre, mensaje] of Object.entries(errores)) {
      expect(campo(nombre).closest("label").querySelector("small")?.textContent).toBe(mensaje);
    }
    expect(estado().textContent).toBe("Corrige los datos");
    expect(estado().classList.contains("usuario-error")).toBeTrue();
    await enviarFormulario();
    expect(e.nodo.querySelectorAll("small.usuario-error").length).toBe(0);
    expect(estado().textContent).toBe("Operación realizada correctamente.");
    expect(estado().classList.contains("usuario-exito")).toBeTrue();
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it("usa un mensaje alternativo cuando el servicio no devuelve detalle de errores", async () => {
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: false });
    await e.montar(<FormularioUsuario enviar={enviar} />);
    await completarAlta();
    await enviarFormulario();
    expect(estado().textContent).toBe("Revisa los campos indicados.");
    expect(estado().classList.contains("usuario-error")).toBeTrue();
    expect(estado().classList.contains("usuario-exito")).toBeFalse();
    expect(e.nodo.querySelectorAll("small.usuario-error").length).toBe(0);
    expect(boton().disabled).toBeFalse();
  });

  it("conserva los datos ingresados y reinicia comuna al cambiar región", async () => {
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: true });
    await e.montar(<FormularioUsuario inicial={e.usuario} enviar={enviar} />);
    expect(campo("comuna").value).toBe("Melipilla");
    await e.escribir(campo("nombre"), "Nombre actualizado");
    await e.escribir(campo("region"), "Valparaíso");
    expect(campo("comuna").value).toBe("");
    expect([...campo("comuna").options].map(o => o.value)).not.toContain("Melipilla");
    await e.escribir(campo("comuna"), "Viña del Mar");
    await e.escribir(campo("clave"), "Clave123");
    await e.escribir(campo("confirmacion"), "Clave123");
    await enviarFormulario();
    expect(enviar).toHaveBeenCalledOnceWith({
      run: e.usuario.run, nombre: "Nombre actualizado", apellidos: e.usuario.apellidos,
      direccion: e.usuario.direccion, correo: e.usuario.correo, clave: "Clave123",
      confirmacion: "Clave123", region: "Valparaíso", comuna: "Viña del Mar", rol: "cliente",
    });
  });

  it("no crea una cuenta administrativa si se cancela la confirmación", async () => {
    const confirmar = spyOn(window, "confirm").and.returnValue(false);
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: true });
    await e.montar(<FormularioUsuario administrador enviar={enviar} />);
    await completarAlta();
    await enviarFormulario();
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(enviar).not.toHaveBeenCalled();
    expect(boton().disabled).toBeFalse();
  });

  it("crea una cuenta con el rol seleccionado después de confirmar", async () => {
    const confirmar = spyOn(window, "confirm").and.returnValue(true);
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: true });
    await e.montar(<FormularioUsuario administrador inicial={e.usuario} enviar={enviar} />);
    await e.escribir(campo("rol"), "vendedor");
    expect(campo("clave").required).toBeTrue();
    expect(campo("confirmacion").required).toBeTrue();
    await completarAlta();
    await enviarFormulario();
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledOnceWith(jasmine.objectContaining({ rol: "vendedor", run: e.usuario.run }));
    expect(estado().textContent).toBe("Operación realizada correctamente.");
  });

  it("edita una cuenta administrativa sin solicitar contraseña ni confirmación de alta", async () => {
    const confirmar = spyOn(window, "confirm").and.returnValue(false);
    const enviar = jasmine.createSpy("enviar").and.resolveTo({ ok: true });
    await e.montar(<FormularioUsuario administrador editar bloquearRun inicial={e.usuario} enviar={enviar} />);
    expect(campo("clave")).toBeNull();
    expect(campo("confirmacion")).toBeNull();
    expect(campo("run").readOnly).toBeTrue();
    expect(boton().textContent).toBe("Guardar cambios");
    await e.escribir(campo("rol"), "vendedor");
    await enviarFormulario();
    expect(confirmar).not.toHaveBeenCalled();
    expect(enviar).toHaveBeenCalledOnceWith(jasmine.objectContaining({ rol: "vendedor", clave: "", confirmacion: "" }));
  });

  it("bloquea un segundo envío mientras el primero está pendiente y vuelve a habilitar el botón", async () => {
    let resolver;
    const pendiente = new Promise(resolve => { resolver = resolve; });
    const enviar = jasmine.createSpy("enviar").and.returnValue(pendiente);
    await e.montar(<FormularioUsuario enviar={enviar} />);
    try {
      await completarAlta();
      await enviarFormulario();
      expect(boton().disabled).toBeTrue();
      await enviarFormulario();
      expect(enviar).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => { resolver({ ok: true }); });
    }
    expect(boton().disabled).toBeFalse();
    expect(estado().textContent).toBe("Operación realizada correctamente.");
  });

  it("registro público exitoso navega al login con aviso de registro", async () => {
    const crear = jasmine.createSpy("crear").and.resolveTo({ ok: true });
    await e.montar(<Registro />, { ruta: "/registro", contexto: { crear },
      adicionales: [{ path: "/login", element: <DestinoLogin /> }] });
    await completarAlta();
    await enviarFormulario();
    expect(crear).toHaveBeenCalledOnceWith(jasmine.objectContaining({ rol: "cliente" }));
    expect(e.nodo.textContent).toContain("Registro realizado. Inicia sesión.");
    expect(formulario()).toBeNull();
  });

  it("registro público rechazado conserva el formulario y presenta el error", async () => {
    const crear = jasmine.createSpy("crear").and.resolveTo({ ok: false, mensaje: "Correo duplicado", errores: { correo: "Ya registrado" } });
    await e.montar(<Registro />, { ruta: "/registro", contexto: { crear },
      adicionales: [{ path: "/login", element: <DestinoLogin /> }] });
    await completarAlta();
    await enviarFormulario();
    expect(crear).toHaveBeenCalledTimes(1);
    expect(formulario()).not.toBeNull();
    expect(estado().textContent).toBe("Correo duplicado");
    expect(campo("correo").closest("label").textContent).toContain("Ya registrado");
  });

  it("alta administrativa exitosa utiliza desdeAdmin y vuelve al listado", async () => {
    spyOn(window, "confirm").and.returnValue(true);
    const crear = jasmine.createSpy("crear").and.resolveTo({ ok: true });
    await e.montar(<NuevoUsuario />, { ruta: "/admin/usuario/nuevo", contexto: { crear },
      adicionales: [{ path: "/admin/usuarios", element: <DestinoUsuarios /> }] });
    await e.escribir(campo("rol"), "vendedor");
    await completarAlta();
    await enviarFormulario();
    expect(crear).toHaveBeenCalledOnceWith(jasmine.objectContaining({ rol: "vendedor" }), { desdeAdmin: true });
    expect(e.nodo.textContent).toContain("Listado de usuarios autorizado");
  });

  it("alta administrativa rechazada no navega al listado", async () => {
    spyOn(window, "confirm").and.returnValue(true);
    const crear = jasmine.createSpy("crear").and.resolveTo({ ok: false, mensaje: "RUN duplicado" });
    await e.montar(<NuevoUsuario />, { ruta: "/admin/usuario/nuevo", contexto: { crear },
      adicionales: [{ path: "/admin/usuarios", element: <DestinoUsuarios /> }] });
    await completarAlta();
    await enviarFormulario();
    expect(crear).toHaveBeenCalledTimes(1);
    expect(formulario()).not.toBeNull();
    expect(estado().textContent).toBe("RUN duplicado");
    expect(estado().classList.contains("usuario-error")).toBeTrue();
    expect(estado().classList.contains("usuario-exito")).toBeFalse();
  });

  it("edición administrativa exitosa envía el id correcto y vuelve al listado", async () => {
    const actualizar = jasmine.createSpy("actualizar").and.resolveTo({ ok: true });
    await e.montar(<EditarUsuario />, { ruta: "/admin/usuario/u1/editar", patron: "/admin/usuario/:id/editar",
      contexto: { usuarios: [e.usuario], actualizar }, adicionales: [{ path: "/admin/usuarios", element: <DestinoUsuarios /> }] });
    await e.escribir(campo("nombre"), "Persona editada");
    await enviarFormulario();
    expect(actualizar).toHaveBeenCalledOnceWith("u1", jasmine.objectContaining({ nombre: "Persona editada", run: e.usuario.run }));
    expect(e.nodo.textContent).toContain("Listado de usuarios autorizado");
  });

  it("edición administrativa rechazada conserva los cambios para corregirlos", async () => {
    const actualizar = jasmine.createSpy("actualizar").and.resolveTo({ ok: false, mensaje: "Edición rechazada" });
    await e.montar(<EditarUsuario />, { ruta: "/admin/usuario/u1/editar", patron: "/admin/usuario/:id/editar",
      contexto: { usuarios: [e.usuario], actualizar }, adicionales: [{ path: "/admin/usuarios", element: <DestinoUsuarios /> }] });
    await e.escribir(campo("nombre"), "Nombre pendiente");
    await enviarFormulario();
    expect(actualizar).toHaveBeenCalledTimes(1);
    expect(campo("nombre").value).toBe("Nombre pendiente");
    expect(estado().textContent).toBe("Edición rechazada");
    expect(estado().classList.contains("usuario-error")).toBeTrue();
    expect(estado().classList.contains("usuario-exito")).toBeFalse();
  });
});
