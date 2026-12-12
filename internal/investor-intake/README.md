# IRI-01 — Investor Relations Infrastructure (sandbox interno)

## Alcance y decisiones
Implementación de referencia ejecutable en Node 22 y SQLite en memoria, sin dependencias nuevas. No existe endpoint, formulario activo, correo enviado, fichero de datos persistente ni conexión con producción. Solo usar fixtures sintéticos; se exige dominio .invalid para correo (esto no garantiza que los otros campos sean ficticios). La política de consentimiento es un identificador de pruebas, no una política jurídica válida. La capacidad de revisión es un objeto local, no autenticación de producción. El módulo es privado y queda fuera de dist. No usar datos reales en este entorno.

## Flujo
Consulta validada → recibo transaccional → outbox de identificador (sin envío) → revisión → conversación → cierre. Se admite cierre desde cualquier estado previo. Reintento con misma clave y carga normalizada devuelve el mismo recibo; distinta carga con la misma clave falla. No se deduplican consultas diferentes por persona. El control de revisión exige la capacidad de la instancia y revisión esperada. El registro de eventos no replica el mensaje ni correo. La eliminación en memoria hace cascada a eventos y outbox; no certifica borrado físico de producción.

## Ejecución
`node --test tests/investor-intake-01.test.mjs`
`npm test` para integrar con controles existentes (requiere preparación habitual del sitio).

## Puerta de activación, no superada
- Acreditar identidad jurídica, responsable del tratamiento y autorización.
- Aprobar privacidad, finalidad, retención y procedimientos de derechos.
- Verificar destinatario corporativo; implementar autenticación real, roles, almacenamiento aislado cifrado, copias y recuperación.
- Implementar HTTP seguro, límites de solicitud, protección antiabuso, CSRF/origen según arquitectura, idempotencia durable y notificación con reintentos y reconciliación.
- Probar persistencia, recuperación, concurrencia real, disponibilidad, abuso, entrega efectiva, control de acceso y exposición de datos.
- Aprobar expediente de inversión y acceso privado por separado. No recibir capital, pagos o suscripciones en este canal.
- Exigir revisión de seguridad, pruebas extremo a extremo y autorización expresa antes de publicar un formulario. Ningún cambio en DNS, credenciales, workflows o portal público en IRI-01.
