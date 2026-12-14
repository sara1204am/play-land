import { PremioKey, PremioPublico } from './ruleta.service';

/** Ángulos en grados, sentido horario, 0° = indicador superior. */
export interface Segmento {
  key: PremioKey;
  inicio: number;
  fin: number;
  medio: number;
  path: string;
  textos: TextoSegmento[];
  colorA: string;
  colorB: string;
  texto: string;
}

/** Texto radial: `r` = distancia al centro, `off` = desplazamiento perpendicular (líneas). */
export interface TextoSegmento {
  t: string;
  r: number;
  size: number;
  off?: number;
}

export const CENTRO = 200;
export const RADIO = 180;

/** Etiquetas pensadas para casillas angostas (15°), con texto radial. */
const ESTILO: Record<PremioKey, { a: string; b: string; texto: string; textos: TextoSegmento[] }> = {
  DESC_5: { a: '#1565C0', b: '#42A5F5', texto: '#ffffff', textos: [{ t: '5%', r: 150, size: 19 }, { t: 'DCTO', r: 102, size: 10 }] },
  SIGUE: { a: '#00838F', b: '#26C6DA', texto: '#ffffff', textos: [{ t: 'SIGUE', r: 118, size: 10, off: -6 }, { t: 'PARTICIPANDO', r: 118, size: 8, off: 6 }] },
  DESC_10: { a: '#C2185B', b: '#F06292', texto: '#ffffff', textos: [{ t: '10%', r: 148, size: 18 }, { t: 'DCTO', r: 102, size: 10 }] },
  CONSUELO: { a: '#6A1B9A', b: '#BA68C8', texto: '#ffffff', textos: [{ t: '🎁', r: 154, size: 16 }, { t: 'PREMIO', r: 108, size: 9, off: -6 }, { t: 'CONSUELO', r: 108, size: 9, off: 6 }] },
  DESC_15: { a: '#FFB300', b: '#FFE57F', texto: '#0D2B54', textos: [{ t: '15%', r: 148, size: 18 }, { t: '¡ESPECIAL!', r: 100, size: 8 }] },
  LLAVERO: { a: '#E65100', b: '#FF9800', texto: '#ffffff', textos: [{ t: '🔑', r: 154, size: 16 }, { t: 'LLAVERO', r: 108, size: 9 }] },
  VUELVE: { a: '#BBDEFB', b: '#ffffff', texto: '#0D47A1', textos: [{ t: 'VUELVE A', r: 114, size: 9, off: -6 }, { t: 'PARTICIPAR', r: 114, size: 9, off: 6 }] },
};

/** Número de casillas iguales de la ruleta. */
export const TOTAL_CASILLAS = 24;

/**
 * Cuántas casillas le tocan a cada premio: proporcional a su probabilidad
 * (método del mayor resto), con al menos una casilla por premio.
 * Con 35/20/8/24/2/1/10 y 24 casillas → 8/5/2/5/1/1/2.
 */
export function repartirCasillas(premios: PremioPublico[], total = TOTAL_CASILLAS): Map<PremioKey, number> {
  const suma = premios.reduce((s, p) => s + p.peso, 0);
  const exactos = premios.map((p) => (p.peso / suma) * total);
  const cuentas = exactos.map((x) => Math.max(1, Math.floor(x)));
  const restos = exactos.map((x, i) => (cuentas[i] > Math.floor(x) ? -1 : x - Math.floor(x)));
  let asignadas = cuentas.reduce((a, b) => a + b, 0);
  const orden = restos.map((r, i) => [r, i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; asignadas < total; k = (k + 1) % orden.length) {
    cuentas[orden[k][1]]++;
    asignadas++;
  }
  while (asignadas > total) {
    const i = cuentas.indexOf(Math.max(...cuentas));
    cuentas[i]--;
    asignadas--;
  }
  return new Map(premios.map((p, i) => [p.key, cuentas[i]]));
}

/** Mezcla aleatoria evitando dos casillas iguales seguidas (también entre la última y la primera). */
export function mezclarCasillas(cuentas: Map<PremioKey, number>, azar: () => number = Math.random): PremioKey[] {
  const base: PremioKey[] = [];
  cuentas.forEach((n, k) => { for (let i = 0; i < n; i++) base.push(k); });
  const valida = (l: PremioKey[]) => l.every((k, i) => k !== l[(i + 1) % l.length]);
  let mejor = base.slice();
  for (let intento = 0; intento < 500; intento++) {
    const l = base.slice();
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    if (valida(l)) return l;
    mejor = l;
  }
  return mejor;
}

export function punto(angulo: number, r: number): [number, number] {
  const rad = (angulo * Math.PI) / 180;
  return [CENTRO + r * Math.sin(rad), CENTRO - r * Math.cos(rad)];
}

/**
 * Casillas del mismo ancho: los premios más probables aparecen más veces,
 * mezclados al azar. El premio real siempre lo decide el backend.
 */
export function construirSegmentos(premios: PremioPublico[], azar: () => number = Math.random): Segmento[] {
  const orden = mezclarCasillas(repartirCasillas(premios), azar);
  const ancho = 360 / orden.length;
  return orden.map((key, i) => {
    const inicio = i * ancho;
    const fin = inicio + ancho;
    const [x1, y1] = punto(inicio, RADIO);
    const [x2, y2] = punto(fin, RADIO);
    const e = ESTILO[key];
    return {
      key,
      inicio,
      fin,
      medio: (inicio + fin) / 2,
      path: `M ${CENTRO} ${CENTRO} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RADIO} ${RADIO} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`,
      textos: e.textos,
      colorA: e.a,
      colorB: e.b,
      texto: e.texto,
    };
  });
}

export const mod360 = (a: number) => ((a % 360) + 360) % 360;

/** Ángulo de la ruleta que queda bajo el indicador para una rotación dada. */
export function anguloBajoIndicador(rotacion: number): number {
  return mod360(-rotacion);
}

export function segmentoEn(segmentos: Segmento[], angulo: number): Segmento {
  const a = mod360(angulo);
  return segmentos.find((s) => a >= s.inicio && a < s.fin) ?? segmentos[segmentos.length - 1];
}

/**
 * Rotación final para que el indicador quede dentro del segmento ganador,
 * lejos de los bordes, tras `vueltas` vueltas completas.
 */
export function rotacionObjetivo(rotacionActual: number, seg: Segmento, vueltas: number, azar = Math.random()): number {
  const margen = Math.min(0.25, 2 / Math.max(seg.fin - seg.inicio, 1));
  const theta = seg.inicio + (seg.fin - seg.inicio) * (margen + (1 - 2 * margen) * azar);
  const delta = mod360(-theta - rotacionActual);
  return rotacionActual + vueltas * 360 + delta;
}

/**
 * Curva de giro: acelera (cuadrática) durante el primer 15 % y luego frena
 * suavemente (cúbica), con velocidad continua entre ambas fases.
 */
export function curvaGiro(t: number): number {
  const a = 0.15;
  const c = 3 / (2 * a + a * a);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < a) return c * t * t;
  const fa = c * a * a;
  const u = (t - a) / (1 - a);
  return fa + (1 - fa) * (1 - Math.pow(1 - u, 3));
}
