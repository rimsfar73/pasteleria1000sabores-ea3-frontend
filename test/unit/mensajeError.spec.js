
import { mensajeError } from "../../src/services/api";

describe("ETF K19 - Clasificacion de errores Axios", () => {

  const casosHttp = [
    [400, "datos inválidos"],
    [401, "No se pudo autenticar"],
    [403, "No tienes permisos"],
    [404, "no existe"],
    [409, "conflicto"],
    [422, "No se pudo procesar"],
    [429, "Demasiadas solicitudes"],
    [500, "error interno"],
    [503, "no está disponible"],
  ];

  casosHttp.forEach(([status, esperado]) => {
    it(`clasifica respuesta HTTP ${status}`, () => {
      const error = {
        response: {
          status,
          data: {},
        },
      };

      expect(mensajeError(error)).toContain(esperado);
    });
  });

  it("prioriza el mensaje funcional del backend", () => {
    const error = {
      response: {
        status: 409,
        data: {
          mensaje: "Stock insuficiente para el pedido.",
        },
      },
    };

    expect(mensajeError(error))
      .toBe("Stock insuficiente para el pedido.");
  });

  it("utiliza el estado HTTP si el mensaje esta en blanco", () => {
    const error = {
      response: {
        status: 400,
        data: { mensaje: "   " },
      },
    };

    expect(mensajeError(error))
      .toContain("datos inválidos");
  });

  it("ignora mensajes del backend que no sean texto", () => {
    const error = {
      response: {
        status: 500,
        data: {
          mensaje: { detalle: "Error interno" },
        },
      },
    };

    expect(mensajeError(error))
      .toContain("error interno");
  });

  it("maneja una respuesta HTTP sin cuerpo", () => {
    const error = {
      response: {
        status: 403,
      },
    };

    expect(mensajeError(error))
      .toContain("No tienes permisos");
  });

  it("maneja estados HTTP no contemplados", () => {
    const error = {
      response: {
        status: 502,
        data: {},
      },
    };

    expect(mensajeError(error))
      .toBe("El servidor respondió con un error. Intenta nuevamente.");
  });

  it("prioriza una respuesta HTTP sobre el objeto request", () => {
    const error = {
      request: {},
      response: {
        status: 404,
        data: {},
      },
    };

    expect(mensajeError(error))
      .toBe("El recurso solicitado no existe.");
  });

  it("maneja timeout ECONNABORTED", () => {
    const error = {
      code: "ECONNABORTED",
      request: {},
    };

    expect(mensajeError(error))
      .toBe("El servidor demoró demasiado. Intenta nuevamente.");
  });

  it("maneja timeout ETIMEDOUT", () => {
    const error = {
      code: "ETIMEDOUT",
      request: {},
    };

    expect(mensajeError(error))
      .toBe("El servidor demoró demasiado. Intenta nuevamente.");
  });

  it("distingue solicitud enviada sin respuesta", () => {
    const error = {
      request: {},
    };

    expect(mensajeError(error))
      .toContain("No se pudo conectar");
  });

  it("reconoce ERR_NETWORK sin objeto request", () => {
    const error = {
      code: "ERR_NETWORK",
    };

    expect(mensajeError(error))
      .toContain("No se pudo conectar");
  });

  it("distingue errores locales de configuracion", () => {
    const error = new Error("Invalid URL");

    expect(mensajeError(error))
      .toBe("No se pudo preparar la solicitud. Intenta nuevamente.");
  });

  it("maneja errores nulos o indefinidos", () => {
    expect(mensajeError(null))
      .toBe("No se pudo preparar la solicitud. Intenta nuevamente.");

    expect(mensajeError(undefined))
      .toBe("No se pudo preparar la solicitud. Intenta nuevamente.");
  });
});
