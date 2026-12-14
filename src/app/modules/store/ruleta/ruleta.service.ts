import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export type PremioKey = 'DESC_5' | 'SIGUE' | 'DESC_10' | 'CONSUELO' | 'DESC_15' | 'LLAVERO' | 'VUELVE';
export type PremioTipo = 'DESCUENTO' | 'OBSEQUIO' | 'NINGUNO';

export interface PremioPublico {
  key: PremioKey;
  etiqueta: string;
  peso: number;
  tipo: PremioTipo;
  porcentaje: number | null;
}

export interface RuletaConfig {
  campania: { codigo: string; nombre: string; inicio: string; fin: string; activa: boolean };
  premios: PremioPublico[];
  reglas: string[];
  whatsappTienda: string;
}

export interface CuponGanado {
  codigo: string;
  tipo: 'DESCUENTO' | 'OBSEQUIO';
  porcentaje: number | null;
  topeBs: number;
  compraMinimaBs: number;
  venceEn: string;
  obsequio: string | null;
  condiciones: string[];
}

export interface ResultadoGiro {
  premio: { key: PremioKey; etiqueta: string; tipo: PremioTipo; porcentaje: number | null; mensaje: string };
  cupon: CuponGanado | null;
  /** Giro de prueba del personal (no registrado, cupón no canjeable). */
  prueba?: boolean;
  /** Resultado de un número que ya había participado (código enmascarado). */
  repetido?: boolean;
}

export interface Verificacion {
  participo: boolean;
  prueba?: boolean;
  resultado?: ResultadoGiro;
}

const API = `${environment.host}/ruleta`;

/** Toda la lógica de premios, probabilidades y bloqueo vive en el backend. */
@Injectable({ providedIn: 'root' })
export class RuletaService {
  private http = inject(HttpClient);

  config(): Observable<RuletaConfig> {
    return this.http.get<RuletaConfig>(`${API}/config`);
  }

  verificar(telefono: string): Observable<Verificacion> {
    return this.http.post<Verificacion>(`${API}/verificar`, { telefono });
  }

  girar(telefono: string): Observable<ResultadoGiro> {
    return this.http.post<ResultadoGiro>(`${API}/girar`, { telefono });
  }
}
