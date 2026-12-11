import { act, useEffect } from "react";
import { UsuariosProvider } from "../../src/hooks/useUsuarios.jsx";
import { useUsuarios } from "../../src/hooks/useUsuarios.js";
import { api, establecerToken } from "../../src/services/api";
import { escenarioV6 } from "../helpers/montajeV6";

describe("EA3 V6 · CRUD de cuentas contra API y sesión de usuario", () => {
  let e;
  let previo;
  let peticiones;
  let resolver;
  let estado;

  const ok = (config, data) => ({
    status: 200,
    headers: {},
    config,
    data,
  });

  function Observador() {
    const u = useUsuarios();

    useEffect(() => {
      estado = u;
    }, [u]);

    return <p>{u.sesion?.nombre || "Sin sesión"}</p>;
  }

  async function levantar() {
    await e.montar(
      <UsuariosProvider>
        <Observador />
      </UsuariosProvider>
    );

    // Cada act permite que React publique el estado actualizado.
    for (let intento = 0; intento < 200 && (!estado || estado.cargando); intento++) {
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 10));
      });
    }

    if (!estado || estado.cargando) {
      throw new Error("La recuperación de sesión no terminó en el plazo de prueba.");
    }
  }

  beforeEach(() => {
    e = escenarioV6();
    estado = null;
    previo = api.defaults.adapter;
    peticiones = [];

    // Restablecer la sesión antes de cada prueba.
    establecerToken("restablecer-tests");
    establecerToken(null);
    localStorage.removeItem("ea3-sesion-cerrada");

    resolver = (config) =>
      ok(
        config,
        config.url === "/auth/refresh"
          ? { accessToken: "token-prueba", usuario: e.usuario }
          : []
      );

    api.defaults.adapter = async (config) => {
      peticiones.push(config);

      if (config.url === "/auth/csrf") {
        return ok(config, { token: "csrf" });
      }

      return resolver(config);
    };
  });

  afterEach(async () => {
    await e.destruir();
    api.defaults.adapter = previo;
    // Limpiar también la marca de salida para no contaminar otras suites.
    establecerToken("restablecer-tests");
    establecerToken(null);
    localStorage.removeItem("ea3-sesion-cerrada");
  });

  it("recupera sesión del navegador mediante refresh", async () => {
    await levantar();

    expect(
      peticiones.some((config) => config.url === "/auth/refresh")
    ).toBeTrue();

    expect(estado?.cargando).toBeFalse();
    expect(estado?.sesion?.id).toBe("u1");

    expect(e.nodo.textContent).toContain("Persona");
  });

  it("registro cliente utiliza endpoint público", async () => {
    resolver = (config) =>
      ok(
        config,
        config.url === "/auth/refresh"
          ? { accessToken: "nuevo", usuario: e.usuario }
          : { id: "u2", nombre: "Nuevo" }
      );

    await levantar();

    let resultado;

    await act(async () => {
      resultado = await estado.crear({
        nombre: "Nuevo",
        correo: "nuevo@gmail.com",
      });
    });

    expect(resultado.ok).toBeTrue();

    expect(
      peticiones.some(
        (config) =>
          config.url === "/auth/register" &&
          config.method === "post"
      )
    ).toBeTrue();
  });

  it("alta administrativa utiliza /usuarios", async () => {
    resolver = (config) =>
      ok(
        config,
        config.url === "/auth/refresh"
          ? { accessToken: "nuevo", usuario: e.usuario }
          : { id: "u2", nombre: "Vendedor", rol: "vendedor" }
      );

    await levantar();

    let resultado;

    await act(async () => {
      resultado = await estado.crear(
        { nombre: "Vendedor" },
        { desdeAdmin: true }
      );
    });

    expect(resultado.ok).toBeTrue();

    expect(
      peticiones.some(
        (config) =>
          config.url === "/usuarios" &&
          config.method === "post"
      )
    ).toBeTrue();
  });

  it("edita otro usuario con PUT sin cerrar sesión propia", async () => {
    resolver = (config) =>
      ok(
        config,
        config.url === "/auth/refresh"
          ? { accessToken: "nuevo", usuario: e.usuario }
          : { id: "u2", nombre: "Cambiado", rol: "cliente" }
      );

    await levantar();

    let resultado;

    await act(async () => {
      resultado = await estado.actualizar("u2", {
        nombre: "Cambiado",
      });
    });

    expect(resultado.ok).toBeTrue();

    expect(
      peticiones.some(
        (config) =>
          config.url === "/usuarios/u2" &&
          config.method === "put"
      )
    ).toBeTrue();
  });

  it("elimina usuario mediante DELETE en backend", async () => {
    await levantar();

    let resultado;

    await act(async () => {
      resultado = await estado.eliminar("u2");
    });

    expect(resultado).toBeTrue();

    expect(
      peticiones.some(
        (config) =>
          config.url === "/usuarios/u2" &&
          config.method === "delete"
      )
    ).toBeTrue();
  });

  it("API devuelve errores por campo para formularios", async () => {
    resolver = (config) => {
      if (config.url === "/auth/refresh") {
        return ok(config, {
          accessToken: "nuevo",
          usuario: e.usuario,
        });
      }

      return Promise.reject(
        Object.assign(new Error("Error 400"), {
          config,
          response: {
            status: 400,
            data: {
              mensaje: "Corrige formulario",
              errores: {
                correo: "Duplicado",
              },
            },
          },
        })
      );
    };

    await levantar();

    let resultado;

    await act(async () => {
      resultado = await estado.crear({
        correo: "duplicado@gmail.com",
      });
    });

    expect(resultado.ok).toBeFalse();
    expect(resultado.errores.correo).toBe("Duplicado");

    expect(estado.errorPersistencia).toContain(
      "Corrige formulario"
    );
  });

  // ETF K22: escenarios de sesión y administración que faltaban.
  function fallo(config, status, data = {}) {
    return Promise.reject(Object.assign(new Error(`HTTP ${status}`), {
      config,
      response: { status, data },
    }));
  }

  async function esperar(condicion) {
    for (let intento = 0; intento < 200 && !condicion(); intento++) {
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 10));
      });
    }
    if (!condicion()) throw new Error("No se alcanzó el estado esperado.");
  }

  async function accion(operacion) {
    let resultado;
    await act(async () => { resultado = await operacion(); });
    return resultado;
  }

  it("administrador recupera el listado de cuentas", async () => {
    const admin = { ...e.usuario, rol: "admin" };
    const otra = { ...e.usuario, id: "u2", nombre: "Otra cuenta" };
    resolver = c => ok(c, c.url === "/auth/refresh"
      ? { accessToken: "admin-token", usuario: admin }
      : [admin, otra]);
    await levantar();
    await esperar(() => estado.usuarios.length === 2);
    expect(estado.sesion.rol).toBe("admin");
    expect(estado.usuarios).toEqual([admin, otra]);
    expect(peticiones.some(c => c.url === "/usuarios" && c.method === "get")).toBeTrue();
  });

  it("administrador recibe mensaje si falla la consulta de cuentas", async () => {
    resolver = c => c.url === "/auth/refresh"
      ? ok(c, { accessToken: "admin-token", usuario: { ...e.usuario, rol: "admin" } })
      : fallo(c, 403, { mensaje: "Consulta no autorizada" });
    await levantar();
    await esperar(() => estado.errorPersistencia === "Consulta no autorizada");
    expect(estado.usuarios).toEqual([]);
    expect(estado.sesion.rol).toBe("admin");
  });

  it("alta, edición y eliminación administrativa actualizan el listado", async () => {
    const admin = { ...e.usuario, rol: "admin" };
    const otra = { ...e.usuario, id: "u2", nombre: "Nueva cuenta" };
    const editada = { ...otra, nombre: "Cuenta editada" };
    resolver = c => {
      if (c.url === "/auth/refresh") return ok(c, { accessToken: "admin-token", usuario: admin });
      if (c.method === "get") return ok(c, [admin]);
      if (c.method === "post") return ok(c, otra);
      if (c.method === "put") return ok(c, editada);
      return ok(c, null);
    };
    await levantar();
    await esperar(() => estado.usuarios.length === 1);
    expect((await accion(() => estado.crear(otra, { desdeAdmin: true }))).ok).toBeTrue();
    expect(estado.usuarios).toEqual([admin, otra]);
    expect((await accion(() => estado.actualizar("u2", { nombre: editada.nombre }))).ok).toBeTrue();
    expect(estado.usuarios).toEqual([admin, editada]);
    expect(await accion(() => estado.eliminar("u2"))).toBeTrue();
    expect(estado.usuarios).toEqual([admin]);
    expect(estado.sesion).toEqual(admin);
  });

  it("actualizar la cuenta propia sin cambiar clave ni rol renueva la sesión", async () => {
    const editado = { ...e.usuario, nombre: "Nombre actualizado" };
    await levantar();
    resolver = c => ok(c, c.url === "/auth/refresh"
      ? { accessToken: "renovado", usuario: editado } : editado);
    expect((await accion(() => estado.actualizar("u1", { nombre: editado.nombre }))).ok).toBeTrue();
    expect(estado.sesion).toEqual(editado);
    expect(peticiones.filter(c => c.url === "/auth/refresh").length).toBe(2);
    expect(peticiones.some(c => c.url === "/auth/logout")).toBeFalse();
  });

  it("cambiar la clave de la cuenta propia cierra la sesión", async () => {
    await levantar();
    resolver = c => ok(c, c.url === "/usuarios/u1" ? e.usuario : null);
    expect((await accion(() => estado.actualizar("u1", { clave: "NuevaClave123!" }))).ok).toBeTrue();
    expect(estado.sesion).toBeNull();
    expect(estado.usuarios).toEqual([]);
    expect(peticiones.some(c => c.url === "/auth/logout")).toBeTrue();
  });

  it("cambiar el rol de la cuenta propia cierra la sesión", async () => {
    await levantar();
    resolver = c => ok(c, c.url === "/usuarios/u1" ? { ...e.usuario, rol: "vendedor" } : null);
    expect((await accion(() => estado.actualizar("u1", { rol: "vendedor" }))).ok).toBeTrue();
    expect(estado.sesion).toBeNull();
    expect(peticiones.some(c => c.url === "/auth/logout")).toBeTrue();
  });

  it("actualizar mi perfil utiliza PUT y renueva los datos de sesión", async () => {
    await levantar();
    const editado = { ...e.usuario, direccion: "Nueva dirección" };
    resolver = c => ok(c, c.url === "/auth/refresh"
      ? { accessToken: "perfil-renovado", usuario: editado } : editado);
    const resultado = await accion(() => estado.actualizarMiPerfil({ direccion: editado.direccion }));
    expect(resultado.ok).toBeTrue();
    expect(resultado.usuario).toEqual(editado);
    expect(estado.sesion).toEqual(editado);
    expect(peticiones.some(c => c.url === "/perfil" && c.method === "put")).toBeTrue();
    expect(peticiones.filter(c => c.url === "/auth/refresh").length).toBe(2);
  });

  it("actualizar mi perfil con nueva clave exige iniciar sesión nuevamente", async () => {
    await levantar();
    resolver = c => ok(c, c.url === "/perfil" ? e.usuario : null);
    expect((await accion(() => estado.actualizarMiPerfil({ clave: "NuevaClave123!" }))).ok).toBeTrue();
    expect(estado.sesion).toBeNull();
    expect(estado.usuarios).toEqual([]);
    expect(peticiones.some(c => c.url === "/auth/logout")).toBeTrue();
  });

  it("refresh rechazado deja el provider sin sesión y permite login posterior", async () => {
    resolver = c => c.url === "/auth/refresh"
      ? fallo(c, 401)
      : ok(c, { accessToken: "login-token", usuario: e.usuario });
    await levantar();
    expect(estado.sesion).toBeNull();
    expect(estado.cargando).toBeFalse();
    const resultado = await accion(() => estado.ingresar("persona@gmail.com", "Clave123!"));
    expect(resultado.ok).toBeTrue();
    expect(estado.sesion).toEqual(e.usuario);
    expect(peticiones.some(c => c.url === "/auth/login" && c.method === "post")).toBeTrue();
    resolver = c => ok(c, []);
    await api.get("/productos");
    expect(peticiones.at(-1).headers.Authorization).toBe("Bearer login-token");
  });

  it("eliminar una cuenta rechazada conserva los datos y comunica el error", async () => {
    await levantar();
    await esperar(() => estado.usuarios.length === 1);
    resolver = c => fallo(c, 403, { mensaje: "No se puede eliminar" });
    expect(await accion(() => estado.eliminar("u1"))).toBeFalse();
    expect(estado.usuarios).toEqual([e.usuario]);
    expect(estado.errorPersistencia).toBe("No se puede eliminar");
  });

  it("error de red sin respuesta HTTP devuelve errores de campo vacíos", async () => {
    await levantar();
    resolver = c => Promise.reject(Object.assign(new Error("Sin conexión"), {
      config: c, code: "ERR_NETWORK", request: {},
    }));
    const resultado = await accion(() => estado.crear({ nombre: "Prueba" }));
    expect(resultado.ok).toBeFalse();
    expect(resultado.errores).toEqual({});
    expect(resultado.mensaje).toContain("No se pudo conectar");
    expect(estado.errorPersistencia).toBe(resultado.mensaje);
  });

  it("ignora cambios de almacenamiento ajenos al cierre de sesión", async () => {
    await levantar();
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "otra-clave", newValue: "si" }));
      window.dispatchEvent(new StorageEvent("storage", { key: "ea3-sesion-cerrada", newValue: "no" }));
    });
    expect(estado.sesion).toEqual(e.usuario);
  });

  it("cierre de sesión en otra pestaña limpia la sesión y el token local", async () => {
    await levantar();
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "ea3-sesion-cerrada", newValue: "si" }));
    });
    expect(estado.sesion).toBeNull();
    expect(estado.usuarios).toEqual([]);
    expect(localStorage.getItem("ea3-sesion-cerrada")).toBe("si");
    await api.get("/productos");
    expect(peticiones.at(-1).headers.Authorization).toBeUndefined();
  });
});
