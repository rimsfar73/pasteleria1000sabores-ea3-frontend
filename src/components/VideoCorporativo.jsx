import "./VideoCorporativo.css";

// El video se reproduce en la página cuando el visitante pulsa reproducir.
export default function VideoCorporativo() {
  return (
    <section className="video-corporativo" aria-labelledby="titulo-video">
      <h2 id="titulo-video">Siempre hay algo que celebrar</h2>
      <p>¿Hace falta un cumpleaños para compartir una torta?</p>

      {/* Los controles del navegador permiten pausar, ajustar el volumen y ampliar. */}
      <video
        aria-labelledby="titulo-video"
        controls
        playsInline
        preload="none"
        poster="/videos/portada-pasteleria.jpg"
        width="1280"
        height="720"
      >
        <source src="/videos/pasteleria-mil-sabores.mp4" type="video/mp4" />

        {/* Los subtítulos incluyen las voces y los sonidos de la escena. */}
        <track
          kind="captions"
          src="/videos/pasteleria-mil-sabores.vtt"
          srcLang="es"
          label="Español"
          default
        />

        Tu navegador no admite video HTML5.
        <a href="/videos/pasteleria-mil-sabores.mp4">Abrir video en MP4</a>
      </video>
    </section>
  );
}
