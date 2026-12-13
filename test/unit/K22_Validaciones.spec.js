import { validarUsuario, correoValido, runValido } from "../../src/utils/validarUsuario";
import { validarDatosProducto } from "../../src/utils/validarDatosProducto";
import { normalizarRegion, comunasDeRegion } from "../../src/data/regionesComunas";
import { usuarioMock } from "../mocks/usuarios";

describe("ETF K22.5 - Validaciones y casos limite", () => {

  it("valida RUN con digito verificador cero", () => {
    expect(runValido("1000020")).toBeTrue();
    expect(runValido("1000021")).toBeFalse();
  });

  it("valida RUN con K y espacios exteriores", () => {
    expect(runValido("100008K")).toBeTrue();
    expect(runValido(" 100008k ")).toBeTrue();
    expect(runValido("1000080")).toBeFalse();
  });

  it("rechaza registro sin campos obligatorios", () => {
    const r = validarUsuario({});
    expect(r.valido).toBeFalse();
    expect(Object.keys(r.errores).sort()).toEqual([
      "apellidos", "clave", "comuna", "confirmacion", "correo",
      "direccion", "nombre", "region", "run",
    ]);
    expect(r.usuario).toEqual({
      run: "", nombre: "", apellidos: "",
      direccion: "", correo: "", region: "", comuna: "",
    });
  });

  it("admite edicion sin contrasena", () => {
    const { clave: _clave, confirmacion: _confirmacion, ...datos } = usuarioMock;
    const r = validarUsuario(
      datos, [usuarioMock], usuarioMock.id,
      { exigirClave: false }
    );
    expect(r.valido).toBeTrue();
    expect(r.errores).toEqual({});
    expect(r.usuario.run).toBe(usuarioMock.run);
  });

  it("rechaza confirmacion de contrasena ausente", () => {
    const r = validarUsuario({
      ...usuarioMock, confirmacion: null
    });
    expect(r.valido).toBeFalse();
    expect(r.errores.confirmacion).toBeDefined();
    expect(r.errores.clave).toBeUndefined();
  });

  it("acepta longitudes maximas permitidas", () => {
    const r = validarUsuario({
      ...usuarioMock,
      nombre: "N".repeat(50),
      apellidos: "A".repeat(100),
      direccion: "D".repeat(300),
      clave: "Abcdef1234",
      confirmacion: "Abcdef1234",
    });
    expect(r.valido).toBeTrue();
    expect(r.errores).toEqual({});
  });

  it("valida longitud y dominios de correo", () => {
    const sufijo = "@gmail.com";
    expect(correoValido(
      "a".repeat(100 - sufijo.length) + sufijo
    )).toBeTrue();
    expect(correoValido(
      "a".repeat(101 - sufijo.length) + sufijo
    )).toBeFalse();
    expect(correoValido("persona@duoc.cl")).toBeTrue();
    expect(correoValido("persona@profesor.duoc.cl")).toBeTrue();
    expect(correoValido("persona@gmail.com.ejemplo.cl")).toBeFalse();
  });

  it("normaliza datos personales", () => {
    const r = validarUsuario({
      ...usuarioMock,
      run: " 100008k ",
      nombre: "  Persona  ",
      apellidos: "  Ejemplo  ",
      correo: "  PERSONA@DUOC.CL  ",
      direccion: "  Calle 123  ",
    });
    expect(r.valido).toBeTrue();
    expect(r.usuario).toEqual({
      run: "100008K",
      nombre: "Persona",
      apellidos: "Ejemplo",
      correo: "persona@duoc.cl",
      direccion: "Calle 123",
      region: usuarioMock.region,
      comuna: usuarioMock.comuna,
    });
  });

  it("rechaza productos con datos nulos", () => {
    const r = validarDatosProducto({
      nombre: null, categoria: null, precio: null
    });
    expect(r.valido).toBeFalse();
    expect(Object.keys(r.errores).sort()).toEqual([
      "categoria", "codigo", "descripcion",
      "nombre", "precio", "stock",
    ]);
    expect(r.producto.nombre).toBe("");
    expect(r.producto.categoria).toBe("");
  });

  it("controla regiones y comunas ausentes", () => {
    expect(normalizarRegion(null)).toBe("");
    expect(normalizarRegion(undefined)).toBe("");
    expect(comunasDeRegion(undefined)).toEqual([]);
    expect(comunasDeRegion(
      "Región Metropolitana de Santiago"
    )).toContain("Melipilla");
  });
});
