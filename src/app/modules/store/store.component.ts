import { Component, inject, OnInit } from '@angular/core';
import { HomeService } from '../home/home.service';
import { lastValueFrom } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { SearchPipe } from './search.pipe';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { DecimalPipe, NgClass, NgOptimizedImage } from '@angular/common';
import { CHRISTMAS_THEME } from './christmas/christmas.config';
import { ChristmasDecorComponent } from './christmas/christmas-decor.component';
import { ChristmasAudioComponent } from './christmas/christmas-audio.component';
import { RuletaModalComponent } from './ruleta/ruleta-modal.component';

@Component({
  selector: 'app-store',
  standalone: true,
  imports: [FormsModule, DropdownModule, SearchPipe, ProgressSpinnerModule, NgClass, NgOptimizedImage, DecimalPipe, ChristmasDecorComponent, ChristmasAudioComponent, RuletaModalComponent],
  templateUrl: './store.component.html',
  styleUrls: ['./store.component.css', './christmas/christmas-theme.css'],
  host: {
    class: 'h-full',
    '[class.christmas-theme]': 'christmas.enabled'
  }
})
export class StoreComponent implements OnInit {

  private service: HomeService = inject(HomeService);

  readonly christmas = CHRISTMAS_THEME;

  list: any = [];

  seleccionado: any = null;
  viewMap: boolean = false;
  ordenSeleccionado!: any;

  searchTerm: string = '';

  opcionesOrden = [
    { label: 'Descuento: Mayor a Menor', value: 'descPromo' },
    { label: 'Descuento: Menor a Mayor', value: 'ascPromo' },
    { label: 'Precio: Mayor a Menor', value: 'desc' },
    { label: 'Precio: Menor a Mayor', value: 'asc' },
    { label: 'Nombre: A-Z', value: 'nombreAsc' },
    { label: 'Nombre: Z-A', value: 'nombreDesc' }
  ];
  selectCategory = 'peluche';

  loading = false;

  categories = [
    { key: 'juguete', label: 'Juguetes', emoji: '🎮' },
    { key: 'vehiculos', label: 'Vehículos', emoji: '🚗' },
    { key: 'peluche', label: 'Peluches', emoji: '🧸' },
    { key: 'amigurumi', label: 'Amigurumis', emoji: '🎀' },
    { key: 'bebes', label: 'Bebés', emoji: '🍼' },
    { key: 'otro', label: 'Varios', emoji: '🎁' },
  ];

  categoriesObj: any = {
    juguete: 'Juguetes',
    peluche: 'Peluches',
    amigurumi: 'Amigurumis',
    bebes: 'Bebes',
    otro: 'Varios',
    vehiculos: 'Vehículos'
  }
  categoryStyles: any = {
    juguete: 'bg-blue-100 text-blue-700 border-blue-300',
    vehiculos: 'bg-orange-100 text-orange-700 border-orange-300',
    peluche: 'bg-pink-100 text-pink-700 border-pink-300',
    amigurumi: 'bg-purple-100 text-purple-700 border-purple-300',
    bebes: 'bg-emerald-100 text-emerald-700 border-emerald-300',
    otro: 'bg-gray-100 text-gray-700 border-gray-300'
  };

  viewPromotion = false;

  viewRuleta = false;

  private debounceTimer: any;

  isModePromotion = true;

  calcularPrecioFinal(precio: number, descuento: number) {
    return precio - (precio * descuento) / 100;
  }

  abrirModal(peluche: any) {
    this.seleccionado = peluche;
  }

  cerrarModal() {
    this.seleccionado = null;
  }

  ngOnInit() {
    this.getData()
  }
  async getData() {
    this.loading = true;
    this.searchTerm = '';
    try {
      this.list = await lastValueFrom(this.service.getProductStore(this.selectCategory))
      this.loading = false;
    } catch (e) {
      console.log(e)
      this.loading = false;
    }

  }

  ordenarPeluches() {
    switch (this.ordenSeleccionado.value) {
      case 'descPromo':
        this.list.sort((a: any, b: any) => b.descuento - a.descuento);
        break;
      case 'ascPromo':
        this.list.sort((a: any, b: any) => a.descuento - b.descuento);
        break;
      case 'desc':
        this.list.sort((a: any, b: any) => b.precio - a.precio);
        break;
      case 'asc':
        this.list.sort((a: any, b: any) => a.precio - b.precio);
        break;
      case 'nombreAsc':
        this.list.sort((a: any, b: any) => (a.nombre || '').localeCompare(b.nombre || ''));
        break;
      case 'nombreDesc':
        this.list.sort((a: any, b: any) => (b.nombre || '').localeCompare(a.nombre || ''));
        break;

    }

  }


  onSearchChange() {
    clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => {
      if (this.searchTerm === '') {
        this.getData()
      } else {
        this.onSearch();
      }

    }, 800
    );
  }

  async onSearch() {
    this.loading = true;
    try {
      this.list = await lastValueFrom(this.service.getProductStoreBySearchWithTag(this.searchTerm))
      this.loading = false;
    } catch (e) {
      console.log(e)
      this.loading = false;
    }
  }

  scrollToStore() {
    const element = document.querySelector('.category-nav');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
