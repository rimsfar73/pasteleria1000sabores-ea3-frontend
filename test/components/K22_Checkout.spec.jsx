import { act } from "react";
import Checkout from "../../src/pages/Checkout";
import { api } from "../../src/services/api";
import { escenarioV6 } from "../helpers/montajeV6";

// Se prueba el componente real; se simula únicamente el límite HTTP.
describe("ETF K22.4 · checkout, cotización y recuperación de errores", () => {
  let e, post, vaciar, actualizar;
  const articulo = { codigo: "T1", nombre: "Torta", precio: 10000, cantidad: 1 };
  const cotizacion = { subtotal: 10000, descuento: 0, totalNeto: 8403, totalIva: 1597, total: 10000 };
  const pedido = { ...cotizacion, id: "pedido-k22" };
  const fallo = (status, mensaje) => Object.assign(new Error(mensaje), {
    response: { status, data: { mensaje } },
  });
  const botonConfirmar = () => [...e.nodo.querySelectorAll("button")]
    .find(b => b.textContent.trim() === "Confirmar pedido");
  const campo = nombre => e.nodo.querySelector(`[name="${nombre}"]`);
  const enviar = () => e.enviar(e.nodo.querySelector("form"));
  const confirmar = () => e.hacerClick(botonConfirmar());
  const pantalla = (props = {}) => <Checkout sesion={e.usuario} carrito={[articulo]}
    vaciarCarrito={vaciar} actualizarProductos={actualizar} {...props} />;

  beforeEach(() => {
    e = escenarioV6();
    vaciar = jasmine.createSpy("vaciarCarrito");
    actualizar = jasmine.createSpy("actualizarProductos").and.resolveTo();
    post = spyOn(api, "post").and.callFake(async url => ({
      data: url === "/pedidos/cotizar" ? cotizacion : pedido,
    }));
  });
  afterEach(async () => { await e.destruir(); });

  // Comprobamos el número normalizado que recibe Spring Boot.
  it("acepta celulares y teléfonos fijos sin duplicar el prefijo", async () => {
    await e.montar(pantalla());
    const telefono = campo("telefono");

    for (const [entrada, esperado] of [
      ["12345678", "+56912345678"],
      ["+56 9 1234 5678", "+56912345678"],
      ["+56 2 2345 6789", "+56223456789"],
      ["32 234 5678", "+56322345678"]
    ]) {
      await e.escribir(telefono, entrada);
      await enviar();
      expect(post.calls.mostRecent().args[1].telefono).toBe(esperado);
    }
  });

  it("invalida la cotización al cambiar de tipo o código de área", async () => {
    await e.montar(pantalla());
    const numero = campo("telefono");
    await e.escribir(numero, "12345678");
    await enviar();
    expect(botonConfirmar()).toBeDefined();

    await e.escribir(e.nodo.querySelector("#tipo-telefono"), "fijo");
    expect(botonConfirmar()).toBeUndefined();
    await e.escribir(e.nodo.querySelector("#area-telefono"), "32");

    // checkValidity dispara onInvalid. Esperamos a que React muestre el error.
    await e.escribir(numero, "123");
    await act(async () => {
      expect(numero.checkValidity()).toBeFalse();
    });

    const ayuda = e.nodo.querySelector("#ayuda-telefono");
    expect(ayuda.textContent).toContain("Ingresa 7 dígitos");
    expect(numero.getAttribute("aria-invalid")).toBe("true");

    // El texto no numérico también debe impedir la cotización.
    await e.escribir(numero, "abc");
    await act(async () => {
      expect(numero.checkValidity()).toBeFalse();
    });

    // Al corregir el número se recupera el estado válido.
    await e.escribir(numero, "2345678");
    expect(numero.validity.valid).toBeTrue();
    expect(numero.getAttribute("aria-invalid")).toBe("false");
    expect(ayuda.textContent).toContain("Puedes pegar");
    await enviar();
    expect(post.calls.mostRecent().args[1].telefono).toBe("+56322345678");
  });

  it("distingue ambos pagos y muestra el cero sin signo negativo", async () => {
    await e.montar(pantalla());
    expect(e.nodo.textContent).toContain("se registrará el pedido");
    await enviar();
    expect(e.nodo.textContent).toContain("Descuento: $0");

    await e.escribir(campo("resultadoPago"), "RECHAZADO");
    expect(e.nodo.textContent).toContain("sin crear un pedido");
    expect(e.nodo.textContent).not.toContain("se registrará el pedido");
    post.and.resolveTo({ data: { ...cotizacion, descuento: 1000 } });
    await enviar();
    expect(e.nodo.textContent).toContain("Descuento: −$1.000");
  });
  it("muestra carrito vacío y enlace al catálogo con las propiedades por defecto", async () => {
    await e.montar(<Checkout />);
    expect(e.nodo.textContent).toContain("Tu carrito está vacío");
    expect(e.nodo.querySelector('a[href="/productos"]')).not.toBeNull();
    expect(e.nodo.querySelector("form")).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("inicializa datos ausentes y bloquea comuna hasta seleccionar región", async () => {
    await e.montar(<Checkout carrito={[articulo]} />);
    for (const nombre of ["nombre", "correo", "direccion", "region", "comuna"]) {
      expect(campo(nombre).value).toBe("");
    }
    expect(campo("comuna").disabled).toBeTrue();
    await e.escribir(campo("region"), "Valparaíso");
    expect(campo("comuna").disabled).toBeFalse();
    expect([...campo("comuna").options].some(o => o.value === "Valparaíso")).toBeTrue();
  });

  it("limpia la comuna anterior y obliga a recotizar cuando cambia la región", async () => {
    await e.montar(pantalla());
    await enviar();
    expect(botonConfirmar()).toBeDefined();
    await e.escribir(campo("region"), "Valparaíso");
    expect(campo("comuna").value).toBe("");
    expect(botonConfirmar()).toBeUndefined();
    await e.escribir(campo("comuna"), "Valparaíso");
    await enviar();
    expect(post.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({
      region: "Valparaíso", comuna: "Valparaíso",
    }));
  });

  it("no ofrece comunas para una región desconocida", async () => {
    await e.montar(pantalla({ sesion: { ...e.usuario, region: "Desconocida", comuna: "" } }));
    expect(campo("comuna").options.length).toBe(1);
    expect(campo("comuna").value).toBe("");
  });

  it("advierte sobre DUOC15 solamente si falta certificación", async () => {
    await e.montar(pantalla({ codigoCupon: "DUOC15", sesion: { ...e.usuario, estudianteDuoc: false } }));
    expect(e.nodo.textContent).toContain("El cupón DUOC requiere validación previa");
    await e.montar(pantalla({ codigoCupon: "DUOC15", sesion: { ...e.usuario, estudianteDuoc: true } }));
    expect(e.nodo.textContent).not.toContain("El cupón DUOC requiere validación previa");
  });

  it("rechaza cotización fallida y permite corregir datos y consultar nuevamente", async () => {
    post.and.rejectWith(fallo(400, "Dirección inválida"));
    await e.montar(pantalla());
    await enviar();
    expect(e.nodo.textContent).toContain("Dirección inválida");
    expect(botonConfirmar()).toBeUndefined();
    expect(vaciar).not.toHaveBeenCalled();
    await e.escribir(campo("direccion"), "  Calle Nueva 123  ");
    expect(e.nodo.textContent).not.toContain("Dirección inválida");
    post.and.resolveTo({ data: cotizacion });
    await enviar();
    expect(post.calls.mostRecent().args[1].direccion).toBe("Calle Nueva 123");
    expect(botonConfirmar()).toBeDefined();
  });

  it("impide solicitudes de cotización duplicadas mientras espera al servidor", async () => {
    let resolver;
    const pendiente = new Promise(resolve => { resolver = resolve; });
    post.and.returnValue(pendiente);
    await e.montar(pantalla());
    const form = e.nodo.querySelector("form");
    await act(async () => {
      for (let i = 0; i < 2; i++) form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(e.nodo.querySelector('button[type="submit"]').disabled).toBeTrue();
    await act(async () => { resolver({ data: cotizacion }); await pendiente; });
    expect(e.nodo.querySelector('button[type="submit"]').disabled).toBeFalse();
    expect(botonConfirmar()).toBeDefined();
  });

  it("conserva el pedido confirmado aunque falle el refresco del catálogo", async () => {
    actualizar.and.rejectWith(new Error("Catálogo no disponible"));
    await e.montar(pantalla());
    await enviar();
    await confirmar();
    expect(vaciar).toHaveBeenCalledTimes(1);
    expect(actualizar).toHaveBeenCalledTimes(1);
    expect(e.nodo.textContent).toContain("Pedido confirmado");
    expect(e.nodo.querySelector('a[href="/pedidos/pedido-k22"]')).not.toBeNull();
  });

  it("conserva el carrito y el error original si también falla el refresco", async () => {
    actualizar.and.rejectWith(new Error("Catálogo no disponible"));
    post.and.callFake(async url => {
      if (url === "/pedidos/cotizar") return { data: cotizacion };
      throw fallo(503, "Confirmación temporalmente no disponible");
    });
    await e.montar(pantalla());
    await enviar();
    await confirmar();
    expect(vaciar).not.toHaveBeenCalled();
    expect(actualizar).toHaveBeenCalledTimes(1);
    expect(e.nodo.textContent).toContain("Confirmación temporalmente no disponible");
    expect(botonConfirmar()).toBeDefined();
  });

  it("un conflicto 409 exige nueva cotización y genera una nueva clave idempotente", async () => {
    let intentos = 0;
    post.and.callFake(async url => {
      if (url === "/pedidos/cotizar") return { data: cotizacion };
      if (++intentos === 1) throw fallo(409, "Stock actualizado");
      return { data: pedido };
    });
    await e.montar(pantalla());
    await enviar();
    await confirmar();
    expect(vaciar).not.toHaveBeenCalled();
    expect(botonConfirmar()).toBeUndefined();
    expect(e.nodo.textContent).toContain("Stock actualizado");
    await enviar();
    await confirmar();
    const compras = post.calls.allArgs().filter(args => args[0] === "/pedidos");
    expect(compras.length).toBe(2);
    expect(compras[0][2].headers["Idempotency-Key"]).toBeTruthy();
    expect(compras[1][2].headers["Idempotency-Key"]).toBeTruthy();
    expect(compras[0][2].headers["Idempotency-Key"]).not.toBe(compras[1][2].headers["Idempotency-Key"]);
    expect(vaciar).toHaveBeenCalledTimes(1);
  });
  // Se comprueba la validez nativa que revisa el navegador antes de cotizar.
  it("detecta espacios en la entrega y avisa si el celular está incompleto", async () => {
    await e.montar(pantalla());
    for (const nombre of ["direccion", "numero"]) {
      await e.escribir(campo(nombre), "   ");
      expect(campo(nombre).validity.patternMismatch).toBeTrue();
    }
    const telefono = campo("telefono");
    await e.escribir(telefono, "123");
    await act(async () => {
      telefono.focus();
      telefono.blur();
    });
    expect(telefono.getAttribute("aria-invalid")).toBe("true");
    await e.escribir(telefono, "12345678");
    expect(telefono.getAttribute("aria-invalid")).toBe("false");
    expect(post).not.toHaveBeenCalled();
  });
});
