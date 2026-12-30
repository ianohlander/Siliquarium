/**
 * Siliquarium UI Presentation Subsystem
 * ViewModeTurretController: Lightweight, camera-locked switcher between
 * 3D Volumetric ROV and Optical Confocal Z-Slice (z = -1 / 0 / +1),
 * mounted cleanly alongside the existing 5-stain BIO-LENS bar.
 */

import { SpatialViewMode } from '../../visualizers/scivis/ConfocalSliceRenderer.js';

export interface IViewModeTurretCallbacks {
  readonly onModeChange: (mode: SpatialViewMode) => void;
  readonly onSliceZChange: (z: number) => void;
}

export class ViewModeTurretController {
  private readonly callbacks: IViewModeTurretCallbacks;
  private activeMode: SpatialViewMode = '3d-rov';
  private activeSliceZ: number = 0;
  private rootEl: HTMLElement | null = null;
  private zControlsEl: HTMLElement | null = null;

  constructor(callbacks: IViewModeTurretCallbacks) {
    this.callbacks = callbacks;
    this.mount();
  }

  public getMode(): SpatialViewMode {
    return this.activeMode;
  }

  public getSliceZ(): number {
    return this.activeSliceZ;
  }

  public setMode(mode: SpatialViewMode): void {
    this.activeMode = mode;
    this.syncDomState();
    this.callbacks.onModeChange(mode);
  }

  public setSliceZ(z: number): void {
    this.activeSliceZ = Math.max(-1, Math.min(2, z));
    this.syncDomState();
    this.callbacks.onSliceZChange(this.activeSliceZ);
  }

  private mount(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById('view-mode-turret-pill')) return;

    const anchor = document.querySelector('.lens-selector-bar') ?? document.getElementById('hud-lens-bar') ?? document.body;
    const container = document.createElement('div');
    container.id = 'view-mode-turret-pill';
    container.style.cssText = 'display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:2px 6px;border-radius:8px;background:rgba(12,23,43,0.92);border:1px solid rgba(56,189,248,0.28);pointer-events:auto;';

    const btn3d = this.createButton('3D ROV', '3d-rov');
    const btnSlice = this.createButton('Z-Slice', 'z-slice');
    btn3d.addEventListener('click', () => this.setMode('3d-rov'));
    btnSlice.addEventListener('click', () => this.setMode('z-slice'));

    const zGroup = document.createElement('span');
    zGroup.style.cssText = 'display:none;align-items:center;gap:3px;margin-left:4px;padding-left:6px;border-left:1px solid rgba(148,163,184,0.28);';
    for (const z of [-1, 0, 1]) {
      const zBtn = this.createZButton(z);
      zBtn.addEventListener('click', () => this.setSliceZ(z));
      zGroup.appendChild(zBtn);
    }

    container.appendChild(btn3d);
    container.appendChild(btnSlice);
    container.appendChild(zGroup);

    if (anchor === document.body) {
      container.style.position = 'fixed';
      container.style.bottom = '72px';
      container.style.left = '16px';
      container.style.zIndex = '35';
    }
    anchor.appendChild(container);

    this.rootEl = container;
    this.zControlsEl = zGroup;
    this.syncDomState();
  }

  private createButton(label: string, mode: SpatialViewMode): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('data-view-mode', mode);
    btn.style.cssText = 'padding:3px 8px;border-radius:6px;border:none;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:#cbd5e1;';
    return btn;
  }

  private createZButton(z: number): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `z=${z >= 0 ? '+' + z : z}`;
    btn.setAttribute('data-slice-z', String(z));
    btn.style.cssText = 'padding:2px 6px;border-radius:5px;border:1px solid rgba(56,189,248,0.25);font-size:10px;font-weight:700;cursor:pointer;background:transparent;color:#94a3b8;';
    return btn;
  }

  private syncDomState(): void {
    if (!this.rootEl) return;
    const modeBtns = this.rootEl.querySelectorAll<HTMLButtonElement>('button[data-view-mode]');
    modeBtns.forEach(b => {
      const active = b.getAttribute('data-view-mode') === this.activeMode;
      b.style.background = active ? '#38bdf8' : 'transparent';
      b.style.color = active ? '#04101f' : '#cbd5e1';
    });

    if (this.zControlsEl) {
      this.zControlsEl.style.display = this.activeMode === 'z-slice' ? 'inline-flex' : 'none';
      const zBtns = this.zControlsEl.querySelectorAll<HTMLButtonElement>('button[data-slice-z]');
      zBtns.forEach(b => {
        const active = Number(b.getAttribute('data-slice-z')) === this.activeSliceZ;
        b.style.background = active ? '#f5b942' : 'transparent';
        b.style.color = active ? '#04101f' : '#94a3b8';
      });
    }
  }
}
