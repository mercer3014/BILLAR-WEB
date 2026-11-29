# Investigación: caja y arqueo en Bolivia

> Fuente: Grok 4.7 (xAI), 2026-11-28, a pedido del orquestador. Revisado por Claude. Verificar denominaciones en bcb.gob.bo y la normativa SIN vigente con un contador antes de producción.

La caja no es un cuaderno de “lo que entró”. Es una cuenta de efectivo con responsable, turno y evidencia. Lo fiscal (SIN) va aparte del ticket interno. Donde la norma, el banco o el contrato cambien, lo marco; no invento plazos, códigos ni comisiones.

Moneda de trabajo: **BOB (Bs)**, zona `America/La_Paz` (UTC−4, sin horario de verano). Importes en `NUMERIC`, nunca en flotante. La UI puede mostrar `1.234,50`; en base guarda `1234.50`.

Verifica en [bcb.gob.bo](https://www.bcb.gob.bo) la circular vigente antes de dejar fijas las denominaciones. Hoy, para un conteo práctico de curso legal, usa:

| Tipo | Cortes |
|---|---|
| Billetes | 10, 20, 50, 100 y 200 Bs |
| Monedas | 10, 20 y 50 centavos; 1, 2 y 5 Bs |

No hay moneda de 1 ni de 5 centavos en circulación normal. No mezcles series viejas como si fueran otro valor: el conteo es por **valor**, no por familia de billete. Billetes deteriorados cuéntalos al mismo valor y márcalos aparte si el banco los rechaza. Si algún día aceptas USD, es otra bolsa, otro conteo y otro tipo de cambio; no lo sumes al esperado en Bs. La factura, cuando exista, casi seguro seguirá en bolivianos: confírmalo con tu contador.

En Santa Cruz la práctica real de muchos billares es otra: QR estático, la app del banco en el celular del encargado, confirmación a ojo, un solo fondo y cierre “contado menos sencillo”. Eso funciona hasta el primer faltante o la primera fiscalización. Un POS serio separa personas, cajones y rieles de pago.

---

## 1. Apertura de caja

### Qué es cada cosa

No uses “caja”, “turno” y “jornada” como sinónimos.

| Concepto | Significado |
|---|---|
| **Sucursal** | Local. El efectivo no se mezcla entre sucursales. |
| **Caja** | Punto físico: gaveta + terminal + usuario. Una sucursal puede tener barra, mesas y caja fuerte. |
| **Jornada** | Día contable del local. No es la fecha del reloj. |
| **Turno** | Tramo con un cajero responsable sobre una caja, dentro de una jornada. |
| **Fondo / sencillo** | Efectivo inicial para dar cambio. No es una venta. |

Relación:

`sucursal 1—N caja 1—N turno_caja N—1 jornada`

En cada momento: **un solo turno abierto por caja**. Un cajero no debería tener dos turnos abiertos. La jornada de la sucursal puede seguir abierta aunque una caja cierre.

### Datos que se registran al abrir

- Sucursal, caja, cajero (usuario, no un login compartido), supervisor si autoriza.
- Fecha-hora real y **fecha de jornada** (se asigna; no se calcula luego con `CURRENT_DATE`).
- Fondo estándar configurado (ej. Bs 300) y fondo **contado**.
- Conteo por denominación. El total del conteo debe cuadrar con el fondo declarado; si no, no abre.
- Origen del fondo: se dejó anoche en gaveta, sale de caja fuerte, o lo trae el dueño.
- Dispositivo / navegador, observación, foto opcional del conteo.

El sencillo es un **traspaso**, no un ingreso de ventas: sale de caja fuerte (o queda como saldo heredado del turno anterior) y entra a la gaveta.

### Quién autoriza

- Apertura normal, fondo igual al estándar, cajero con permiso `caja.abrir`: se registra solo. Queda constancia igual.
- Fondo distinto, caja que no cerró anoche, apertura fuera de horario o reapertura: supervisor o dueño con otro usuario (`caja.autorizar_fondo`).
- Compartir el usuario “admin” entre cajeros anula la bitácora. Aunque el dueño haga de todo, que sean dos usuarios.

### Medianoche

Un billar que abre el martes 18:00 y cierra el miércoles 03:30 es **una jornada**, fecha contable martes, si así la definiste al abrir.

Regla recomendada:

- La jornada nace con `fecha_jornada` y una `hora_corte` (ej. 06:00).
- Toda venta del turno hereda esa `fecha_jornada`, aunque el reloj ya sea miércoles.
- Los reportes del “día” filtran por `fecha_jornada`, no por la fecha calendario del timestamp.
- El timestamp se guarda siempre con zona. No uses hora del navegador como fuente de verdad.
- No partas el turno solo porque pasó las 00:00. El corte contable es el cierre de jornada, no la medianoche.
- Si el local no cerró y ya pasó la `hora_corte`, no abras otra jornada en silencio: alerta y que un supervisor decida si sigue la misma o abre la siguiente. Dos jornadas abiertas en la misma sucursal es un error de diseño.

---

## 2. Durante el turno

Cada peso que entra o sale de la gaveta es un **movimiento inmutable**. No se edita: se anula con contra-movimiento y motivo.

### Qué afecta el efectivo y qué no

| Hecho | ¿Mueve la gaveta? |
|---|---|
| Cobro en efectivo | Sí, entra el recibido y sale el vuelto |
| QR, tarjeta, transferencia | No |
| Fiado / cortesía | No |
| Sangría a caja fuerte | Sí, sale de gaveta y **entra** a caja fuerte |
| Gasto menor, pago a proveedor, adelanto | Sí, si se pagó en efectivo |
| Reposición del dueño | Sí, entra; no es venta |
| Propina que se queda el mesero y nunca entró al cajón | No la metas al esperado |
| Propina que cayó en gaveta | Sí, como ingreso de propina, no como venta |

El límite del módulo de caja es el **cobro**. La hora de mesa, la comanda y el bar calculan la cuenta; caja no recalcula precios.

### Cómo registrar el cobro para que el arqueo cuadre

Decisión que hay que tomar una sola vez: guarda **monto aplicado** y **monto recibido / vuelto**, no solo el neto.

Ejemplo: cuenta Bs 70, cliente entrega billete de 100.

- Pago efectivo aplicado: 70
- Recibido: 100
- Vuelto: 30
- Efecto en gaveta: +70

Un pago puede partirse (40 efectivo + 30 QR). Solo la parte efectivo entra al esperado.

Estados del pago: `pendiente`, `confirmado`, `rechazado`, `revertido`. QR y tarjeta nacen pendientes hasta confirmación. Efectivo puede nacer confirmado.

### Egresos y otros ingresos

Cada uno lleva: tipo, monto, concepto, tercero si aplica, documento de respaldo, usuario, autorizador si pasa un umbral, caja, turno, hora.

| Movimiento | Respaldo mínimo en la práctica |
|---|---|
| **Gasto menor** (hielo, recarga, taxi) | Monto, concepto, foto del recibo. Si quieres que sea deducible para la empresa, ese papel debería ser factura a nombre del NIT del negocio; un recibo informal documenta la caja, no necesariamente el gasto fiscal. |
| **Pago a proveedor** | Proveedor, factura o recibo, si es parcial, y si salió de gaveta o de caja fuerte. |
| **Sangría / retiro** | No es un gasto. Es traspaso gaveta → caja fuerte (o banco). Monto, conteo o al menos denominación gruesa, quién entrega, quién recibe, número de sobre. Si solo “sale” y no entra a ningún lado, el hueco es el fraude clásico. |
| **Depósito / reposición del dueño** | Aporte o reposición de fondo. No generes venta ni ticket de consumo por ese dinero. |
| **Devolución en efectivo** | Contra la venta original, motivo, autorizador. Revierte efectivo y, cuando factures, tendrá su propio tratamiento fiscal. |

Umbral práctico: por debajo de X bolivianos el cajero registra; por encima, PIN de supervisor. El monto X es política tuya, no norma del BCB.

La caja fuerte es otra `caja` con `tipo = tesoreria`. Así el día cierra por gaveta y también sabes cuánto quedó en el local.

---

## 3. Cierre, arqueo y conciliación

### Arqueo ciego vs arqueo con esperado

- **Ciego (úsalo para el cajero):** cuenta sin ver el teórico. El servidor no envía el esperado hasta que el conteo fue grabado. Si el front lo calcula, el cajero lo ve igual en la red.
- **Con esperado (supervisor):** muestra teórico, contado y diferencia. Sirve para investigar, no para que el cajero “ajuste” monedas hasta que dé cero.

Los dos usan la misma fórmula. Cambia **quién ve el número y cuándo**.

### Efectivo esperado

```text
efectivo_esperado =
    fondo_inicial
  + cobros_efectivo_confirmados          -- monto aplicado, no el billete bruto
  + otros_ingresos_efectivo              -- reposición del dueño, propinas que quedaron en gaveta, fondo extra
  + entradas_por_traspaso                -- ej. sencillo traído de caja fuerte a mitad de turno
  - vueltos                              -- si no están ya neteados en el cobro
  - egresos_efectivo                     -- gastos, proveedores, devoluciones, adelantos
  - salidas_por_traspaso                 -- sangrías a caja fuerte o a banco
```

QR, tarjeta, fiado y cortesía **no entran**. Si el cliente pagó Bs 100 de una cuenta de 70, el esperado sube 70, no 100, siempre que el vuelto haya salido de la misma gaveta.

```text
diferencia = efectivo_contado - efectivo_esperado
```

- Positiva: sobrante.
- Negativa: faltante.
- Tolerancia (ej. Bs 1 o Bs 2, configurable por sucursal): se registra igual, no se esconde. Solo cambia si exige aprobación.

Conteo de cierre otra vez por denominación, incluidas monedas de 10, 20 y 50 centavos. El sistema calcula el total; el cajero no tipea el total a mano.

**Redondeo de efectivo.** El tax y el QR pueden ir a centavo; en gaveta solo puedes dar 10 centavos. Define una política (ej. redondear el cobro en efectivo al décimo) y guarda el ajuste en una línea `redondeo_efectivo`. No alteres en silencio el total de la venta: cuando factures, la base fiscal es la venta, no el vuelto cómodo. Cómo quiera el SIN ese redondeo en factura: confírmalo; no lo hardcodees.

### QR “simple” / interbancario

En la práctica boliviana, sobre todo en bares y billares:

- Muchos QR de negocio son **estáticos** (la cuenta del local). El cliente escribe el monto. El cajero confirma mirando la notificación o la app.
- El QR interoperable (“QR simple”) permite pagar desde varias apps bancarias al QR del banco donde está la cuenta. La operatoria fina (glosa, nombre del ordenante, número de operación, QR dinámico con monto embebido, API o webhook) **depende del banco**. No des por hecho un id único ni un abono instantáneo universal.
- Muchas acreditaciones QR se ven el mismo día y a menudo al momento; igual hay pagos “en proceso”, demoras y rechazos. No escribas en el sistema “T+0 siempre”.
- No guardes la clave de la banca en el POS. Mejor un celular de la casa solo con notificaciones, o un usuario de consulta si el banco lo da.

Conciliación seria, por sucursal y por cuenta receptora:

1. Cada QR del POS: monto, hora, cuenta destino, nombre del pagador y referencia **si la app los muestra**, usuario que confirmó, id de venta.
2. Cada línea del banco (extracto, export o carga manual): fecha-hora, monto, glosa, id del banco si existe.
3. Cruces: 1 a 1 por referencia; si no hay referencia, por monto + ventana de minutos, y el resto a mano.
4. Excepciones que no se auto-arreglan:
   - POS confirmado y el banco no lo tiene: error o confirmación falsa.
   - Banco acreditó y el POS no: venta no registrada, QR personal, o pago de otra sucursal.
   - Monto distinto: el cliente tipeó mal y el cajero igual cerró la mesa.

La tarjeta es otro mundo. El voucher y el **cierre de lote** del POS del banco no son efectivo. El banco suele acreditar **neto de comisión** (y a veces retenciones) en un plazo que sale del **contrato de adquirencia**, no de una regla única. Concilias tres cifras, no una: bruto vendido, comisión/retención, neto abonado y fecha de abono. Un cierre de caja “cuadrado” con el lote no significa que el extracto de mañana cuadre.

### Sobrantes y faltantes

- Siempre quedan grabados, aunque estén dentro de la tolerancia.
- Fuera de tolerancia: el turno puede quedar `cerrado_con_diferencia` y la diferencia `pendiente_aprobacion`. Quien aprueba es supervisor o dueño, no el mismo cajero.
- Decisión de aprobación: aceptar, observar, o pasar a revisión. Comentario obligatorio.
- El faltante es diferencia de caja. **No automatices descuento al sueldo.**

Advertencia: la Ley General del Trabajo restringe los descuentos salariales. Descontar faltantes de caja al cajero, sobre todo de forma unilateral o por encima de lo que la norma permite, es una práctica común y legalmente riesgosa. No reemplaza un acuerdo válido ni una asesoría laboral; un sistema no debería implementarlo como regla automática.

Sobrante tampoco es propina del cajero por defecto. Es diferencia hasta que alguien con permiso la reclasifique (ingreso extraordinario, propina de casa, etc.) con criterio de tu contador.

### Reapertura

Excepción, no rutina.

- Solo un rol alto, motivo, y dentro de una ventana corta (la misma jornada o el día siguiente operativo).
- No se borra el cierre anterior: queda versión 1 inmutable y el nuevo cierre es versión 2.
- Todo lo que se agregue tras reabrir queda marcado `posterior_al_cierre`.
- Aviso al dueño. Si ya se consolidó el depósito bancario, la reapertura no reescribe el extracto.

### Corte X y corte Z

Son jerga de caja (viene de las impresoras fiscales), **no** son documentos del SIN ni reemplazan una factura.

| | Corte X | Corte Z |
|---|---|---|
| Qué es | Lectura parcial | Cierre del turno o de la jornada |
| ¿Cierra? | No | Sí |
| ¿Reinicia acumulados? | No | Sí, para ese turno/jornada |
| Cuántos | Varios en el turno | Uno definitivo (más versiones si se reabre) |
| Para qué | Supervisor a medianoche, relevo | Arqueo, firma, inmovilizar el período |

En web, el X es un reporte; el Z es un documento con hash o id, totales por método, fondo, sangrías, esperado, contado, diferencia, cajero y autorizador. Imprímelo o expórtalo a PDF. No hace falta impresora fiscal para usar esos nombres, pero no los llames “factura”.

Cierra en dos niveles si hay varias cajas: **Z de turno/caja** y, cuando todas las cajas cerraron, **cierre de jornada de sucursal** (suma de Z, más traspasos a caja fuerte, menos lo que sigue como fondo de la mañana).

---

## 4. Relevo sin cerrar la jornada

La jornada sigue. Cambia el responsable de esa gaveta.

1. El saliente hace conteo (mejor ciego) y un corte X o un Z **de turno**, no de jornada.
2. El sistema muestra diferencia. Si pasa la tolerancia, no hay relevo limpio: interviene un supervisor.
3. El entrante cuenta de nuevo, o acepta explícitamente el conteo del saliente. Mejor que cuente él: desde ese momento el faltante es suyo.
4. Se cierra `turno_caja` del saliente y se abre otro con `fondo_inicial` = efectivo aceptado, misma caja, misma `jornada_id`.
5. Los dos usuarios quedan en el acta de relevo. Si el saliente ya se fue y “alguien” acepta, el control no sirve.
6. Ventas en curso (mesas abiertas) no se cierran. Pertenecen a la cuenta/mesa, no al cajero. El cobro posterior cae en el turno de quien cobre, que es lo correcto.

No arrastres un turno de 14 horas “porque la jornada sigue”. El relevo existe precisamente para acotar responsabilidad.

---

## 5. Bitácora mínima contra fraude

No borres filas. Anula, versiona y guarda antes/después. Registro útil: quién, cuándo, sucursal, caja, turno, entidad, id, acción, valor anterior, valor nuevo, motivo, autorizador, IP o dispositivo.

| Evento | Por qué importa | Control mínimo |
|---|---|---|
| Anulación de ítem o de venta | Cobró y borró la venta | Motivo de catálogo, otro usuario si supera umbral, no borrar |
| Descuento y cortesía | Mesa de amigos | Tope por rol, autorizador, motivo |
| Reimpresión | Ticket viejo como comprobante falso | Marca “REIMPRESIÓN n”, tope, motivo desde la segunda |
| Gaveta sin venta | Sacar billetes | Motivo (cambio, verificación), alerta por frecuencia |
| Cambio de precio | Hora de billar o trago a otro precio | Precio anterior/nuevo, autorizador; la lista oficial no se pisa en silencio |
| Cambio de método de pago | Pasar un efectivo a “QR” para que el arqueo cuadre | Solo con permiso, y el QR sigue teniendo que existir en el banco |
| Confirmación manual de QR | El fraude más típico con QR estático | Usuario, hora, monto esperado vs monto declarado |
| Sangría sin destino | El dinero “sale” y desaparece | Traspaso obligatorio a caja fuerte o banco |
| Reapertura y edición posterior | Reescribir la noche | Versión vieja intacta |
| Login compartido, turno abierto eterno | Nadie es responsable | Un usuario por persona; alerta si el turno supera N horas |

Separa funciones aunque el equipo sea chico: quien cobra no es el único que puede anular; quien sangra no es quien concilia el banco al día siguiente. Alertas, no cárcel automática: muchas anulaciones, muchas gavetas sin venta, diferencias siempre del mismo lado, QR confirmados sin par en el banco.

---

## 6. SIN / SIAT — qué preparar sin implementar aún

Esto cambia por Resolución Normativa de Directorio. Lo de abajo es el marco; **códigos, plazos de contingencia, leyendas y el NIT de “consumidor final” hay que leerlos en la norma vigente o preguntarlos al contador**. No los dejes fijos en código “porque así era”.

### El ticket que no es factura

En un billar el ticket de mesa, la precuenta o el “ticket de consumo” sirve para operar y para que el cliente revise la hora y los tragos. **No es factura** y no reemplaza la obligación de facturar ventas y servicios gravados. No da crédito fiscal al cliente. Un corte X/Z tampoco es documento fiscal.

Diseña el sistema para poder emitir factura después; no para vivir del ticket interno. Varias sucursales en régimen general, en la práctica, no caben en “facturamos algo al final en el portal”: eso es contingencia tributaria, no un modo de operación. Confírmalo con un contador antes de salir a producción solo con tickets.

### Modalidades que importan si el día de mañana integras

Para un POS propio, las vías serias son:

- **Facturación computarizada en línea**
- **Facturación electrónica en línea**

Las dos hablan con el SIAT, usan credenciales de la casa (token / delegado, CUFD, firma según modalidad) y tienen modo de **contingencia o evento significativo** cuando no hay internet o el SIN no responde. Los plazos para transmitir lo emitido en contingencia salen de la RND vigente: no los inventes en el código.

El **portal web en línea** puede servir de respaldo de bajo volumen, no como motor de un billar con mesas abiertas. La factura manual, si aún aplica a alguien, no es el destino de un sistema multi-sucursal.

Ambiente de pruebas y producción van separados. Cada sucursal y cada punto de venta tienen códigos en el SIN; no uses un solo “punto de venta 0” para todos los locales sin verificar el padrón.

### Datos del cliente que sí conviene guardar ya

Por documento, no un solo campo “NIT” ambiguo:

- Tipo de documento (catálogo SIN: en la práctica CI, NIT, cédula de extranjero, pasaporte, otros; **los códigos numéricos confírmalos en el catálogo vigente**).
- Número.
- **Complemento** (sobre todo CI; hay homónimos).
- Razón social o nombre, como deba ir en la factura.
- Correo o celular, opcionales, solo para enviar el PDF/XML.
- Flag de “datos fiscales validados” para cuando exista consulta de NIT. Hoy puedes guardar lo que el cliente dicta; no simules que el SIN ya lo validó.

No hace falta pedir documento en cada mesa para el ticket interno. Sí hace falta el hueco en la venta para llenarlo al cobrar, si van a facturar esa venta.

### Qué dejar en base de datos sin implementar SIAT

Separa `venta` (operación) de `factura` (documento fiscal, 0..1 o más adelante notas de crédito). La venta funciona hoy sin factura. Cuando integren, no reescribas la caja.

Prevé, aunque las columnas queden vacías:

- Empresa: NIT, razón social, régimen, ambiente.
- Sucursal fiscal: código de sucursal SIN, municipio, dirección fiscal. Puede no coincidir 1:1 con el nombre comercial; mapea explícito.
- Punto de venta: código SIN, modalidad, tipo (caja).
- Catálogo de productos/servicios con descripción estable. Hora de billar y bar pueden tener distinto tratamiento; no lo decidas tú en el código sin el contador (IVA general es el marco habitual, pero la actividad y el régimen mandan).
- Venta: montos, descuento, moneda `BOB`, tipo de cambio 1, `fecha_jornada`, sucursal, punto de venta.
- Factura futura: estado (`no_emitida`, `pendiente`, `aceptada`, `rechazada`, `anulada`, `contingencia`), número, CUF, CUFD, código de recepción, fecha-hora de emisión, leyenda, enlace o XML, id de evento significativo, mensajes de error del SIN.
- Anulación y nota de crédito como documentos nuevos, no como `DELETE`.
- Bitácora de envíos: request id, HTTP/código SIN, reintentos. Sin guardar tokens en texto plano.

No implementes firma, CUFD ni colas de contingencia todavía. Sí evita decisiones que después duelen: ventas borradas, un solo “total” sin descuento separado, sucursal sin código, cliente en un string libre, importes en `float`.

---

## 7. Modelo de datos

Nombres en `snake_case`. PK `bigint` o `uuid`; montos `numeric(14,2)`; horas `timestamptz`. Abajo va lo necesario para caja, no el ERP completo.

### Catálogos y estructura

```text
sucursal
  id, empresa_id, nombre, codigo_interno,
  codigo_sucursal_sin null,          -- futuro
  direccion, zona_horaria default 'America/La_Paz',
  hora_corte time,                   -- ej. 06:00
  tolerancia_arqueo numeric(14,2),
  fondo_estandar numeric(14,2),
  activo boolean

caja
  id, sucursal_id, codigo, nombre,
  tipo text check (tipo in ('mostrador','barra','tesoreria','banco')),
  cuenta_bancaria_id null,           -- si tipo banco o si es la caja que recibe QR
  fondo_estandar numeric(14,2),
  estado text check (estado in ('activa','inactiva','mantenimiento')),
  unique (sucursal_id, codigo)

cuenta_bancaria
  id, sucursal_id, banco, numero_enmascarado, moneda default 'BOB',
  uso text check (uso in ('qr','tarjeta','depositos','mixto')),
  activo boolean
  -- sin claves de banca

denominacion
  id, tipo text check (tipo in ('billete','moneda')),
  valor numeric(14,2), etiqueta, orden, vigente boolean
  unique (valor, tipo)

metodo_pago
  id, codigo, nombre,
  afecta_efectivo boolean,
  requiere_conciliacion boolean,
  activo boolean
  -- efectivo, qr, tarjeta_debito, tarjeta_credito, transferencia, fiado, cortesia
```

### Jornada y turno

```text
jornada
  id, sucursal_id, fecha_jornada date,          -- día contable, no el calendario del cierre
  abierta_en timestamptz, cerrada_en timestamptz null,
  estado text check (estado in ('abierta','cerrada','reabierta')),
  version_cierre int default 0,
  unique (sucursal_id, fecha_jornada)

turno_caja
  id, jornada_id, caja_id, cajero_id,
  abierto_en timestamptz, cerrado_en timestamptz null,
  fondo_inicial numeric(14,2) not null check (fondo_inicial >= 0),
  fondo_origen text check (fondo_origen in ('heredado','caja_fuerte','dueno','otro')),
  estado text check (estado in (
    'abierto','en_relevo','cerrado','cerrado_con_diferencia','anulado'
  )),
  turno_anterior_id null,            -- relevo
  abierto_por, autorizado_por null,
  observacion
  -- UNIQUE parcial: un solo turno abierto por caja_id
```

### Conteos

```text
conteo_denominacion
  id,
  ambito text check (ambito in ('apertura','relevo_entrega','relevo_acepta','sangria','cierre')),
  turno_caja_id, movimiento_caja_id null, arqueo_id null,
  denominacion_id, cantidad int check (cantidad >= 0),
  subtotal numeric(14,2),             -- cantidad * valor, calculado en servidor
  contado_por, contado_en timestamptz
```

### Movimientos (partida doble de efectivo)

```text
movimiento_caja
  id, turno_caja_id, caja_id,
  tipo text check (tipo in (
    'fondo_inicial','cobro_efectivo','vuelto','ingreso_dueno','ingreso_propina',
    'gasto_menor','pago_proveedor','devolucion','adelanto',
    'sangria_salida','sangria_entrada','deposito_banco','ajuste_redondeo','anulacion'
  )),
  direccion text check (direccion in ('entrada','salida')),
  monto numeric(14,2) check (monto > 0),
  concepto, tercero_nombre null, documento_respaldo null,
  venta_id null, pago_id null,
  movimiento_origen_id null,         -- el par del traspaso, o el movimiento anulado
  estado text check (estado in ('registrado','anulado')),
  usuario_id, autorizado_por null, creado_en timestamptz
  -- prohibido UPDATE de monto; anulación = otro movimiento
```

Sangría: dos filas, misma operación, `movimiento_origen_id` cruzado, una `salida` en mostrador y una `entrada` en tesorería.

### Pagos

```text
pago
  id, venta_id, turno_caja_id, metodo_pago_id,
  monto_aplicado numeric(14,2) check (monto_aplicado >= 0),
  monto_recibido numeric(14,2) null,     -- efectivo
  vuelto numeric(14,2) null check (vuelto >= 0),
  estado text check (estado in ('pendiente','confirmado','rechazado','revertido')),
  confirmado_por null, confirmado_en null,
  -- QR
  cuenta_bancaria_id null, nombre_pagador null, glosa null, referencia_banco null,
  -- tarjeta
  marca null, ultimos4 null, lote null, autorizacion_pos null, bruto null,
  -- no es venta
  es_cobro_de_fiado boolean default false,
  observacion
```

Restricción de negocio: `sum(monto_aplicado)` de pagos confirmados de una venta no supera el total de la venta. El vuelto no se resta dos veces si `monto_aplicado` ya es el neto.

### Arqueo

```text
arqueo
  id, turno_caja_id unique,            -- un arqueo vigente por turno; versiones si reabre
  version int,
  tipo text check (tipo in ('cierre_turno','relevo','corte_x')),
  ciego boolean,
  efectivo_esperado numeric(14,2),     -- calculado en servidor, oculto al cajero si ciego
  efectivo_contado numeric(14,2),
  diferencia numeric(14,2),            -- contado - esperado
  dentro_tolerancia boolean,
  estado text check (estado in (
    'borrador','confirmado','pendiente_aprobacion','aprobado','observado'
  )),
  contado_por, aprobado_por null, decision null, comentario null,
  reporte_corte text check (reporte_corte in ('X','Z')) null,
  hash_reporte null, creado_en timestamptz

conciliacion
  id, sucursal_id, cuenta_bancaria_id, jornada_id null,
  origen text check (origen in ('qr','tarjeta','transferencia')),
  estado text check (estado in ('abierta','parcial','cerrada')),
  desde, hasta, creada_por

conciliacion_linea
  id, conciliacion_id, pago_id null,
  lado text check (lado in ('pos','banco')),
  monto numeric(14,2), ocurrido_en timestamptz,
  referencia null, glosa null,
  estado_match text check (estado_match in ('sin_par','pareado','diferencia_monto')),
  linea_par_id null
```

### Auditoría y futuro fiscal (sin implementar)

```text
bitacora
  id, ocurrido_en, usuario_id, sucursal_id, turno_caja_id null,
  entidad, entidad_id, accion,
  antes jsonb null, despues jsonb null,
  motivo null, autorizado_por null, ip null, user_agent null

cliente_fiscal                         -- opcional hoy, obligatorio al facturar
  id, tipo_documento, numero_documento, complemento null,
  razon_social, email null, telefono null,
  validado_sin boolean default false

factura                                -- tabla vacía de uso hasta integrar
  id, venta_id, sucursal_id, punto_venta_codigo null,
  estado text, numero null, cuf null, cufd null,
  codigo_recepcion null, emitida_en null,
  leyenda null, xml_ref null, evento_significativo_id null,
  error_sin null
```

Restricciones que el código debe cumplir además de la base:

- No cerrar turno sin conteo de cierre.
- No abrir segundo turno en la misma caja.
- No confirmar arqueo ciego si el cliente ya recibió el esperado.
- No `DELETE` de pagos, movimientos ni bitácora.
- Un pago QR `confirmado` sin par bancario no “se arregla” solo al cerrar la jornada: queda en la conciliación.

---

## 8. Errores típicos que conviene no construir

1. **Un login para todo el local.** Después no hay cajero responsable, solo “el turno de la noche”.
2. **Jornada = fecha del servidor.** A las 00:01 el billar cambia de día y el Z queda partido.
3. **Borrar ventas para corregir.** Tiene que ser anulación con motivo. Si no, el faltante se disfraza de “mesa cancelada”.
4. **Mostrar el esperado antes del conteo**, o calcularlo en el navegador. El arqueo ciego muere ahí.
5. **Guardar solo el neto en efectivo** y olvidar recibido/vuelto. El cajero cuadró de memoria y el sistema no puede explicar un billete de 100.
6. **Tratar el QR como efectivo** o marcarlo confirmado sin monto, hora y cuenta destino. Con QR estático el cliente puede pagar de menos, de más, o a un QR personal.
7. **Dar por cerrada la tarjeta porque el voucher sumó.** Falta comisión, plazo de abono y lote. Eso lo dice el contrato del banco, no el POS.
8. **Sangría como gasto o como número suelto**, sin entrada en caja fuerte. Es el agujero más fácil de ocultar.
9. **Reescribir el cierre** cuando no cuadra, en vez de versionar. El fraude de “arreglar el Z” queda invisible.
10. **Descontar el faltante del sueldo en el mismo cierre.** Además del problema laboral, mezcla caja con planilla y empuja al cajero a tapar diferencias con anulaciones.
11. **Ticket interno llamado factura**, o un botón “facturar” que solo reimprime el ticket. Eso no cumple con el SIN y acostumbra mal al personal.
12. **Importes en `float`, zona horaria local del navegador, y un solo total** sin descuento, redondeo y método de pago separados. Después no hay integración SIAT limpia.
13. **Conciliar a mano en un cuaderno paralelo** que no vuelve al sistema. Al mes nadie sabe qué QR quedó huérfano.
14. **Mesas abiertas atadas al cajero** en vez de a la mesa. En el relevo se pierden cuentas o se cobran en el turno equivocado.
15. **Permitir cambiar precio, descuento y gaveta sin venta** sin tope ni segundo usuario. En barra eso duele más que un faltante de Bs 5.

Orden de implementación que suele salir bien: sucursal y cajas, apertura con denominaciones, cobro partido por método, movimientos de traspaso, cierre ciego, relevo, bitácora, y recién ahí conciliación QR/tarjeta. La factura se engancha a `venta` cuando el contador defina modalidad y códigos; no al revés.
