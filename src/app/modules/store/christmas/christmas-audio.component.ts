import { afterNextRender, ChangeDetectionStrategy, Component, OnDestroy, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CHRISTMAS_THEME } from './christmas.config';

/**
 * Invitación navideña con un efecto de campanitas de 5 s.
 * El audio solo se crea y reproduce tras un clic explícito, nunca en bucle,
 * y se detiene automáticamente a los `audioMaxMs`.
 */
@Component({
  selector: 'app-christmas-audio',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './christmas-audio.component.html',
  styleUrl: './christmas-audio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChristmasAudioComponent implements OnDestroy {
  /** Invitación desplegada (true) o minimizada a un botón de campanita (false). */
  readonly open = signal(true);
  readonly playing = signal(false);

  private audio: HTMLAudioElement | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly onEnded = () => this.stop();

  constructor() {
    // Solo precarga el archivo (60 KB) en el navegador para que el clic suene al instante; nunca lo reproduce.
    afterNextRender(() => this.ensureAudio());
  }

  toggle(): void {
    if (this.playing()) {
      this.stop();
    } else {
      this.play();
    }
  }

  dismiss(): void {
    this.open.set(false);
  }

  private play(): void {
    if (this.playing()) return; // evita reproducciones simultáneas

    const audio = this.ensureAudio();
    audio.currentTime = 0;
    this.playing.set(true);

    audio
      .play()
      .then(() => {
        if (!this.playing()) {
          audio.pause();
          return;
        }
        this.clearTimer();
        this.stopTimer = setTimeout(() => this.stop(), CHRISTMAS_THEME.audioMaxMs);
      })
      .catch(() => this.stop());
  }

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio(CHRISTMAS_THEME.audioSrc);
      this.audio.loop = false;
      this.audio.preload = 'auto';
      this.audio.addEventListener('ended', this.onEnded);
    }
    return this.audio;
  }

  stop(): void {
    this.clearTimer();
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
    this.playing.set(false);
  }

  private clearTimer(): void {
    if (this.stopTimer !== null) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.stop();
    if (this.audio) {
      this.audio.removeEventListener('ended', this.onEnded);
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
  }
}
