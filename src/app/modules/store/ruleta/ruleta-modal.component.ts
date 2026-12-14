import {
  ChangeDetectionStrategy, Component, computed, ElementRef, HostListener, inject, OnDestroy, OnInit,
  output, signal, viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ResultadoGiro, RuletaService } from './ruleta.service';
import {
  anguloBajoIndicador, CENTRO, construirSegmentos, curvaGiro, punto, rotacionObjetivo, Segmento, segmentoEn,
} from './ruleta-geometry';
import { RuletaSonido } from './ruleta-sound';

type Estado = 'cargando' | 'error-config' | 'formulario' | 'verificando' | 'girando' | 'resultado';
type Reaccion = 'idle' | 'girando' | 'feliz' | 'wow' | 'triste';

interface PiezaConfeti {
  x: number;
  delay: number;
  dur: number;
  color: string;
  rot: number;
  w: number;
  h: number;
  drift: number;
}

const COLORES_CONFETI = ['#1565C0', '#EC407A', '#FFD600', '#00ACC1', '#8E24AA', '#ffffff'];
const LOGO = '/assets/imagenes/logo-transparent.png';
const MASCOTA = '/assets/imagenes/mascota-monstruito.webp';

@Component({
  selector: 'app-ruleta-modal',
  standalone: true,
  templateUrl: './ruleta-modal.component.html',
  styleUrl: './ruleta-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuletaModalComponent implements OnInit, OnDestroy {
  readonly cerrar = output<void>();

  private api = inject(RuletaService);
  private indicador = viewChild<ElementRef<HTMLElement>>('indicador');
  private input = viewChild<ElementRef<HTMLInputElement>>('telefonoInput');

  readonly logo = LOGO;
  readonly mascota = MASCOTA;
  readonly centro = CENTRO;

  readonly estado = signal<Estado>('cargando');
  readonly segmentos = signal<Segmento[]>([]);
  readonly campaniaActiva = signal(true);
  readonly telefono = signal('');
  readonly error = signal<string | null>(null);
  readonly rotacion = signal(0);
  readonly resultado = signal<ResultadoGiro | null>(null);
  readonly confeti = signal<PiezaConfeti[]>([]);
  readonly silenciado = signal(false);
  readonly copiado = signal(false);
  readonly whatsappTienda = signal<string | null>(null);

  /** Un degradado por tipo de premio (las casillas se repiten). */
  readonly gradientes = computed(() => {
    const vistos = new Map<string, Segmento>();
    for (const s of this.segmentos()) if (!vistos.has(s.key)) vistos.set(s.key, s);
    return [...vistos.values()];
  });

  readonly telefonoValido = computed(() => /^[67]\d{7}$/.test(this.telefono()));
  readonly ocupado = computed(() => this.estado() === 'verificando' || this.estado() === 'girando');
  readonly especial = computed(() => this.resultado()?.premio.key === 'DESC_15');
  readonly reaccion = computed<Reaccion>(() => {
    if (this.estado() === 'girando') return 'girando';
    const r = this.resultado();
    if (this.estado() !== 'resultado' || !r) return 'idle';
    if (r.premio.key === 'DESC_15') return 'wow';
    return r.premio.tipo === 'NINGUNO' ? 'triste' : 'feliz';
  });
  readonly segmentoBajoIndicador = computed(() =>
    this.segmentos().length ? segmentoEn(this.segmentos(), anguloBajoIndicador(this.rotacion())).key : null,
  );

  /** 24 luces LED alrededor del aro. */
  readonly leds = Array.from({ length: 24 }, (_, i) => {
    const [x, y] = punto(i * 15, 191);
    return { x, y };
  });

  private sonido = new RuletaSonido();
  private raf = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private readonly movimientoReducido =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  ngOnInit(): void {
    void this.cargarConfig();
  }

  async cargarConfig(): Promise<void> {
    this.estado.set('cargando');
    this.error.set(null);
    try {
      const cfg = await firstValueFrom(this.api.config());
      this.segmentos.set(construirSegmentos(cfg.premios));
      this.campaniaActiva.set(cfg.campania.activa);
      this.whatsappTienda.set(cfg.whatsappTienda || null);
      this.estado.set('formulario');
      this.timers.push(setTimeout(() => this.input()?.nativeElement.focus(), 60));
    } catch {
      this.estado.set('error-config');
      this.error.set('No pudimos cargar la ruleta. Revisa tu conexión e inténtalo de nuevo.');
    }
  }

  onTelefono(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const limpio = el.value.replace(/\D/g, '').slice(0, 8);
    el.value = limpio;
    this.telefono.set(limpio);
    this.error.set(null);
  }

  async jugar(): Promise<void> {
    if (this.estado() !== 'formulario' || !this.campaniaActiva()) return;
    if (!this.telefonoValido()) {
      this.error.set('Ingresa un celular boliviano de 8 dígitos que empiece con 6 o 7.');
      return;
    }
    this.sonido.desbloquear(); // primer audio solo tras el clic del usuario
    this.estado.set('verificando');
    this.error.set(null);
    try {
      const v = await firstValueFrom(this.api.verificar(this.telefono()));
      if (v.participo) {
        if (v.resultado) {
          // Ya participó: se muestra lo que le salió, sin nuevo sorteo.
          this.animarGiro(v.resultado, { vueltas: 2, duracion: 2200, celebrar: false });
        } else {
          this.error.set('Este número ya participó en esta campaña. ¡Gracias por jugar!');
          this.estado.set('formulario');
        }
        return;
      }
      const resultado = await firstValueFrom(this.api.girar(this.telefono()));
      this.animarGiro(resultado);
    } catch (e) {
      this.error.set(this.mensajeError(e));
      this.estado.set('formulario');
    }
  }

  alternarSonido(): void {
    this.silenciado.update((v) => !v);
    this.sonido.silenciado = this.silenciado();
    if (!this.silenciado()) this.sonido.desbloquear();
  }

  async copiarCupon(): Promise<void> {
    const codigo = this.resultado()?.cupon?.codigo;
    if (!codigo) return;
    try {
      await navigator.clipboard.writeText(codigo);
    } catch {
      const t = document.createElement('textarea');
      t.value = codigo;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    this.copiado.set(true);
    this.timers.push(setTimeout(() => this.copiado.set(false), 2000));
  }

  /** No se permite cerrar mientras se registra o gira: el resultado ya es definitivo en el servidor. */
  intentarCerrar(): void {
    if (this.ocupado()) return;
    this.cerrar.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.intentarCerrar();
  }

  /** Transformación de cada etiqueta: texto radial, siempre legible. */
  transformEtiqueta(s: Segmento): string {
    const giro = s.medio <= 180 ? s.medio - 90 : s.medio + 90;
    return `rotate(${giro.toFixed(2)} ${CENTRO} ${CENTRO})`;
  }

  xEtiqueta(s: Segmento, r: number): number {
    return s.medio <= 180 ? CENTRO + r : CENTRO - r;
  }

  vence(fecha: string): string {
    return new Date(fecha).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /** Abre WhatsApp con el cupón ya escrito, dirigido al número de la tienda (requiere el clic del usuario). */
  enviarWhatsapp(): void {
    const r = this.resultado();
    const tienda = this.whatsappTienda();
    if (!r?.cupon || !tienda || r.repetido) return;
    const c = r.cupon;
    const premio = c.tipo === 'OBSEQUIO' && c.obsequio !== `${r.premio.etiqueta} Play Land` ? `${r.premio.etiqueta} (${c.obsequio})` : r.premio.etiqueta;
    const texto = [
      `${r.prueba ? '[PRUEBA] ' : ''}¡Hola Play Land! 🎡 Participé en "¡Gira y gana!" y gané: ${premio}.`,
      `🎟️ Mi cupón: ${c.codigo}`,
      `📱 Mi celular: ${this.telefono()}`,
      `📅 Válido hasta: ${this.vence(c.venceEn)}`,
    ].join('\n');
    window.open(`https://wa.me/${tienda}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }

  private animarGiro(r: ResultadoGiro, opciones: { vueltas?: number; duracion?: number; celebrar?: boolean } = {}): void {
    // El premio aparece en varias casillas: se elige una al azar.
    const casillas = this.segmentos().filter((s) => s.key === r.premio.key);
    const seg = casillas[Math.floor(Math.random() * casillas.length)];
    if (!seg) {
      this.finalizar(r, opciones.celebrar ?? true);
      return;
    }
    this.estado.set('girando');
    const inicio = this.rotacion();
    const fin = rotacionObjetivo(inicio, seg, this.movimientoReducido ? 1 : (opciones.vueltas ?? 7));
    const duracion = this.movimientoReducido ? 1200 : (opciones.duracion ?? 6500);
    const t0 = performance.now();
    let ultimo = Math.floor(anguloBajoIndicador(inicio) / (360 / this.segmentos().length));

    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - t0) / duracion);
      const rot = inicio + (fin - inicio) * curvaGiro(t);
      this.rotacion.set(rot);
      const indice = Math.floor(anguloBajoIndicador(rot) / (360 / this.segmentos().length));
      if (indice !== ultimo) {
        ultimo = indice;
        this.sonido.tic();
        this.indicador()?.nativeElement.animate(
          [{ transform: 'translateX(-50%) rotate(-16deg)' }, { transform: 'translateX(-50%) rotate(0)' }],
          { duration: 140, easing: 'ease-out' },
        );
      }
      if (t < 1) {
        this.raf = requestAnimationFrame(paso);
      } else {
        this.finalizar(r, opciones.celebrar ?? true);
      }
    };
    this.raf = requestAnimationFrame(paso);
  }

  private finalizar(r: ResultadoGiro, celebrar = true): void {
    this.resultado.set(r);
    this.estado.set('resultado');
    if (!celebrar) return;
    const gana = r.premio.tipo !== 'NINGUNO';
    this.sonido.campanitas(r.premio.key === 'DESC_15' ? 'especial' : gana ? 'premio' : 'sin-premio');
    if (gana && !this.movimientoReducido) this.lanzarConfeti(r.premio.key === 'DESC_15' ? 150 : 70);
  }

  private lanzarConfeti(n: number): void {
    this.confeti.set(
      Array.from({ length: n }, () => ({
        x: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 2.2 + Math.random() * 1.6,
        color: COLORES_CONFETI[Math.floor(Math.random() * COLORES_CONFETI.length)],
        rot: Math.random() * 360,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        drift: (Math.random() - 0.5) * 160,
      })),
    );
    this.timers.push(setTimeout(() => this.confeti.set([]), 4500));
  }

  private mensajeError(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      const msg = typeof e.error?.message === 'string' ? e.error.message : null;
      if (e.status === 0) return 'No pudimos conectar con Play Land. Inténtalo de nuevo.';
      if (e.status === 409) return msg ?? 'Este número ya participó en esta campaña.';
      if (e.status === 403) return 'La campaña no está activa en este momento.';
      if (e.status === 429) return 'Demasiados intentos. Inténtalo más tarde.';
      if (e.status === 400 && msg) return msg;
    }
    return 'Ocurrió un problema. Inténtalo de nuevo.';
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
    this.sonido.cerrar();
  }
}
