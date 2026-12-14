/**
 * Efectos de sonido sintetizados con Web Audio (sin archivos ni librerías).
 * El AudioContext solo se crea tras una interacción del usuario (`desbloquear`).
 */
export class RuletaSonido {
  private ctx: AudioContext | null = null;
  silenciado = false;

  /** Llamar dentro de un manejador de clic. */
  desbloquear(): void {
    if (this.silenciado || typeof window === 'undefined') return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx ??= new Ctor();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** "Tic" del indicador al pasar por cada segmento. */
  tic(): void {
    const ctx = this.listo();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.03);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /** Campanitas al detenerse. `especial` = arpegio más largo para el 15 %. */
  campanitas(tipo: 'premio' | 'especial' | 'sin-premio'): void {
    const ctx = this.listo();
    if (!ctx) return;
    const notas =
      tipo === 'especial' ? [76, 79, 83, 88, 91, 95, 100] : tipo === 'premio' ? [79, 83, 86, 91] : [79, 76];
    const paso = tipo === 'sin-premio' ? 0.22 : 0.12;
    notas.forEach((n, i) => this.campana(ctx, 440 * Math.pow(2, (n - 69) / 12), ctx.currentTime + i * paso));
  }

  cerrar(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  private listo(): AudioContext | null {
    return this.silenciado || !this.ctx || this.ctx.state === 'closed' ? null : this.ctx;
  }

  private campana(ctx: AudioContext, f: number, t: number): void {
    const salida = ctx.createGain();
    salida.gain.value = 0.16;
    salida.connect(ctx.destination);
    for (const [r, a, d] of [[1, 1, 1.4], [2.76, 0.4, 0.7], [5.4, 0.15, 0.35]] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = f * r;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g).connect(salida);
      osc.start(t);
      osc.stop(t + d + 0.05);
    }
  }
}
