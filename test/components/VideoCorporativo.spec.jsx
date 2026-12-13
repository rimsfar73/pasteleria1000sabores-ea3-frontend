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
