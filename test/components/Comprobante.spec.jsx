import Pedidos from "../../src/pages/Pedidos";
import { api } from "../../src/services/api";
import { escenarioV6 } from "../helpers/montajeV6";

describe("K14 · Comprobante de compra", () => {
  let escenario;

  // Pedido de prueba con dos unidades y un descuento aplicado.
  const pedido = {
    id: "PED1",
    estado: "CONFIRMADO",
    fecha: "2026-12-13T10:00:00Z",
    nombreReceptor: "Cliente de prueba",
    correoReceptor: "prueba@example.com",
    direccion: "Avenida Principal",
    numero: "1234",
    comuna: "Melipilla",
    items: [
      {
        codigo: "TC001",
        nombre: "Torta de chocolate",
        cantidad: 2,
        precio: 45000,
        subtotal: 90000,
      },
    ],
    subtotal: 90000,
    descuento: 9000,
    totalNeto: 68067,
    totalIva: 12933,
    total: 81000,
  };

  beforeEach(() => {
    escenario = escenarioV6();
  });

  afterEach(async () => {
    await escenario.destruir();
  });

  // Simulamos el detalle que entrega la API sin crear pedidos reales.
  async function consultar(datos) {
    spyOn(api, "get").and.resolveTo({ data: datos });

    await escenario.montar(<Pedidos />, {
      ruta: "/pedidos/PED1",
      patron: "/pedidos/:id",
    });
  }

  async function abrir() {
    await consultar(pedido);
    await escenario.hacerClick(escenario.nodo.querySelector("button"));
    return escenario.nodo.querySelector(".comprobante");
  }

  it("presenta el pedido, el receptor y los productos", async () => {
    const vista = await abrir();
    expect(vista.textContent).toContain("PED1");
    expect(vista.textContent).toContain("Cliente de prueba");
    expect(vista.textContent).toContain("Avenida Principal 1234, Melipilla");
    expect(vista.textContent).toContain("sin validez tributaria");

    const fila = vista.querySelector("tbody tr");
    expect(fila.cells[0].textContent).toBe("Torta de chocolate");
    expect(fila.cells[1].textContent).toBe("2");
    expect(fila.cells[2].textContent).toBe("$45.000");
    expect(fila.cells[3].textContent).toBe("$90.000");
  });

  it("conserva los cinco importes informados por la API", async () => {
    const vista = await abrir();
    const importes = Array.from(vista.querySelectorAll("dd"), dato => dato.textContent);

    expect(importes).toEqual(["$90.000", "$9.000", "$68.067", "$12.933", "$81.000"]);
  });

  // La impresión y el regreso no deben consultar ni modificar la compra.
  it("permite imprimir y volver sin otra petición", async () => {
    spyOn(window, "print");
    const vista = await abrir();
    const [volver, imprimir] = vista.querySelectorAll("button");

    await escenario.hacerClick(imprimir);
    expect(window.print).toHaveBeenCalledTimes(1);

    await escenario.hacerClick(volver);
    expect(escenario.nodo.textContent).toContain("Detalle del pedido");
    expect(api.get).toHaveBeenCalledOnceWith("/pedidos/PED1");
  });

  // Si el pedido no es válido, no se debe ofrecer el comprobante.
  it("oculta el comprobante para pedidos pendientes", async () => {
    await consultar({ ...pedido, estado: "PENDIENTE" });
    expect(escenario.nodo.textContent).not.toContain("Ver comprobante");
  });

  it("impide imprimir cuando falta el precio unitario", async () => {
    await consultar({ ...pedido, items: [{ ...pedido.items[0], precio: null }] });
    expect(escenario.nodo.textContent).not.toContain("Ver comprobante");
  });

  it("impide imprimir si falta el IVA", async () => {
    await consultar({ ...pedido, totalIva: null });
    expect(escenario.nodo.textContent).not.toContain("Ver comprobante");
  });

  it("no muestra el pedido si el servidor rechaza el acceso", async () => {
    spyOn(api, "get").and.rejectWith({ response: { status: 403 } });
    await escenario.montar(<Pedidos />, {
      ruta: "/pedidos/PED1",
      patron: "/pedidos/:id",
    });

    expect(escenario.nodo.querySelector('[role="alert"]')).not.toBeNull();
    expect(escenario.nodo.textContent).not.toContain("Ver comprobante");
  });
});
