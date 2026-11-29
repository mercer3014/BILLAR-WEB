# QA final — validaciones, flujos y rendimiento

- Fecha de ejecución: 2026-11-29T16:20:18.478Z
- API: `http://localhost:3030/api/v1` (solo ese puerto).
- Sesión de dueño: `admin@gmail.com`. Cajera por PIN en un dispositivo registrado en la prueba.
- La aplicación no se modificó. No hubo instalaciones ni commits.

## Resumen

- Rutas con al menos un caso: 107. Rutas con algún caso fallido: 10.
- Casos de ruta: 942. Hallazgos: alta 5, media 8, baja 4.
- Flujos de negocio correctos: 10.

## Rutas

| Ruta | Origen | Casos | Correctos | Fallos | Estados |
| --- | --- | ---: | ---: | ---: | --- |
| `GET /salud` | `backend/src/controllers/salud.controller.ts:11` | 2 | 2 | 0 | {"200":2} |
| `POST /auth/ingresar` | `backend/src/controllers/auth.controller.ts:51` | 12 | 12 | 0 | {"400":11,"401":1} |
| `POST /auth/ingresar-pin` | `backend/src/controllers/auth.controller.ts:70` | 12 | 12 | 0 | {"400":11,"403":1} |
| `GET /auth/usuarios-pin` | `backend/src/controllers/auth.controller.ts:88` | 2 | 2 | 0 | {"200":2} |
| `POST /auth/salir` | `backend/src/controllers/auth.controller.ts:96` | 8 | 8 | 0 | {"400":2,"401":5,"415":1} |
| `GET /auth/yo` | `backend/src/controllers/auth.controller.ts:103` | 2 | 2 | 0 | {"200":2} |
| `POST /auth/cambiar-clave` | `backend/src/controllers/auth.controller.ts:109` | 12 | 12 | 0 | {"400":11,"401":1} |
| `POST /auth/cambiar-sucursal` | `backend/src/controllers/auth.controller.ts:121` | 12 | 12 | 0 | {"400":11,"403":1} |
| `GET /salon` | `backend/src/controllers/salon.controller.ts:14` | 2 | 2 | 0 | {"200":2} |
| `GET /mesas` | `backend/src/controllers/mesas.controller.ts:69` | 2 | 2 | 0 | {"200":2} |
| `GET /mesas/:id` | `backend/src/controllers/mesas.controller.ts:74` | 3 | 2 | 1 | {"0":1,"404":2} |
| `POST /mesas` | `backend/src/controllers/mesas.controller.ts:80` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PATCH /mesas/:id` | `backend/src/controllers/mesas.controller.ts:87` | 13 | 13 | 0 | {"400":12,"404":1} |
| `PUT /mesas/orden` | `backend/src/controllers/mesas.controller.ts:97` | 12 | 12 | 0 | {"204":1,"400":11} |
| `DELETE /mesas/:id` | `backend/src/controllers/mesas.controller.ts:104` | 9 | 9 | 0 | {"400":3,"404":6} |
| `GET /zonas` | `backend/src/controllers/zonas.controller.ts:22` | 2 | 2 | 0 | {"200":2} |
| `POST /zonas` | `backend/src/controllers/zonas.controller.ts:27` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PUT /zonas/orden` | `backend/src/controllers/zonas.controller.ts:32` | 12 | 12 | 0 | {"204":1,"400":11} |
| `PATCH /zonas/:id` | `backend/src/controllers/zonas.controller.ts:38` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /tipos-mesa` | `backend/src/controllers/zonas.controller.ts:54` | 2 | 2 | 0 | {"200":2} |
| `GET /tarifas` | `backend/src/controllers/tarifas.controller.ts:22` | 2 | 2 | 0 | {"200":2} |
| `POST /tarifas` | `backend/src/controllers/tarifas.controller.ts:27` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PUT /tarifas/:id` | `backend/src/controllers/tarifas.controller.ts:32` | 13 | 13 | 0 | {"400":12,"404":1} |
| `PATCH /tarifas/:id/estado` | `backend/src/controllers/tarifas.controller.ts:41` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /productos` | `backend/src/controllers/productos.controller.ts:28` | 11 | 9 | 2 | {"200":9,"400":2} |
| `GET /productos/fichas` | `backend/src/controllers/productos.controller.ts:33` | 11 | 11 | 0 | {"200":7,"400":4} |
| `GET /productos/alertas` | `backend/src/controllers/productos.controller.ts:38` | 2 | 2 | 0 | {"200":2} |
| `GET /productos/categorias` | `backend/src/controllers/productos.controller.ts:43` | 2 | 2 | 0 | {"200":2} |
| `GET /productos/unidades` | `backend/src/controllers/productos.controller.ts:48` | 2 | 2 | 0 | {"200":2} |
| `POST /productos/categorias` | `backend/src/controllers/productos.controller.ts:54` | 12 | 11 | 1 | {"400":11,"500":1} |
| `PATCH /productos/categorias/:id` | `backend/src/controllers/productos.controller.ts:60` | 13 | 13 | 0 | {"400":12,"404":1} |
| `DELETE /productos/categorias/:id` | `backend/src/controllers/productos.controller.ts:70` | 9 | 9 | 0 | {"400":3,"404":6} |
| `POST /productos` | `backend/src/controllers/productos.controller.ts:76` | 12 | 11 | 1 | {"400":11,"500":1} |
| `PATCH /productos/:id` | `backend/src/controllers/productos.controller.ts:82` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /productos/:id/eliminar` | `backend/src/controllers/productos.controller.ts:92` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /productos/:id/kardex` | `backend/src/controllers/productos.controller.ts:101` | 9 | 8 | 1 | {"0":1,"400":7,"404":1} |
| `POST /inventario/ajustes` | `backend/src/controllers/inventario.controller.ts:15` | 12 | 12 | 0 | {"400":11,"404":1} |
| `POST /inventario/conteos` | `backend/src/controllers/inventario.controller.ts:21` | 12 | 11 | 1 | {"400":11,"500":1} |
| `GET /compras` | `backend/src/controllers/compras.controller.ts:14` | 2 | 2 | 0 | {"200":2} |
| `POST /compras` | `backend/src/controllers/compras.controller.ts:20` | 12 | 12 | 0 | {"400":11,"404":1} |
| `GET /compras/:id` | `backend/src/controllers/compras.controller.ts:25` | 3 | 2 | 1 | {"0":1,"404":2} |
| `POST /compras/:id/anular` | `backend/src/controllers/compras.controller.ts:31` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /proveedores` | `backend/src/controllers/proveedores.controller.ts:14` | 2 | 2 | 0 | {"200":2} |
| `POST /proveedores` | `backend/src/controllers/proveedores.controller.ts:20` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PATCH /proveedores/:id` | `backend/src/controllers/proveedores.controller.ts:26` | 13 | 13 | 0 | {"400":12,"404":1} |
| `DELETE /proveedores/:id` | `backend/src/controllers/proveedores.controller.ts:36` | 9 | 9 | 0 | {"400":3,"404":6} |
| `GET /clientes` | `backend/src/controllers/clientes.controller.ts:38` | 7 | 7 | 0 | {"200":6,"400":1} |
| `GET /clientes/:id` | `backend/src/controllers/clientes.controller.ts:44` | 3 | 2 | 1 | {"0":1,"404":2} |
| `POST /clientes` | `backend/src/controllers/clientes.controller.ts:50` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PATCH /clientes/:id` | `backend/src/controllers/clientes.controller.ts:56` | 13 | 13 | 0 | {"400":11,"404":2} |
| `DELETE /clientes/:id` | `backend/src/controllers/clientes.controller.ts:66` | 9 | 9 | 0 | {"400":3,"404":6} |
| `POST /clientes/:id/cobrar-fiado` | `backend/src/controllers/clientes.controller.ts:73` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /reservas` | `backend/src/controllers/reservas.controller.ts:34` | 11 | 10 | 1 | {"200":5,"400":6} |
| `POST /reservas` | `backend/src/controllers/reservas.controller.ts:40` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PATCH /reservas/:id` | `backend/src/controllers/reservas.controller.ts:46` | 13 | 13 | 0 | {"400":11,"404":2} |
| `POST /reservas/:id/cancelar` | `backend/src/controllers/reservas.controller.ts:57` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `POST /reservas/:id/no-show` | `backend/src/controllers/reservas.controller.ts:65` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `GET /usuarios` | `backend/src/controllers/usuarios.controller.ts:36` | 2 | 2 | 0 | {"200":2} |
| `POST /usuarios` | `backend/src/controllers/usuarios.controller.ts:41` | 12 | 12 | 0 | {"201":1,"400":11} |
| `PATCH /usuarios/:id/asignacion` | `backend/src/controllers/usuarios.controller.ts:46` | 13 | 13 | 0 | {"400":12,"404":1} |
| `PATCH /usuarios/:id/estado` | `backend/src/controllers/usuarios.controller.ts:55` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /usuarios/:id/pin` | `backend/src/controllers/usuarios.controller.ts:65` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /usuarios/:id/forzar-cambio-clave` | `backend/src/controllers/usuarios.controller.ts:76` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `POST /usuarios/:id/desbloquear` | `backend/src/controllers/usuarios.controller.ts:83` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `GET /roles` | `backend/src/controllers/roles.controller.ts:15` | 2 | 2 | 0 | {"200":2} |
| `POST /roles` | `backend/src/controllers/roles.controller.ts:20` | 12 | 12 | 0 | {"400":12} |
| `PUT /roles/:id` | `backend/src/controllers/roles.controller.ts:25` | 13 | 13 | 0 | {"400":13} |
| `DELETE /roles/:id` | `backend/src/controllers/roles.controller.ts:34` | 9 | 9 | 0 | {"400":3,"404":6} |
| `GET /sucursales/actual` | `backend/src/controllers/sucursales.controller.ts:15` | 2 | 2 | 0 | {"200":2} |
| `GET /sucursales/actual/fotos` | `backend/src/controllers/sucursales.controller.ts:20` | 2 | 2 | 0 | {"200":2} |
| `PUT /sucursales/actual` | `backend/src/controllers/sucursales.controller.ts:25` | 12 | 12 | 0 | {"200":1,"400":11} |
| `GET /bitacora` | `backend/src/controllers/bitacora.controller.ts:20` | 11 | 11 | 0 | {"200":1,"400":10} |
| `GET /bitacora/opciones` | `backend/src/controllers/bitacora.controller.ts:25` | 11 | 11 | 0 | {"200":1,"400":10} |
| `GET /reportes/resumen` | `backend/src/controllers/reportes.controller.ts:15` | 12 | 12 | 0 | {"200":1,"400":11} |
| `GET /reportes/exportar` | `backend/src/controllers/reportes.controller.ts:21` | 12 | 12 | 0 | {"200":1,"400":11} |
| `GET /comprobantes` | `backend/src/controllers/comprobantes.controller.ts:14` | 2 | 2 | 0 | {"200":2} |
| `POST /cuentas/:id/ticket` | `backend/src/controllers/comprobantes.controller.ts:21` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `POST /cuentas/:id/ticket/reimprimir` | `backend/src/controllers/comprobantes.controller.ts:29` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `GET /pagos/pendientes` | `backend/src/controllers/pagos.controller.ts:16` | 2 | 2 | 0 | {"200":2} |
| `POST /pagos/:id/confirmar` | `backend/src/controllers/pagos.controller.ts:23` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `POST /pagos/:id/rechazar` | `backend/src/controllers/pagos.controller.ts:30` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /cuentas` | `backend/src/controllers/cuentas.controller.ts:34` | 12 | 12 | 0 | {"400":11,"404":1} |
| `GET /cuentas/por-cobrar` | `backend/src/controllers/cuentas.controller.ts:41` | 2 | 2 | 0 | {"200":2} |
| `GET /cuentas/:id` | `backend/src/controllers/cuentas.controller.ts:46` | 3 | 2 | 1 | {"0":1,"404":2} |
| `POST /cuentas/:id/descuentos` | `backend/src/controllers/cuentas.controller.ts:52` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /cuentas/:id/anular` | `backend/src/controllers/cuentas.controller.ts:62` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /cuentas/:id/items` | `backend/src/controllers/cuentas.controller.ts:73` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /cuentas/:id/items/:id/anular` | `backend/src/controllers/cuentas.controller.ts:83` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /cuentas/:id/cobrar` | `backend/src/controllers/cuentas.controller.ts:95` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /mesas/:id/abrir` | `backend/src/controllers/sesiones-mesa.controller.ts:16` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /sesiones-mesa/:id/traspasar` | `backend/src/controllers/sesiones-mesa.controller.ts:26` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /sesiones-mesa/:id/pausar` | `backend/src/controllers/sesiones-mesa.controller.ts:38` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `POST /sesiones-mesa/:id/reanudar` | `backend/src/controllers/sesiones-mesa.controller.ts:46` | 9 | 9 | 0 | {"400":3,"404":5,"415":1} |
| `GET /caja/turno-actual` | `backend/src/controllers/caja.controller.ts:30` | 2 | 2 | 0 | {"200":2} |
| `GET /caja/denominaciones` | `backend/src/controllers/caja.controller.ts:36` | 2 | 2 | 0 | {"200":2} |
| `GET /caja/motivos` | `backend/src/controllers/caja.controller.ts:42` | 2 | 2 | 0 | {"200":2} |
| `POST /caja/turnos` | `backend/src/controllers/caja.controller.ts:48` | 12 | 12 | 0 | {"400":11,"409":1} |
| `POST /caja/movimientos` | `backend/src/controllers/caja.controller.ts:54` | 12 | 12 | 0 | {"201":1,"400":11} |
| `GET /caja/reporte-x` | `backend/src/controllers/caja.controller.ts:64` | 2 | 2 | 0 | {"200":2} |
| `POST /caja/turnos/:id/arqueo` | `backend/src/controllers/caja.controller.ts:70` | 13 | 13 | 0 | {"400":12,"404":1} |
| `POST /caja/turnos/:id/cerrar` | `backend/src/controllers/caja.controller.ts:80` | 13 | 13 | 0 | {"400":12,"404":1} |
| `GET /metodos-pago` | `backend/src/controllers/metodos-pago.controller.ts:11` | 2 | 2 | 0 | {"200":2} |
| `GET /dispositivos` | `backend/src/controllers/dispositivos.controller.ts:42` | 2 | 2 | 0 | {"200":2} |
| `POST /dispositivos` | `backend/src/controllers/dispositivos.controller.ts:47` | 12 | 12 | 0 | {"201":1,"400":11} |
| `DELETE /dispositivos/:id` | `backend/src/controllers/dispositivos.controller.ts:58` | 9 | 9 | 0 | {"400":3,"404":6} |
| `GET /ticket` | `backend/src/controllers/ticket.controller.ts:15` | 2 | 2 | 0 | {"200":2} |
| `PUT /ticket` | `backend/src/controllers/ticket.controller.ts:20` | 12 | 12 | 0 | {"200":1,"400":11} |

## Hallazgos

### Alta

- **POST /productos/categorias · valido → 500**

```json
{
  "origen": "backend/src/controllers/productos.controller.ts:54",
  "solicitud": {
    "method": "POST",
    "path": "/productos/categorias",
    "cuerpo": "{\"nombre\":\"Cat QA 17KY\"}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 500,
    "codigo": "ERROR_INTERNO",
    "mensaje": "Ocurrió un error inesperado. Intenta de nuevo.",
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "error-servidor"
}
```

- **POST /productos · valido → 500**

```json
{
  "origen": "backend/src/controllers/productos.controller.ts:76",
  "solicitud": {
    "method": "POST",
    "path": "/productos",
    "cuerpo": "{\"codigo\":\"QG17KY\",\"nombre\":\"Producto QA 17KY\",\"categoriaId\":\"01a22802-276e-7597-bfab-97cd65595dfc\",\"unidadMedidaId\":\"01a22802-1f84-710b-934d-d52b420d56f6\",\"tipo\":\"SIMPLE\",\"precio\":5,\"costo\":2,\"controlaStock\":true,\"stockMinimo\":0}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 500,
    "codigo": "ERROR_INTERNO",
    "mensaje": "Ocurrió un error inesperado. Intenta de nuevo.",
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "error-servidor"
}
```

- **POST /inventario/conteos · valido → 500**

```json
{
  "origen": "backend/src/controllers/inventario.controller.ts:21",
  "solicitud": {
    "method": "POST",
    "path": "/inventario/conteos",
    "cuerpo": "{\"lineas\":[{\"productoId\":\"11111111-1111-4111-8111-111111111111\",\"stockContado\":1}]}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 500,
    "codigo": "ERROR_INTERNO",
    "mensaje": "Ocurrió un error inesperado. Intenta de nuevo.",
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "error-servidor"
}
```

- **reserva 1**

```json
{
  "error": "No se pudo abrir la mesa reservada",
  "detalle": {
    "status": 422,
    "codigo": "MESA_SIN_TARIFA",
    "mensaje": "La mesa no tiene una tarifa activa. Asígnale una antes de abrirla.",
    "detalles": null,
    "errorRed": null,
    "texto": null
  }
}
```

- **20 agregados con stock 5**

```json
{
  "error": "No se pudo fijar el stock en 5",
  "detalle": {
    "status": 500,
    "codigo": "ERROR_INTERNO",
    "mensaje": "Ocurrió un error inesperado. Intenta de nuevo.",
    "detalles": null,
    "errorRed": null,
    "texto": null
  }
}
```

### Media

- **GET /mesas/:id · uuid-ruta → fallo-red**

```json
{
  "origen": "backend/src/controllers/mesas.controller.ts:74",
  "solicitud": {
    "method": "GET",
    "path": "/mesas/no-es-uuid",
    "cuerpo": "{}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 0,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": "Request with GET/HEAD method cannot have body.",
    "texto": ""
  },
  "clase": "fallo-red"
}
```

- **GET /productos · fecha → 200**

```json
{
  "origen": "backend/src/controllers/productos.controller.ts:28",
  "solicitud": {
    "method": "GET",
    "path": "/productos?estado=2020-13-40",
    "cuerpo": "/productos?estado=2020-13-40"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 200,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "aceptado"
}
```

- **GET /productos · tipos → 200**

```json
{
  "origen": "backend/src/controllers/productos.controller.ts:28",
  "solicitud": {
    "method": "GET",
    "path": "/productos?estado=1",
    "cuerpo": "/productos?estado=1"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 200,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "aceptado"
}
```

- **GET /productos/:id/kardex · uuid-ruta → fallo-red**

```json
{
  "origen": "backend/src/controllers/productos.controller.ts:101",
  "solicitud": {
    "method": "GET",
    "path": "/productos/no-es-uuid/kardex",
    "cuerpo": "{}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 0,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": "Request with GET/HEAD method cannot have body.",
    "texto": ""
  },
  "clase": "fallo-red"
}
```

- **GET /compras/:id · uuid-ruta → fallo-red**

```json
{
  "origen": "backend/src/controllers/compras.controller.ts:25",
  "solicitud": {
    "method": "GET",
    "path": "/compras/no-es-uuid",
    "cuerpo": "{}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 0,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": "Request with GET/HEAD method cannot have body.",
    "texto": ""
  },
  "clase": "fallo-red"
}
```

- **GET /clientes/:id · uuid-ruta → fallo-red**

```json
{
  "origen": "backend/src/controllers/clientes.controller.ts:44",
  "solicitud": {
    "method": "GET",
    "path": "/clientes/no-es-uuid",
    "cuerpo": "{}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 0,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": "Request with GET/HEAD method cannot have body.",
    "texto": ""
  },
  "clase": "fallo-red"
}
```

- **GET /reservas · fecha → 200**

```json
{
  "origen": "backend/src/controllers/reservas.controller.ts:34",
  "solicitud": {
    "method": "GET",
    "path": "/reservas?fecha=2020-13-40",
    "cuerpo": "/reservas?fecha=2020-13-40"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 200,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": null,
    "texto": null
  },
  "clase": "aceptado"
}
```

- **GET /cuentas/:id · uuid-ruta → fallo-red**

```json
{
  "origen": "backend/src/controllers/cuentas.controller.ts:46",
  "solicitud": {
    "method": "GET",
    "path": "/cuentas/no-es-uuid",
    "cuerpo": "{}"
  },
  "esperado": "4xx con { codigo, mensaje } en español, sin 500 ni filtración",
  "obtenido": {
    "status": 0,
    "codigo": null,
    "mensaje": null,
    "detalles": null,
    "errorRed": "Request with GET/HEAD method cannot have body.",
    "texto": ""
  },
  "clase": "fallo-red"
}
```

### Baja

- **POST /auth/ingresar · detalles de validación en inglés**

```json
{
  "origen": "backend/src/controllers/auth.controller.ts:51",
  "caso": "vacio",
  "mensaje": "Revisa los datos marcados.",
  "detalles": {
    "correo": [
      "Invalid input: expected string, received undefined"
    ],
    "contrasena": [
      "Invalid input: expected string, received undefined"
    ]
  }
}
```

- **POST /auth/ingresar · detalles de validación en inglés**

```json
{
  "origen": "backend/src/controllers/auth.controller.ts:51",
  "caso": "tipos",
  "mensaje": "Revisa los datos marcados.",
  "detalles": {
    "correo": [
      "Invalid input: expected string, received number"
    ],
    "contrasena": [
      "Invalid input: expected string, received number"
    ]
  }
}
```

- **POST /auth/ingresar-pin · detalles de validación en inglés**

```json
{
  "origen": "backend/src/controllers/auth.controller.ts:70",
  "caso": "vacio",
  "mensaje": "Revisa los datos marcados.",
  "detalles": {
    "usuarioSucursalId": [
      "Invalid input: expected string, received undefined"
    ],
    "pin": [
      "Invalid input: expected string, received undefined"
    ]
  }
}
```

- **POST /auth/ingresar-pin · detalles de validación en inglés**

```json
{
  "origen": "backend/src/controllers/auth.controller.ts:70",
  "caso": "tipos",
  "mensaje": "Revisa los datos marcados.",
  "detalles": {
    "usuarioSucursalId": [
      "Invalid input: expected string, received number"
    ],
    "pin": [
      "Invalid input: expected string, received number"
    ]
  }
}
```

## Flujos de negocio

- Correcto: venta mixta 1 — {"cuenta":9,"total":42.3,"ticket":1,"efectivoAplicado":32.3,"esperado":231.3,"stockSimple":15}
- Correcto: venta mixta 2 — {"cuenta":10,"total":42.3,"ticket":2,"efectivoAplicado":32.3,"esperado":263.6,"stockSimple":14}
- Correcto: venta mixta 3 — {"cuenta":11,"total":42.3,"ticket":3,"efectivoAplicado":32.3,"esperado":295.9,"stockSimple":13}
- Correcto: venta mixta 4 — {"cuenta":12,"total":42.3,"ticket":4,"efectivoAplicado":32.3,"esperado":328.2,"stockSimple":12}
- Correcto: anular cuenta 1 — {"cuenta":13,"stock":12}
- Correcto: anular cuenta 2 — {"cuenta":14,"stock":12}
- Correcto: fiado 1 — {"cliente":"Fiado QA yf0l","total":22,"saldo":0}
- Correcto: fiado 2 — {"cliente":"Fiado QA yf4l","total":22,"saldo":0}
- Falló: reserva 1 — No se pudo abrir la mesa reservada
- Correcto: reserva 2 — {"reserva":"01a22821-fad6-709c-9473-d6663851b22d","cuenta":"01a22821-faec-70cf-966b-36c7bd050667","estado":"CUMPLIDA"}
- Correcto: sangría, reporte X, arqueo y cierre — {"sangria":{"monto":10,"esperado":1157.7},"reporteX":{"fondoInicial":200,"cobros":968.7,"ingresos":0,"egresos":0,"sangrias":11,"esperado":1157.7},"diferencia":0,"cierre":"CERRADO","cobradas":0}

## Concurrencia

- Correcto: 20 cobros con la misma clave — {"estados":{"200":20},"tickets":[7],"pagos":1,"estado":"COBRADA"}
- Correcto: 20 aperturas de la misma mesa — {"estados":{"201":1,"409":19},"exitos":1}
- Falló: 20 agregados con stock 5 — No se pudo fijar el stock en 5
- Correcto: dos turnos a la vez — {"estados":{"201":1,"409":1},"abiertos":1,"cierre":200}

## Carga

Quinientas lecturas de `GET /salon` con 20 en paralelo, y 200 altas mezcladas (clientes, zonas y reservas) con 20 en paralelo. La muestra sostenida son 100 lecturas por debajo del límite global de 300 por minuto.

| Prueba | n | p50 ms | p95 ms | p99 ms | máx | errores 5xx | 429 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| GET /salon × 500 | 500 | 126 | 153 | 160 | 165 | 0 | 218 |
| Escrituras × 200 | 200 | 104 | 130 | 135 | 142 | 0 | 0 |
| GET /salon sostenido × 100 | 100 | 1 | 1 | 2 | 2 | 0 | 0 |

Estados de las 500 lecturas: `{"200":282,"429":218}`.
Estados de las 200 escrituras: `{"201":196,"409":4}`.

## Permisos de la cajera

| Solicitud | Estado | Código | ¿403 esperado? |
| --- | ---: | --- | --- |
| `PUT /ticket` | 403 | SIN_PERMISO | sí |
| `PUT /sucursales/actual` | 403 | SIN_PERMISO | sí |
| `POST /zonas` | 403 | SIN_PERMISO | sí |
| `POST /tarifas` | 403 | SIN_PERMISO | sí |
| `POST /mesas` | 403 | SIN_PERMISO | sí |
| `POST /productos/categorias` | 403 | SIN_PERMISO | sí |
| `POST /productos` | 403 | SIN_PERMISO | sí |
| `POST /inventario/ajustes` | 403 | SIN_PERMISO | sí |
| `POST /compras` | 403 | SIN_PERMISO | sí |
| `POST /proveedores` | 403 | SIN_PERMISO | sí |
| `POST /usuarios` | 403 | SIN_PERMISO | sí |
| `POST /roles` | 403 | SIN_PERMISO | sí |
| `POST /dispositivos` | 403 | SIN_PERMISO | sí |
| `GET /reportes/resumen?desde=2026-11-01&hasta=2026-11-29` | 403 | SIN_PERMISO | sí |
| `GET /reportes/exportar?desde=2026-11-01&hasta=2026-11-29` | 403 | SIN_PERMISO | sí |
| `GET /bitacora` | 403 | SIN_PERMISO | sí |
| `POST /cuentas/01a22821-fd00-76ee-b31d-8df806c41437/anular` | 403 | SIN_PERMISO | sí |
| `POST /cuentas/01a22821-fd00-76ee-b31d-8df806c41437/descuentos` | 403 | LIMITE_DESCUENTO | sí |
| `POST descuento 4%` | 201 |  | sí |
| `POST /caja/movimientos 500` | 403 | LIMITE_SUPERADO | sí |
| `POST cerrar con diferencia` | 403 | DIFERENCIA_SIN_APROBACION | no |

## Límite de ingreso

Doce `POST /auth/ingresar` seguidos, con correos que no existen, después de esperar la ventana. El primer 429 fue la solicitud 11.

```json
[
  {
    "i": 1,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 2,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 3,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 4,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 5,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 6,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 7,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 8,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 9,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 10,
    "status": 401,
    "codigo": "CREDENCIALES_INCORRECTAS"
  },
  {
    "i": 11,
    "status": 429,
    "codigo": "DEMASIADOS_INTENTOS"
  },
  {
    "i": 12,
    "status": 429,
    "codigo": "DEMASIADOS_INTENTOS"
  }
]
```

## Lo que está bien

- 97 rutas rechazaron la entrada inválida con un error de cliente, o respondieron su caso válido, sin 500 ni filtración de SQL, Prisma o trazas.
- 4 ventas mixtas (efectivo + QR) cuadraron descuento, stock del simple, stock de los componentes del combo, ticket y efectivo esperado. Confirmar el QR no movió el efectivo.
- Concurrencia correcta: 20 cobros con la misma clave; 20 aperturas de la misma mesa; dos turnos a la vez.
- El ingreso responde 429 al pasar el cupo de 10 solicitudes por minuto.
- 20 controles de permiso de la cajera respondieron 403.
