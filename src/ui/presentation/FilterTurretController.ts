/**
 * Siliquarium Presentation UI Controller
 * FilterTurretController: Unified #microscope-optics-dock hosting the canonical
 * 5-Stain Camera-Locked Filter Turret (hotkeys 1-5) and active quantitative
 * stain legend chip. Replaces overlapping legacy BIO-LENS chrome at 1280x720.
 */

import { FilterTurretStain } from '../../visualizers/scivis/SemanticZoomOrganismRenderer.js';

export interface IFilterTurretCallbacks {
  readonly onStainChanged: (stain: FilterTurretStain) => void;
}

interface IStainDef {
  readonly id: FilterTurretStain;
  readonly shortLabel: string;
  readonly fullName: string;
  readonly accent: string;
  readonly legend: string;
}

export const STAIN_DEFS: readonly IStainDef[] = [
  {
    id: 'morphology',
    shortLabel: '1 Morph',
    fullName: 'Morphology & Anatomy',
    accent: '#34d399',
    legend: '● Violet Cuticle • 🟡 Golden Organelle Pod • 🟢 Flatworm Body • ◌ EPS Halo'
  },
  {
    id: 'grn',
    shortLabel: '2 GRN',
    fullName: 'GRN Tissue Histology',
    accent: '#7dd3fc',
    legend: '○ Ice-Blue Shield Rim • ● Amber Feeder Core • ◆ Violet Pacemaker Hub'
  },
  {
    id: 'bioenergetic',
    shortLabel: '3 BioE',
    fullName: 'Bioenergetic',
    accent: '#facc15',
    legend: 'PMF Arc: 🔵 Low (1-59 mV) → 🩵 Mid (60-114 mV) → 🟡 Peak (115-140 mV)'
  },
  {
    id: 'neuromotor',
    shortLabel: '4 Neuro',
    fullName: 'Neuromotor Dye',
    accent: '#38bdf8',
    legend: '◎ Excitable Cell • ─── Neural Tract • ☄ Nerve Comet • 🟠 Muscle Band / Wake'
  },
  {
    id: 'interactome',
    shortLabel: '5 Web',
    fullName: 'Ecological Interactome',
    accent: '#fb7185',
    legend: '🔴 Predator/Siphon • 🟡 Symbiont/Theft • 🟢 Syntrophy • 🟠 Carcass/Scavenge'
  }
];

export class FilterTurretController {
  private activeStain: FilterTurretStain = 'morphology';
  private dockEl: HTMLElement | null = null;
  private legendEl: HTMLElement | null = null;
  private readonly callbacks: IFilterTurretCallbacks;

  constructor(callbacks: IFilterTurretCallbacks) {
    this.callbacks = callbacks;
    this.mount();
    this.bindHotkeys();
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
    document.body.classList.add('optics-dock-active');

    let dock = document.getElementById('microscope-optics-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'microscope-optics-dock';
      dock.style.cssText = [
        'position:fixed', 'top:56px', 'left:12px', 'z-index:34',
        'display:inline-flex', 'align-items:center', 'gap:4px', 'padding:4px 7px',
        'background:rgba(7,13,25,0.94)', 'border:1px solid rgba(56,189,248,0.36)',
        'border-radius:10px', 'backdrop-filter:blur(10px)', 'font-family:monospace',
        'max-width:calc(100vw - 24px)', 'flex-wrap:nowrap'
      ].join(';');
      document.body.appendChild(dock);
    }
    this.dockEl = dock;
    this.buildStainButtons();
    this.mountLegendChip();
    this.syncButtons();
  }

  private buildStainButtons(): void {
    if (!this.dockEl) return;
    let group = document.getElementById('filter-turret-bar');
    if (!group) {
      group = document.createElement('div');
      group.id = 'filter-turret-bar';
      group.style.cssText = 'display:inline-flex;align-items:center;gap:3px;';
      this.dockEl.prepend(group);
    }
    group.innerHTML = '';

    for (const def of STAIN_DEFS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.stain = def.id;
      btn.textContent = def.shortLabel;
      btn.title = `${def.fullName} — ${def.legend}`;
      btn.style.cssText = [
        'padding:4px 7px', 'border-radius:6px', 'cursor:pointer',
        'font-size:10.5px', 'font-weight:700', 'font-family:monospace',
        'border:1px solid rgba(100,116,139,0.35)', 'background:#0f172a', 'color:#cbd5e1',
        'white-space:nowrap'
      ].join(';');
      btn.addEventListener('click', () => this.setStain(def.id));
      group.appendChild(btn);
    }
  }

  private mountLegendChip(): void {
    let chip = document.getElementById('active-stain-legend-chip');
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'active-stain-legend-chip';
      chip.style.cssText = [
        'position:fixed', 'top:94px', 'left:12px', 'z-index:28',
        'padding:3px 9px', 'border-radius:7px', 'font-size:10px',
        'font-family:monospace', 'color:#dbeafe', 'pointer-events:none',
        'background:rgba(7,13,25,0.88)', 'border:1px solid rgba(56,189,248,0.26)',
        'max-width:calc(100vw - 24px)', 'white-space:nowrap', 'overflow:hidden', 'text-overflow:ellipsis'
      ].join(';');
      document.body.appendChild(chip);
    }
    this.legendEl = chip;
  }

  private bindHotkeys(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < STAIN_DEFS.length) {
        this.setStain(STAIN_DEFS[idx].id);
      }
    });
  }

  private syncButtons(): void {
    if (!this.dockEl) return;
    const btns = this.dockEl.querySelectorAll<HTMLButtonElement>('button[data-stain]');
    btns.forEach(btn => {
      const def = STAIN_DEFS.find(d => d.id === btn.dataset.stain);
      const active = btn.dataset.stain === this.activeStain;
      btn.style.background = active ? 'rgba(30,58,95,0.98)' : '#0f172a';
      btn.style.color = active ? '#ffffff' : '#94a3b8';
      btn.style.borderColor = active && def ? def.accent : 'rgba(100,116,139,0.35)';
    });

    if (this.legendEl) {
      const cur = STAIN_DEFS.find(d => d.id === this.activeStain);
      this.legendEl.textContent = cur ? `${cur.fullName}: ${cur.legend}` : '';
    }
  }
}
