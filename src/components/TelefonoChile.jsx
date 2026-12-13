import { useState } from "react";
import { Col, Form, InputGroup, Row } from "react-bootstrap";

// En Chile el código de área y el número local suman nueve dígitos.
const areas = [
  "2", "32", "33", "34", "35", "41", "42", "43", "45",
  "51", "52", "53", "55", "57", "58", "61", "63", "64",
  "65", "67", "71", "72", "73", "75"
];

export default function TelefonoChile({ alCambiar }) {
  const [tipo, setTipo] = useState("celular");
  const [area, setArea] = useState("2");
  const [numero, setNumero] = useState("");
  const [error, setError] = useState("");

  const esFijo = tipo === "fijo";
  const prefijo = esFijo ? area : "9";
  const cantidad = 9 - prefijo.length;

  // Evitamos conservar el número anterior al cambiar de tipo o zona.
  function limpiar() {
    setNumero("");
    setError("");
    alCambiar("");
  }

  function actualizar(valor) {
    const limpio = valor.replace(/[\s().-]/g, "");
    let local = limpio;
    let codigo = prefijo;

    // Reconocemos números completos pegados con o sin el código de país.
    if (/^\+?56\d{9}$/.test(limpio)) {
      local = limpio.slice(-9);
    }

    if (/^\d{9}$/.test(local)) {
      codigo = ["9", ...areas].find(item => local.startsWith(item));
      if (codigo) {
        setTipo(codigo === "9" ? "celular" : "fijo");
        if (codigo !== "9") setArea(codigo);
        local = local.slice(codigo.length);
      }
    }

    // No recortamos números inválidos ni enviamos prefijos duplicados.
    if (!codigo || !/^\d*$/.test(local) || local.length > 9 - codigo.length) {
      setNumero(valor);
      setError("Revisa el prefijo y los dígitos del teléfono.");
      alCambiar("");
      return;
    }

    setNumero(local);
    setError("");
    const completo = local.length === 9 - codigo.length;
    alCambiar(completo ? "+56" + codigo + local : "");
  }

  return (
    <fieldset className="mb-3">
      <legend className="fs-6">Teléfono de contacto</legend>
      <Row className="g-2">
        {/* El teléfono fijo permite elegir su propio código de área. */}
        <Col xs={12} md={4}>
          <Form.Label htmlFor="tipo-telefono">Tipo de teléfono</Form.Label>
          <Form.Select
            id="tipo-telefono"
            value={tipo}
            onChange={evento => {
              setTipo(evento.target.value);
              limpiar();
            }}
          >
            <option value="celular">Celular</option>
            <option value="fijo">Fijo</option>
          </Form.Select>
        </Col>

        {esFijo && (
          <Col xs={12} md={3}>
            <Form.Label htmlFor="area-telefono">Código de área</Form.Label>
            <Form.Select
              id="area-telefono"
              value={area}
              onChange={evento => {
                setArea(evento.target.value);
                limpiar();
              }}
            >
              {areas.map(codigo => (
                <option key={codigo} value={codigo}>+56 {codigo}</option>
              ))}
            </Form.Select>
          </Col>
        )}

        {/* El usuario escribe únicamente los dígitos locales. */}
        <Col xs={12} md={esFijo ? 5 : 8}>
          <Form.Label htmlFor="checkout-telefono">Número de teléfono</Form.Label>
          <InputGroup>
            {!esFijo && <InputGroup.Text>+56 9</InputGroup.Text>}
            <Form.Control
              id="checkout-telefono"
              name="telefono"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={numero}
              pattern={"[0-9]{" + cantidad + "}"}
              required
              placeholder={cantidad + " dígitos"}
              aria-describedby="ayuda-telefono"
              aria-invalid={Boolean(error)}
              isInvalid={Boolean(error)}
              onChange={evento => actualizar(evento.target.value)}
              // Avisamos al salir del campo si faltan dígitos.
              onBlur={() => {
                if (numero && !error && numero.length < cantidad) {
                  setError("Ingresa " + cantidad + " dígitos después del prefijo.");
                }
              }}
              onInvalid={evento => {
                evento.preventDefault();
                evento.target.focus();
                setError("Ingresa " + cantidad + " dígitos después del prefijo.");
              }}
            />
          </InputGroup>
        </Col>
      </Row>
      <div id="ayuda-telefono" aria-live="polite" className={error ? "text-danger" : "form-text"}>
        {error || "Puedes pegar el número chileno completo con +56."}
      </div>
    </fieldset>
  );
}
