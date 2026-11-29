# TACO — Sistema web para billares

Sistema para administrar billares con varias sucursales: mesas por tiempo, consumo, caja y arqueo, inventario, compras, clientes, reservas, reportes, usuarios, roles y bitácora. Funciona en tiempo real (sin recargar) y en cualquier pantalla: TV, monitor, laptop, tablet y teléfono.

## Estructura

```
apps/
  api/        NestJS 12 + Prisma 7 + PostgreSQL + Socket.IO  (puerto 3020)
  web/        Next.js 16 + React 19 + Tailwind 4             (puerto 5190)
packages/
  shared/     Esquemas Zod, tipos y reglas de negocio puras (tarifas, bloqueo)
docs/
  arquitectura/   Decisiones y guía de capas
  encargos/       Tareas asignadas a cada agente
  prototipo/      Prototipo HTML original (sin imágenes) y capturas
```

## Capas del backend (cliente-servidor en capas, estilo MVC)

Cada módulo vive en `apps/api/src/modulos/<modulo>/`:

```
mesas/
  controllers/mesas.controller.ts   HTTP: recibe, valida forma (Zod) y responde
  services/mesas.service.ts         Reglas de negocio, bitácora, eventos en vivo
  models/mesas.model.ts             Acceso a datos (Prisma). Siempre filtra por sucursal
  mesas.module.ts
```

Regla: el controller no toca la base; el model no tiene reglas de negocio; el service no conoce HTTP.

## Requisitos

- Node.js 24.15 o superior (recomendado; NestJS CLI 12 lo exige)
- pnpm 10
- PostgreSQL 17 o superior

## Comandos

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # completar
pnpm db:validar                          # valida el esquema
pnpm --filter @taco/shared test          # pruebas de reglas de negocio
pnpm dev                                 # api + web
```

## Base de datos

Esquema en `apps/api/prisma/schema.prisma` (español, snake_case, UUID v7). Reglas adicionales (índices parciales, bitácora inmutable, prohibición de borrar movimientos) en `apps/api/prisma/sql/reglas-base.sql`.
