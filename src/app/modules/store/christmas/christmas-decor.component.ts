import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CHRISTMAS_THEME } from './christmas.config';

interface Flake {
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  icon: boolean;
}

/**
 * Capa decorativa navideña del banner principal (guirnalda, moños, nieve,
 * árboles, regalos y muñeco de nieve). Es puramente visual: no recibe eventos.
 */
@Component({
  selector: 'app-christmas-decor',
  standalone: true,
  templateUrl: './christmas-decor.component.html',
  styleUrl: './christmas-decor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class ChristmasDecorComponent {
  readonly assets = CHRISTMAS_THEME.assetsPath;

  /** Segmentos de la guirnalda; los que no caben quedan recortados. */
  readonly garlandSegments = Array.from({ length: 22 });

  /** Copos con valores fijos (sin aleatoriedad) para un render estable. En móvil se muestran solo los primeros 12. */
  readonly flakes: Flake[] = Array.from({ length: 24 }, (_, i) => ({
    left: ((i * 41) % 100) + (i % 3) * 0.7,
    size: 6 + ((i * 7) % 9),
    duration: 10 + ((i * 5) % 8),
    delay: -((i * 1.9) % 16),
    drift: ((i % 5) - 2) * 16,
    icon: i % 3 === 0,
  }));
}
