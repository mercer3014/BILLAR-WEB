# TACO — Sistema web para billares

Sistema para administrar billares con varias sucursales: mesas por tiempo, consumo, caja y arqueo, inventario, compras, clientes, reservas, reportes, usuarios, roles y bitácora. Funciona en tiempo real (sin recargar) y en cualquier pantalla: TV, monitor, laptop, tablet y teléfono.

## Estructura

```
BILLAR-WEB/
├── backend/                  API: NestJS 12 + Prisma 7 + PostgreSQL + Socket.IO (puerto 3020)
│   ├── prisma/               schema.prisma, semilla, reglas SQL y su prueba
│   ├── src/
│   │   ├── main.ts           arranque
│   │   ├── app.module.ts     registro de módulos
│   │   ├── config/           variables de entorno validadas
│   │   ├── controllers/      HTTP: recibe, valida la forma y responde       (*.controller.ts)
│   │   ├── services/         reglas de negocio, bitácora, eventos en vivo  (*.service.ts)
│   │   ├── models/           acceso a datos con Prisma, filtra por sucursal (*.model.ts)
│   │   ├── modules/          módulos de NestJS que unen las capas          (*.module.ts)
│   │   ├── decorators/       @Contexto, @Publico, @Requiere                (*.decorator.ts)
│   │   ├── guards/           autenticación y permisos                      (*.guard.ts)
│   │   ├── pipes/            validación con Zod                            (*.pipe.ts)
│   │   ├── filters/          formato único de errores                      (*.filter.ts)
│   │   ├── gateways/         tiempo real (Socket.IO)                       (*.gateway.ts)
│   │   ├── errors/           errores de negocio
│   │   ├── types/            tipos internos
│   │   └── database/         conexión a PostgreSQL
│   └── test/                 pruebas (misma estructura que src/)
├── frontend/                 Web: Next.js 16 + React 19 + Tailwind 4 (puerto 5190)
│   └── src/
│       ├── app/              rutas de Next (solo enrutan, sin lógica)
│       ├── views/            pantallas completas (pantalla-salon, pantalla-ingreso)
│       ├── components/
│       │   ├── ui/           botón, campo, diálogo, insignia, chip, íconos
│       │   ├── layout/       barras lateral, superior e inferior
│       │   ├── theme/        modo claro/oscuro
│       │   └── salon/        componentes del salón (tarjeta de mesa)
│       ├── hooks/            hooks de React (use-*.ts)
│       ├── services/         llamadas a la API
│       ├── constants/        menús y valores fijos
│       ├── mocks/            datos de demostración
│       ├── utils/            formato de montos, textos
│       └── styles/           tokens, estilos globales y fuentes
├── shared/                   Lo que usan backend y frontend
│   ├── src/schemas/          validaciones Zod (*.schema.ts)
│   ├── src/rules/            reglas de negocio puras: tarifas, bloqueo (*.rule.ts)
│   ├── src/constants/        permisos y roles iniciales
│   └── test/
└── docs/                     arquitectura, investigaciones, encargos a agentes, prototipo
```

Flujo de una solicitud: `controller` → `service` → `model` → PostgreSQL. El controller no toca la base, el model no tiene reglas de negocio y el service no conoce HTTP.

## Requisitos

- Node.js 24.15 o superior (recomendado; NestJS CLI 12 lo exige)
- pnpm 10
- PostgreSQL 17 o superior

## Comandos

```bash
pnpm install
cp backend/.env.example backend/.env   # completar
pnpm db:validar                        # valida el esquema
pnpm db:probar-reglas                  # prueba las reglas SQL en PostgreSQL (PGlite)
pnpm test                              # pruebas de shared y backend
pnpm typecheck
pnpm dev                               # backend + frontend
```

## Base de datos

Esquema en `backend/prisma/schema.prisma` (español, snake_case, UUID v7). Reglas adicionales (FK por sucursal, registros inmutables, sin doble cobro, reservas sin solaparse) en `backend/prisma/sql/reglas-base.sql`.
