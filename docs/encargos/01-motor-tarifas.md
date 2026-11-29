# Encargo 01 — Motor de cálculo del tiempo de mesa

> Nota (2026-11-28): encargo histórico. Las rutas `apps/api`, `apps/web` y `packages/shared` pasaron a `backend/`, `frontend/` y `shared/` con carpetas por capa (ver README).

**Agente:** Claude CLI (sonnet) · **Archivos que puede tocar:** `packages/shared/src/reglas/tarifa.ts`, `packages/shared/src/reglas/tarifa.test.ts` y nada más.

## Objetivo

Función pura, sin dependencias, que calcule cuánto se cobra por el tiempo de una mesa. Se usa igual en el navegador (cronómetro y "en 3 min pasa a Bs 40") y en el servidor (cobro real).

## API exacta (respetar nombres)

```ts
export type ModalidadTiempo = 'LIBRE' | 'FIJO' | 'PREPAGO';
export type ModalidadTarifa = 'POR_HORA' | 'PAQUETE' | 'SIN_TIEMPO';
export type CruceFranja = 'PRORRATEO' | 'PRECIO_INICIO';

export interface FranjaTarifa {
  nombre: string;
  diasSemana: number[];      // 1=lunes … 7=domingo
  horaInicio: string;        // "HH:mm" (puede cruzar medianoche: 18:00 → 02:00)
  horaFin: string;
  precioHora: number;        // Bs
}

export interface TarifaAplicada {
  modalidad: ModalidadTarifa;
  minutosBloque: number;     // ej. 15
  minutosTolerancia: number; // ej. 5
  minutosMinimo: number;     // ej. 30
  redondeo: number;          // ej. 0.5 (0 = sin redondeo)
  precioPaquete?: number | null;
  minutosPaquete?: number | null;
  franjas: FranjaTarifa[];
  cruceFranja: CruceFranja;  // por defecto PRORRATEO
  zonaHoraria: string;       // "America/La_Paz" (UTC-4 fijo, sin horario de verano)
}

export interface IntervaloPausa { inicio: Date; fin: Date | null; }

export interface EntradaCalculoTiempo {
  inicio: Date;
  fin: Date;                       // "ahora" si sigue en juego
  pausas: IntervaloPausa[];        // una pausa abierta (fin null) se cierra en `fin`
  modalidad: ModalidadTiempo;
  minutosContratados?: number | null; // FIJO y PREPAGO
  tarifa: TarifaAplicada;
}

export interface ResultadoCalculoTiempo {
  minutosJugados: number;      // reales sin pausas, redondeado hacia abajo
  minutosCobrados: number;
  monto: number;               // Bs, 2 decimales
  detalle: Array<{ franja: string; minutos: number; precioHora: number; monto: number }>;
  excedeContratado: boolean;   // FIJO/PREPAGO: se pasó del tiempo pagado
  minutosExcedidos: number;
  /** Cuándo cambia el monto si sigue corriendo (para "en 3 min pasa a Bs 40") */
  proximoCambio: { minutosFaltantes: number; montoSiguiente: number } | null;
}

export function calcularCobroTiempo(e: EntradaCalculoTiempo): ResultadoCalculoTiempo;
```

## Reglas

1. **Minutos jugados** = (fin − inicio) − pausas, en minutos enteros hacia abajo.
2. **Mínimo:** si jugados ≤ mínimo → se cobran `minutosMinimo`.
3. **Bloques con tolerancia:** `bloques = floor(m / bloque)`, `resto = m − bloques·bloque`; si `resto > tolerancia` se suma un bloque. `minutosCobrados = max(minimo, bloques·bloque)`.
4. **FIJO / PREPAGO:** `m = max(jugados, contratados)` y luego regla 3. `excedeContratado` = jugados > contratados.
5. **PAQUETE:** hasta `minutosPaquete` se cobra `precioPaquete`; el excedente se cobra con las reglas 2–3 sobre el excedente (sin mínimo) usando las franjas.
6. **SIN_TIEMPO:** monto 0.
7. **Franjas:** PRORRATEO = cada minuto cobrado se valora con el precio de la franja vigente en ese minuto (los minutos cobrados de más por bloque/mínimo se valoran con la franja del último minuto jugado). PRECIO_INICIO = todo al precio de la franja del inicio. Si ningún tramo cubre un minuto, usar la franja más cara (y no fallar).
8. **Redondeo:** el monto final se redondea **hacia arriba** al múltiplo de `redondeo` (0 = solo a 2 decimales). Trabajar en centavos enteros para no tener errores de coma flotante.
9. **proximoCambio:** recorrer minuto a minuto (máx. 240) desde `fin` hasta que cambie el monto.

## Casos de prueba obligatorios (Vitest), tarifa noche Bs 20/h, bloque 15, tolerancia 5, mínimo 30, redondeo 0

| Jugado | Monto |
| --- | --- |
| 0:20 | 10,00 (mínimo 30 min) |
| 0:30 | 10,00 |
| 1:04 | 20,00 (dentro de tolerancia) |
| 1:06 | 25,00 (+1 bloque) |
| 1:11 | 25,00 y próximo cambio a Bs 30 en 9 min |
| 1:21 | 30,00 (+2 bloques) |
| 2:00 | 40,00 |

Además: pausa de 8 min descontada; FIJO 1 h jugado 0:40 → 20; FIJO 1 h jugado 1:11 → 25 con `excedeContratado`; PAQUETE Bs 150 / 3 h jugado 3:20 → 150 + excedente; cruce día (Bs 15, 09:00–18:00) → noche (Bs 20, 18:00–02:00) de 17:30 a 18:30 con PRORRATEO = 17,50 y PRECIO_INICIO = 15,00; franja que cruza medianoche; redondeo 0,50 hacia arriba.

## Terminado cuando

`pnpm --filter @taco/shared test` y `pnpm --filter @taco/shared typecheck` pasan. Sin dependencias nuevas.
