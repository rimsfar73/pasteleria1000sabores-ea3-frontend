import Nosotros from "../../src/pages/Nosotros";
import { escenarioV6 } from "../helpers/montajeV6";

describe("K16 · Video de Nosotros", () => {
  let escenario;
  let video;

  // Montamos la página completa para comprobar que el video está integrado.
  beforeEach(async () => {
    escenario = escenarioV6();
    await escenario.montar(<Nosotros />);
    video = escenario.nodo.querySelector("video");
  });

  afterEach(async () => {
    await escenario.destruir();
  });

  it("ofrece controles y espera a que el visitante inicie la reproducción", () => {
    expect(video.controls).toBeTrue();
    expect(video.autoplay).toBeFalse();
    expect(video.playsInline).toBeTrue();
    expect(video.preload).toBe("none");
    expect(video.getAttribute("poster")).toBe("/videos/portada-pasteleria.jpg");

    const fuente = video.querySelector('source[type="video/mp4"]');
    expect(fuente.getAttribute("src")).toBe("/videos/pasteleria-mil-sabores.mp4");
  });

  it("identifica el video por su título y ofrece subtítulos en español", () => {
    const titulo = escenario.nodo.querySelector(".video-corporativo h2");
    expect(video.getAttribute("aria-labelledby")).toBe(titulo.id);

    const pista = video.querySelector('track[kind="captions"]');
    expect(pista.srclang).toBe("es");
    expect(pista.default).toBeTrue();
    expect(pista.getAttribute("src")).toBe("/videos/pasteleria-mil-sabores.vtt");
  });
});

// Estas pruebas comprueban las rutas públicas que utiliza el navegador.
// Con HEAD verificamos el archivo sin descargar el video completo.
describe("K16 · Recursos locales en Karma", () => {
  it("sirve las imágenes del catálogo", async () => {
    const imagen = await fetch("/img/tc001.jpg", { method: "HEAD" });

    expect(imagen.status).toBe(200);
    expect(imagen.headers.get("Content-Type")).toContain("image/jpeg");
  });

  it("sirve el video y su portada", async () => {
    const video = await fetch("/videos/pasteleria-mil-sabores.mp4", {
      method: "HEAD",
    });
    const portada = await fetch("/videos/portada-pasteleria.jpg", {
      method: "HEAD",
    });

    expect(video.status).toBe(200);
    expect(video.headers.get("Content-Type")).toContain("video/mp4");
    expect(portada.status).toBe(200);
    expect(portada.headers.get("Content-Type")).toContain("image/jpeg");
  });

  it("entrega subtítulos en formato WebVTT", async () => {
    const respuesta = await fetch("/videos/pasteleria-mil-sabores.vtt");
    const texto = await respuesta.text();

    expect(respuesta.status).toBe(200);
    expect(texto.startsWith("WEBVTT")).toBeTrue();
  });
});
