/**
 * Motor de cálculo del tiempo de mesa.
 * Función pura y sin dependencias: la usan igual el navegador (cronómetro y aviso
 * de "en 3 min pasa a Bs 40") y el servidor (cobro real).
 */

export type ModalidadTiempo = 'LIBRE' | 'FIJO' | 'PREPAGO';
export type ModalidadTarifa = 'POR_HORA' | 'PAQUETE' | 'SIN_TIEMPO';
export type CruceFranja = 'PRORRATEO' | 'PRECIO_INICIO';

export interface FranjaTarifa {
  nombre: string;
  diasSemana: number[]; // 1=lunes … 7=domingo
  horaInicio: string; // "HH:mm" (puede cruzar medianoche: 18:00 → 02:00)
  horaFin: string;
  precioHora: number; // Bs
}

export interface TarifaAplicada {
  modalidad: ModalidadTarifa;
  minutosBloque: number; // ej. 15
  minutosTolerancia: number; // ej. 5
  minutosMinimo: number; // ej. 30
  redondeo: number; // ej. 0.5 (0 = sin redondeo)
  precioPaquete?: number | null;
  minutosPaquete?: number | null;
  franjas: FranjaTarifa[];
  cruceFranja: CruceFranja; // por defecto PRORRATEO
  zonaHoraria: string; // "America/La_Paz" (UTC-4 fijo, sin horario de verano)
}

export interface IntervaloPausa {
  inicio: Date;
  fin: Date | null;
}

export interface EntradaCalculoTiempo {
  inicio: Date;
  fin: Date; // "ahora" si sigue en juego
  pausas: IntervaloPausa[]; // una pausa abierta (fin null) se cierra en `fin`
  modalidad: ModalidadTiempo;
  minutosContratados?: number | null; // FIJO y PREPAGO
  tarifa: TarifaAplicada;
}

export interface ResultadoCalculoTiempo {
  minutosJugados: number; // reales sin pausas, redondeado hacia abajo
  minutosCobrados: number;
  monto: number; // Bs, 2 decimales
  detalle: Array<{ franja: string; minutos: number; precioHora: number; monto: number }>;
  excedeContratado: boolean; // FIJO/PREPAGO: se pasó del tiempo pagado
  minutosExcedidos: number;
  /** Cuándo cambia el monto si sigue corriendo (para "en 3 min pasa a Bs 40") */
  proximoCambio: { minutosFaltantes: number; montoSiguiente: number } | null;
}

const MS_POR_MINUTO = 60_000;
const MAX_MINUTOS_PROXIMO_CAMBIO = 240;

/** Tramo de tiempo efectivamente jugado, en milisegundos desde la época */
interface Tramo {
  desde: number;
  hasta: number;
}

/** Hora del reloj en la zona horaria del local */
interface HoraLocal {
  diaSemana: number; // 1=lunes … 7=domingo
  minutoDelDia: number; // 0 … 1439
}

/**
 * Quita las pausas del intervalo [inicio, fin]. Las pausas se recortan al intervalo
 * y, si se superponen, el tiempo común se descuenta una sola vez.
 */
function tramosJugados(inicio: number, fin: number, pausas: IntervaloPausa[]): Tramo[] {
  const ordenadas = pausas
    .map((p) => ({
      desde: Math.max(p.inicio.getTime(), inicio),
      hasta: Math.min(p.fin ? p.fin.getTime() : fin, fin),
    }))
    .filter((p) => p.hasta > p.desde)
    .sort((a, b) => a.desde - b.desde);

  const tramos: Tramo[] = [];
  let cursor = inicio;
  for (const pausa of ordenadas) {
    if (pausa.desde > cursor) tramos.push({ desde: cursor, hasta: pausa.desde });
    cursor = Math.max(cursor, pausa.hasta);
  }
  if (fin > cursor) tramos.push({ desde: cursor, hasta: fin });
  return tramos;
}

/**
 * Instante real en que empieza el minuto jugado número `indice` (desde 0).
 * Los minutos posteriores a `fin` se proyectan suponiendo que no hay más pausas.
 */
function instanteDeMinuto(indice: number, tramos: Tramo[], fin: number): number {
  let restante = indice * MS_POR_MINUTO;
  for (const tramo of tramos) {
    const duracion = tramo.hasta - tramo.desde;
    if (restante < duracion) return tramo.desde + restante;
    restante -= duracion;
  }
  return fin + restante;
}

// Crear un Intl.DateTimeFormat es caro y el salón calcula muchas mesas a la vez: uno por zona horaria.
const formatosPorZona = new Map<string, Intl.DateTimeFormat>();

function formatoDeZona(zonaHoraria: string): Intl.DateTimeFormat {
  let formato = formatosPorZona.get(zonaHoraria);
  if (!formato) {
    formato = new Intl.DateTimeFormat('en-US', {
      timeZone: zonaHoraria,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    formatosPorZona.set(zonaHoraria, formato);
  }
  return formato;
}

/** Devuelve un conversor de instantes a día y hora de la zona indicada */
// Consultar Intl por cada minuto jugado era el mayor costo del salón (una partida de 10 h = 600 consultas
// por mesa y por segundo). El desfase de la zona solo cambia en cortes de horario de verano, que caen en
// múltiplos de 15 min: se consulta una vez por cuarto de hora y se reutiliza (también entre llamadas).
const MS_CUARTO_HORA = 900_000;
const MAX_CUARTOS_EN_CACHE = 20_000;
const desfasesPorZona = new Map<string, Map<number, number>>();

function crearRelojLocal(zonaHoraria: string): (instante: number) => HoraLocal {
  const formato = formatoDeZona(zonaHoraria);
  let desfases = desfasesPorZona.get(zonaHoraria);
  if (!desfases) {
    desfases = new Map();
    desfasesPorZona.set(zonaHoraria, desfases);
  }
  if (desfases.size > MAX_CUARTOS_EN_CACHE) desfases.clear();
  const cache = desfases;

  return (instante) => {
    const cuarto = Math.floor(instante / MS_CUARTO_HORA);
    let desfase = cache.get(cuarto);
    if (desfase === undefined) {
      const inicioCuarto = cuarto * MS_CUARTO_HORA;
      const partes = formato.formatToParts(inicioCuarto);
      const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value);
      desfase =
        Date.UTC(valor('year'), valor('month') - 1, valor('day'), valor('hour'), valor('minute')) - inicioCuarto;
      cache.set(cuarto, desfase);
    }
    const local = new Date(instante + desfase);
    const dia = local.getUTCDay();
    return {
      diaSemana: dia === 0 ? 7 : dia,
      minutoDelDia: local.getUTCHours() * 60 + local.getUTCMinutes(),
    };
  };
}

/** "HH:mm" → minutos desde medianoche */
const minutosDeHora = new Map<string, number>();

function aMinutoDelDia(hora: string): number {
  let minutosDelDia = minutosDeHora.get(hora);
  if (minutosDelDia === undefined) {
    const [horas = 0, minutos = 0] = hora.split(':').map(Number);
    minutosDelDia = horas * 60 + minutos;
    minutosDeHora.set(hora, minutosDelDia);
  }
  return minutosDelDia;
}

/**
 * La hora de inicio está incluida y la de fin excluida. En una franja que cruza medianoche,
 * `diasSemana` indica el día en que EMPIEZA: la madrugada del sábado pertenece al viernes.
 * Si inicio y fin son iguales, la franja dura 24 horas.
 */
function franjaCubre(franja: FranjaTarifa, hora: HoraLocal): boolean {
  const desde = aMinutoDelDia(franja.horaInicio);
  const hasta = aMinutoDelDia(franja.horaFin);
  const { diaSemana, minutoDelDia } = hora;

  if (desde < hasta) {
    return franja.diasSemana.includes(diaSemana) && minutoDelDia >= desde && minutoDelDia < hasta;
  }

  const diaAnterior = diaSemana === 1 ? 7 : diaSemana - 1;
  return (
    (minutoDelDia >= desde && franja.diasSemana.includes(diaSemana)) ||
    (minutoDelDia < hasta && franja.diasSemana.includes(diaAnterior))
  );
}

/**
 * Posición de la franja vigente (si se superponen, gana la primera de la lista).
 * Si ninguna cubre la hora, la más cara. -1 solo si no hay franjas.
 */
function indiceFranja(franjas: FranjaTarifa[], hora: HoraLocal): number {
  const vigente = franjas.findIndex((f) => franjaCubre(f, hora));
  if (vigente >= 0) return vigente;

  const mayorPrecio = Math.max(...franjas.map((f) => f.precioHora));
  return franjas.findIndex((f) => f.precioHora === mayorPrecio);
}

/** Regla 3: bloques completos; el resto suma otro bloque solo si SUPERA la tolerancia */
function redondearABloques(minutos: number, tarifa: TarifaAplicada): number {
  const bloque = Math.max(1, tarifa.minutosBloque);
  let bloques = Math.floor(minutos / bloque);
  if (minutos - bloques * bloque > tarifa.minutosTolerancia) bloques += 1;
  return bloques * bloque;
}

/** Bs → centavos enteros, para no arrastrar errores de coma flotante */
function aCentavos(bolivianos: number): number {
  return Math.round(bolivianos * 100);
}

/**
 * Regla 8. `total` viene en sesentavos de centavo (precio por hora en centavos × minutos),
 * así la suma es entera. Devuelve centavos enteros, redondeando hacia arriba al múltiplo pedido.
 */
function redondearTotal(total: number, redondeo: number): number {
  const paso = aCentavos(redondeo);
  if (paso <= 0) return Math.round(total / 60);
  return Math.ceil(total / (paso * 60)) * paso;
}

export function calcularCobroTiempo(e: EntradaCalculoTiempo): ResultadoCalculoTiempo {
  const { tarifa } = e;
  const inicio = e.inicio.getTime();
  const fin = Math.max(e.fin.getTime(), inicio);

  // Regla 1: tiempo transcurrido menos pausas, en minutos enteros hacia abajo
  const tramos = tramosJugados(inicio, fin, e.pausas);
  const jugadoMs = tramos.reduce((suma, t) => suma + (t.hasta - t.desde), 0);
  const minutosJugados = Math.floor(jugadoMs / MS_POR_MINUTO);

  // Regla 4: solo FIJO y PREPAGO tienen tiempo contratado
  const contratados = e.modalidad === 'LIBRE' ? 0 : (e.minutosContratados ?? 0);
  const minutosExcedidos = contratados > 0 ? Math.max(0, minutosJugados - contratados) : 0;
  const base = { minutosJugados, excedeContratado: minutosExcedidos > 0, minutosExcedidos };

  // Regla 6
  if (tarifa.modalidad === 'SIN_TIEMPO') {
    return { ...base, minutosCobrados: 0, monto: 0, detalle: [], proximoCambio: null };
  }

  // Una tarifa PAQUETE sin precio o sin duración se cobra por hora, para no regalar el tiempo
  const paquete =
    tarifa.modalidad === 'PAQUETE' && tarifa.precioPaquete != null && tarifa.minutosPaquete != null
      ? { centavos: aCentavos(tarifa.precioPaquete), minutos: tarifa.minutosPaquete }
      : null;

  const reloj = crearRelojLocal(tarifa.zonaHoraria);
  // Con una sola franja (o ninguna) el reloj no influye: se evita consultar la hora de cada minuto
  const franjaUnica = tarifa.franjas.length <= 1 ? (tarifa.franjas.length === 0 ? -1 : 0) : null;
  const franjaEn = (instante: number) =>
    franjaUnica !== null ? franjaUnica : indiceFranja(tarifa.franjas, reloj(instante));
  const franjaDelInicio = franjaEn(inicio);

  // La franja de cada minuto se calcula una sola vez (la búsqueda del próximo cambio la reutiliza)
  const franjasPorMinuto: number[] = [];
  const franjaDelMinuto = (indice: number) =>
    (franjasPorMinuto[indice] ??= franjaEn(instanteDeMinuto(indice, tramos, fin)));

  /** Calcula el cobro como si se hubieran jugado `jugados` minutos */
  const evaluar = (jugados: number) => {
    const m = Math.max(jugados, contratados);

    // Los minutos [desde, hasta) son los que se valoran con las franjas
    let desde = 0;
    let hasta: number;
    if (paquete) {
      // Regla 5: el excedente va por bloques y tolerancia, sin mínimo
      desde = paquete.minutos;
      hasta = desde + redondearABloques(Math.max(0, m - paquete.minutos), tarifa);
    } else {
      // Reglas 2 y 3
      hasta =
        m <= tarifa.minutosMinimo
          ? tarifa.minutosMinimo
          : Math.max(tarifa.minutosMinimo, redondearABloques(m, tarifa));
    }

    // Regla 7: los minutos cobrados de más toman la franja del último minuto jugado
    const ultimoJugado = Math.max(0, jugados - 1);
    const minutosPorFranja = new Map<number, number>();
    for (let i = desde; i < hasta; i++) {
      const franja =
        tarifa.cruceFranja === 'PRECIO_INICIO' ? franjaDelInicio : franjaDelMinuto(Math.min(i, ultimoJugado));
      minutosPorFranja.set(franja, (minutosPorFranja.get(franja) ?? 0) + 1);
    }

    let total = paquete ? paquete.centavos * 60 : 0;
    for (const [franja, minutos] of minutosPorFranja) {
      total += minutos * aCentavos(tarifa.franjas[franja]?.precioHora ?? 0);
    }

    return { minutosCobrados: hasta, centavos: redondearTotal(total, tarifa.redondeo), minutosPorFranja };
  };

  // Sumas acumuladas de minutos por franja: valorar "jugados + k" cuesta O(franjas) y no O(minutos)
  const ranuras = tarifa.franjas.length + 1; // la ranura 0 es "sin franja" (-1)
  const acumulado: number[][] = Array.from({ length: ranuras }, () => [0]);
  const asegurarAcumulado = (hastaMinuto: number) => {
    for (let i = (acumulado[0]?.length ?? 1) - 1; i < hastaMinuto; i++) {
      const ranura = franjaDelMinuto(i) + 1;
      for (let s = 0; s < ranuras; s++) {
        const fila = acumulado[s] as number[];
        fila.push((fila[i] ?? 0) + (s === ranura ? 1 : 0));
      }
    }
  };

  /** Mismo resultado que `evaluar(jugados).centavos`, sin recorrer minuto a minuto */
  const centavosRapido = (jugados: number): number => {
    const m = Math.max(jugados, contratados);
    let desde = 0;
    let hasta: number;
    if (paquete) {
      desde = paquete.minutos;
      hasta = desde + redondearABloques(Math.max(0, m - paquete.minutos), tarifa);
    } else {
      hasta =
        m <= tarifa.minutosMinimo
          ? tarifa.minutosMinimo
          : Math.max(tarifa.minutosMinimo, redondearABloques(m, tarifa));
    }

    const minutosPorRanura = new Array<number>(ranuras).fill(0);
    if (hasta > desde) {
      if (tarifa.cruceFranja === 'PRECIO_INICIO') {
        minutosPorRanura[franjaDelInicio + 1] = hasta - desde;
      } else {
        const ultimoJugado = Math.max(0, jugados - 1);
        const limite = Math.min(hasta, ultimoJugado + 1);
        if (limite > desde) {
          asegurarAcumulado(limite);
          for (let s = 0; s < ranuras; s++) {
            const fila = acumulado[s] as number[];
            minutosPorRanura[s] = (fila[limite] ?? 0) - (fila[desde] ?? 0);
          }
        }
        // Los minutos cobrados de mas toman la franja del ultimo minuto jugado
        const restantes = hasta - Math.max(desde, ultimoJugado + 1);
        if (restantes > 0) {
          const ranura = franjaDelMinuto(ultimoJugado) + 1;
          minutosPorRanura[ranura] = (minutosPorRanura[ranura] ?? 0) + restantes;
        }
      }
    }

    let total = paquete ? paquete.centavos * 60 : 0;
    for (let s = 0; s < ranuras; s++) {
      total += (minutosPorRanura[s] ?? 0) * aCentavos(tarifa.franjas[s - 1]?.precioHora ?? 0);
    }
    return redondearTotal(total, tarifa.redondeo);
  };

  const actual = evaluar(minutosJugados);

  // El detalle va sin el redondeo final, así que su suma puede ser menor que `monto`
  const detalle: ResultadoCalculoTiempo['detalle'] = [];
  if (paquete) {
    detalle.push({
      franja: 'Paquete',
      minutos: paquete.minutos,
      precioHora: paquete.minutos > 0 ? Math.round((paquete.centavos * 60) / paquete.minutos) / 100 : 0,
      monto: paquete.centavos / 100,
    });
  }
  for (const [indice, minutos] of actual.minutosPorFranja) {
    const franja = tarifa.franjas[indice];
    const precioHora = franja?.precioHora ?? 0;
    detalle.push({
      franja: franja?.nombre ?? 'Sin franja',
      minutos,
      precioHora,
      monto: Math.round((minutos * aCentavos(precioHora)) / 60) / 100,
    });
  }

  // Regla 9: avanzar minuto a minuto desde `fin` hasta que cambie el monto.
  // `minutosFaltantes` es el margen que queda al monto actual: con 1:11 jugados, el último
  // minuto al mismo precio es el 80 (faltan 9) y al completarse el 81 ya se cobra el siguiente.
  let proximoCambio: ResultadoCalculoTiempo['proximoCambio'] = null;
  for (let k = 1; k <= MAX_MINUTOS_PROXIMO_CAMBIO; k++) {
    const siguiente = centavosRapido(minutosJugados + k);
    if (siguiente !== actual.centavos) {
      proximoCambio = { minutosFaltantes: k - 1, montoSiguiente: siguiente / 100 };
      break;
    }
  }

  return {
    ...base,
    minutosCobrados: actual.minutosCobrados,
    monto: actual.centavos / 100,
    detalle,
    proximoCambio,
  };
}

/**
 * Lee la foto de tarifa guardada en `sesion_mesa.tarifa_aplicada` (JSON) y completa lo que falte.
 * La usan el salón, el detalle de la cuenta y el cobro: los tres deben calcular lo mismo.
 */
export function normalizarTarifaAplicada(crudo: unknown, zonaHorariaPorDefecto: string): TarifaAplicada {
  const obj = (crudo && typeof crudo === 'object' ? crudo : {}) as Record<string, unknown>;
  const franjasCrudas: unknown[] = Array.isArray(obj.franjas) ? obj.franjas : [];
  const franjas: FranjaTarifa[] = franjasCrudas.map((item) => {
    const f = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      nombre: typeof f.nombre === 'string' ? f.nombre : 'General',
      diasSemana: Array.isArray(f.diasSemana) ? f.diasSemana.map(Number) : [1, 2, 3, 4, 5, 6, 7],
      horaInicio: typeof f.horaInicio === 'string' ? f.horaInicio : '00:00',
      horaFin: typeof f.horaFin === 'string' ? f.horaFin : '00:00',
      precioHora: Number(f.precioHora ?? 0),
    };
  });

  const modalidad: ModalidadTarifa =
    obj.modalidad === 'POR_HORA' || obj.modalidad === 'PAQUETE' || obj.modalidad === 'SIN_TIEMPO'
      ? obj.modalidad
      : 'POR_HORA';

  return {
    modalidad,
    minutosBloque: Number(obj.minutosBloque ?? 15),
    minutosTolerancia: Number(obj.minutosTolerancia ?? 5),
    minutosMinimo: Number(obj.minutosMinimo ?? 30),
    redondeo: Number(obj.redondeo ?? 0.5),
    precioPaquete: obj.precioPaquete != null ? Number(obj.precioPaquete) : null,
    minutosPaquete: obj.minutosPaquete != null ? Number(obj.minutosPaquete) : null,
    franjas,
    cruceFranja: obj.cruceFranja === 'PRECIO_INICIO' ? 'PRECIO_INICIO' : 'PRORRATEO',
    zonaHoraria: typeof obj.zonaHoraria === 'string' && obj.zonaHoraria.length > 0 ? obj.zonaHoraria : zonaHorariaPorDefecto,
  };
}
