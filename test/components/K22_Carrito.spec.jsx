import { act } from "react";
import { createRoot } from "react-dom/client";
import Carrito from "../../src/components/Carrito";

// Complementa Carrito.spec.jsx sin reemplazar sus pruebas originales.
describe("ETF K22 · cupones, disponibilidad y acciones del carrito", () => {
  let nodo;
  let raiz;
  let props;

  const producto = {
    codigo: "PRUEBA01",
    nombre: "Torta de prueba",
    precio: 10000,
    imagen: "/img/tc001.jpg",
    cantidad: 2,
  };
  const catalogo = [{ ...producto, disponible: true, stock: 3 }];

  beforeEach(() => {
    nodo = document.createElement("div");
    document.body.appendChild(nodo);
    raiz = createRoot(nodo);
    props = {
      productos: catalogo,
      mostrar: true,
      cerrar: jasmine.createSpy("cerrar"),
      irAlCheckout: jasmine.createSpy("irAlCheckout"),
      carrito: [producto],
      subtotal: 20000,
      total: 20000,
      aplicarCupon: jasmine.createSpy("aplicarCupon"),
      quitarCupon: jasmine.createSpy("quitarCupon"),
      actualizarCantidad: jasmine.createSpy("actualizarCantidad"),
      quitarDelCarrito: jasmine.createSpy("quitarDelCarrito"),
      vaciarCarrito: jasmine.createSpy("vaciarCarrito"),
    };
  });

  afterEach(async () => {
    await act(async () => raiz.unmount());
    nodo.remove();
  });

  async function montar(cambios = {}) {
    props = { ...props, ...cambios };
    await act(async () => raiz.render(<Carrito {...props} />));
    const panel = document.querySelector(".carrito-panel");
    if (!panel) throw new Error("No se renderizó el panel del carrito");
    return panel;
  }

  function boton(panel, texto) {
    const control = [...panel.querySelectorAll("button")].find(
      elemento => elemento.textContent.trim() === texto,
    );
    if (!control) throw new Error(`No se encontró el botón: ${texto}`);
    return control;
  }

  async function escribir(panel, valor) {
    const campo = panel.querySelector("#codigo-cupon");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
        .set.call(campo, valor);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
      campo.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(campo.value).toBe(valor);
  }

  async function enviar(panel) {
    await act(async () => {
      panel.querySelector("form").dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
  }

  async function click(control) {
    await act(async () => control.click());
  }

  it("informa un error de persistencia sin ocultar el carrito", async () => {
    const panel = await montar({ errorGuardado: "No se pudo guardar el carrito" });
    expect(panel.querySelector('[role="alert"]').textContent)
      .toContain("No se pudo guardar el carrito");
    expect(panel.querySelector(".carrito-lista")).not.toBeNull();
  });

  it("rechaza el envío de un cupón vacío o compuesto por espacios", async () => {
    const panel = await montar();
    expect(boton(panel, "Aplicar cupón").disabled).toBeTrue();
    await escribir(panel, "   ");
    expect(boton(panel, "Aplicar cupón").disabled).toBeTrue();
    await enviar(panel);
    expect(props.aplicarCupon).not.toHaveBeenCalled();
  });

  it("envía el código ingresado al validador cuando existe stock", async () => {
    const panel = await montar();
    await escribir(panel, "PASTEL10");
    expect(boton(panel, "Aplicar cupón").disabled).toBeFalse();
    await enviar(panel);
    expect(props.aplicarCupon).toHaveBeenCalledOnceWith("PASTEL10");
  });

  it("prioriza el resultado vigente del cupón y muestra el descuento", async () => {
    const panel = await montar({
      codigoCupon: "PASTEL10",
      mensajeCupon: "Mensaje anterior",
      resultadoCupon: { valido: true, mensaje: "Cupón vigente", descuento: 2000 },
      descuento: 2000,
      total: 18000,
    });
    expect(panel.querySelector("#codigo-cupon").disabled).toBeTrue();
    expect(panel.textContent).toContain("Cupón seleccionado:");
    expect(panel.textContent).toContain("PASTEL10");
    expect(panel.textContent).not.toContain("Mensaje anterior");
    expect(panel.querySelector(".carrito-cupon .text-success").textContent)
      .toContain("Cupón vigente");
    expect(panel.querySelector(".carrito-totales .text-success").textContent)
      .toContain("$2.000");
    expect(panel.querySelector(".carrito-total").textContent).toContain("$18.000");
  });

  it("impide enviar otro cupón mientras existe uno seleccionado", async () => {
    let panel = await montar();
    await escribir(panel, "OTRO10");
    panel = await montar({ codigoCupon: "PASTEL10" });
    expect(panel.querySelector("#codigo-cupon").disabled).toBeTrue();
    await enviar(panel);
    expect(props.aplicarCupon).not.toHaveBeenCalled();
  });

  it("solicita quitar el cupón y limpia el campo de entrada", async () => {
    let panel = await montar();
    await escribir(panel, "PASTEL10");
    panel = await montar({ codigoCupon: "PASTEL10" });
    await click(boton(panel, "Quitar cupón"));
    expect(props.quitarCupon).toHaveBeenCalledTimes(1);
    panel = await montar({ codigoCupon: "" });
    expect(panel.querySelector("#codigo-cupon").value).toBe("");
    expect(boton(panel, "Aplicar cupón").disabled).toBeTrue();
  });

  it("muestra el motivo de rechazo de un cupón seleccionado", async () => {
    const panel = await montar({
      codigoCupon: "PASTEL10",
      resultadoCupon: { valido: false, mensaje: "Monto mínimo insuficiente" },
      mensajeCupon: "Mensaje anterior",
    });
    expect(panel.querySelector(".carrito-cupon .text-danger").textContent)
      .toContain("Monto mínimo insuficiente");
    expect(panel.textContent).not.toContain("Mensaje anterior");
    expect(panel.querySelector(".carrito-totales .text-success")).toBeNull();
  });

  it("muestra el mensaje de rechazo cuando no existe resultado vigente", async () => {
    const panel = await montar({ mensajeCupon: "Cupón inexistente" });
    expect(panel.querySelector(".carrito-cupon .text-danger").textContent)
      .toContain("Cupón inexistente");
  });

  it("bloquea cupón y checkout si un producto pierde disponibilidad", async () => {
    const panel = await montar({ productos: [{ ...catalogo[0], disponible: false }] });
    await escribir(panel, "PASTEL10");
    const aplicar = boton(panel, "Aplicar cupón");
    const finalizar = boton(panel, "Finalizar compra");
    expect(aplicar.disabled).toBeTrue();
    expect(finalizar.disabled).toBeTrue();
    expect(panel.querySelector('[role="alert"]').textContent)
      .toContain("Hay productos con stock insuficiente");
    await click(aplicar);
    await click(finalizar);
    expect(props.aplicarCupon).not.toHaveBeenCalled();
    expect(props.irAlCheckout).not.toHaveBeenCalled();
  });

  it("bloquea checkout cuando no existe catálogo para confirmar stock", async () => {
    const panel = await montar({ productos: undefined });
    expect(boton(panel, "Finalizar compra").disabled).toBeTrue();
    expect(panel.textContent).toContain("falta confirmar el stock");
  });

  it("permite finalizar la compra o seguir comprando con stock válido", async () => {
    const panel = await montar();
    expect(boton(panel, "Finalizar compra").disabled).toBeFalse();
    await click(boton(panel, "Finalizar compra"));
    await click(boton(panel, "Seguir comprando"));
    expect(props.irAlCheckout).toHaveBeenCalledTimes(1);
    expect(props.cerrar).toHaveBeenCalledTimes(1);
  });

  it("limpia el código ingresado al solicitar vaciar el carrito", async () => {
    const panel = await montar();
    await escribir(panel, "PASTEL10");
    await click(boton(panel, "Vaciar carrito"));
    expect(props.vaciarCarrito).toHaveBeenCalledTimes(1);
    expect(panel.querySelector("#codigo-cupon").value).toBe("");
    expect(boton(panel, "Aplicar cupón").disabled).toBeTrue();
  });
});
