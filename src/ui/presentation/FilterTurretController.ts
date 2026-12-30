/**
 * Siliquarium Presentation UI Controller
 * FilterTurretController: Camera-locked 5-Stain Filter Turret for switching
 * strictly orthogonal biological microscopy layers (Morphology, GRN Histology,
 * Bioenergetic PMF, Neuromotor Dye, Ecological Interactome) with zero camera drift.
 */

import { FilterTurretStain } from '../../visualizers/scivis/SemanticZoomOrganismRenderer.js';

export interface IFilterTurretCallbacks {
  readonly onStainChanged: (stain: FilterTurretStain) => void;
}

interface IStainDef {
  readonly id: FilterTurretStain;
  readonly label: string;
  readonly accent: string;
  readonly title: string;
}

const STAIN_DEFS: readonly IStainDef[] = [
  { id: 'morphology', label: '1. Morphology', accent: '#34d399', title: 'Brightfield organism envelopes & clickable golden organelle pods' },
  { id: 'grn', label: '2. GRN Tissue', accent: '#7dd3fc', title: 'Differentiated organ zones: Shield rim, Feeder core, Pacemaker hubs' },
  { id: 'bioenergetic', label: '3. Bioenergetic', accent: '#facc15', title: 'Vent plume & circular per-cell battery voltage charge arcs' },
  { id: 'neuromotor', label: '4. Neuromotor', accent: '#38bdf8', title: 'Desaturated tissue isolating nerve comet waves, muscle bands & wake' },
  { id: 'interactome', label: '5. Interactome', accent: '#fb7185', title: 'Directional predation siphons, kleptoplasty pods, syntrophy & scavenging' }
];

export class FilterTurretController {
  private activeStain: FilterTurretStain = 'morphology';
  private container: HTMLElement | null = null;
  private readonly callbacks: IFilterTurretCallbacks;

  constructor(callbacks: IFilterTurretCallbacks) {
    this.callbacks = callbacks;
    this.mount();
  }

  public getStain(): FilterTurretStain {
    return this.activeStain;
  }

  public setStain(stain: FilterTurretStain): void {
    this.activeStain = stain;
    this.syncButtons();
    this.callbacks.onStainChanged(stain);
  }

  private mount(): void {
    if (typeof document === 'undefined') return;
    let host = document.getElementById('filter-turret-bar');
    if (!host) {
      host = document.createElement('div');
      host.id = 'filter-turret-bar';
      host.style.cssText = [
        'position:fixed', 'top:58px', 'left:16px', 'z-index:26',
        'display:flex', 'align-items:center', 'gap:4px', 'padding:4px 6px',
        'background:rgba(7,13,25,0.92)', 'border:1px solid rgba(56,189,248,0.34)',
        'border-radius:9px', 'backdrop-filter:blur(8px)', 'font-family:monospace'
      ].join(';');
      document.body.appendChild(host);
    }
    this.container = host;
    this.buildButtons();
    this.syncButtons();
  }

  private buildButtons(): void {
    if (!this.container) return;
    this.container.innerHTML = '';

    const tag = document.createElement('span');
    tag.textContent = 'STAIN:';
    tag.style.cssText = 'color:#94a3b8;font-size:10px;font-weight:700;padding:0 4px;';
    this.container.appendChild(tag);

    for (const def of STAIN_DEFS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.stain = def.id;
      btn.textContent = def.label;
      btn.title = def.title;
      btn.style.cssText = [
        'padding:4px 8px', 'border-radius:6px', 'cursor:pointer',
        'font-size:10.5px', 'font-weight:700', 'font-family:monospace',
        'border:1px solid rgba(100,116,139,0.35)', 'background:#0f172a', 'color:#cbd5e1'
      ].join(';');
      btn.addEventListener('click', () => this.setStain(def.id));
      this.container.appendChild(btn);
    }
  }

  private syncButtons(): void {
    if (!this.container) return;
    const btns = this.container.querySelectorAll<HTMLButtonElement>('button[data-stain]');
    btns.forEach(btn => {
      const def = STAIN_DEFS.find(d => d.id === btn.dataset.stain);
      const active = btn.dataset.stain === this.activeStain;
      btn.style.background = active ? 'rgba(30,58,95,0.95)' : '#0f172a';
      btn.style.color = active ? '#ffffff' : '#94a3b8';
      btn.style.borderColor = active && def ? def.accent : 'rgba(100,116,139,0.35)';
    });
  }
}
