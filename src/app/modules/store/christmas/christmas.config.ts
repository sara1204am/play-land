/**
 * Configuración central del tema navideño de la tienda.
 * Para desactivar toda la decoración navideña basta con poner `enabled: false`.
 */
export const CHRISTMAS_THEME = {
  enabled: true,
  assetsPath: '/assets/navidad',
  /** Efecto de campanitas original (sintetizado para Play Land), 5 s. */
  audioSrc: '/assets/navidad/campanitas.mp3',
  /** Duración máxima de reproducción del efecto, en milisegundos. */
  audioMaxMs: 5000,
} as const;
