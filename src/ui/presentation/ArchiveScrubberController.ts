/**
 * Siliquarium UI Presentation Subsystem
 * ArchiveScrubberController: Docked .silisave run-archive recorder & timeline
 * scrubber. Allows saving periodic/manual full-state .silisave checkpoints,
 * exporting/loading .silisave run archives, and scrubbing instantaneously to
 * any saved epoch to re-film at any camera angle, zoom, stain, or Z-slice.
 */

import { IRunArchiveKeyframe, RunArchiveRecorder } from '../../engine/storage/RunArchiveRecorder.js';

export interface IArchiveScrubberCallbacks {
  readonly onCaptureNow: () => IRunArchiveKeyframe;
  readonly onToggleAutoCapture: (enabled: boolean, intervalTicks: number) => void;
  readonly onScrubToIndex: (index: number) => IRunArchiveKeyframe | null;
  readonly onContinueRun: (intervalTicks: number) => IRunArchiveKeyframe | null;
  readonly onLoadArchiveBytes: (bytes: Uint8Array) => Promise<number>;
  readonly onExportBytes: () => Promise<{ readonly filename: string; readonly bytes: Uint8Array }>;
}

export class ArchiveScrubberController {
  private readonly recorder: RunArchiveRecorder;
  private readonly callbacks: IArchiveScrubberCallbacks;
  private isOpen: boolean = false;
  private toggleBtn: HTMLButtonElement | null = null;
  private barEl: HTMLElement | null = null;
  private recBtn: HTMLButtonElement | null = null;
  private intervalSel: HTMLSelectElement | null = null;
  private sliderEl: HTMLInputElement | null = null;
  private statusEl: HTMLElement | null = null;

  constructor(recorder: RunArchiveRecorder, callbacks: IArchiveScrubberCallbacks) {
    this.recorder = recorder;
    this.callbacks = callbacks;
    this.mount();
  }

  public syncUI(): void {
    const count = this.recorder.getKeyframeCount();
    const active = this.recorder.getActiveIndex();
    const recording = this.recorder.isAutoCapturing();

    if (this.toggleBtn) {
      const dot = recording ? '● ' : '';
      this.toggleBtn.textContent = count > 0 ? `${dot}Archive (${count})` : `${dot}Archive`;
      this.toggleBtn.style.background = this.isOpen ? '#38bdf8' : (recording ? 'rgba(244,63,94,0.28)' : 'transparent');
      this.toggleBtn.style.color = this.isOpen ? '#04101f' : (recording ? '#fda4af' : '#cbd5e1');
    }
    if (this.recBtn) {
      this.recBtn.textContent = recording ? '■ Stop Rec' : '● Auto-Save';
      this.recBtn.style.background = recording ? '#e11d48' : 'rgba(244,63,94,0.18)';
      this.recBtn.style.color = '#fff';
    }
    if (this.sliderEl) {
      this.sliderEl.max = String(Math.max(0, count - 1));
      this.sliderEl.value = String(Math.max(0, active));
      this.sliderEl.disabled = count <= 1;
    }
    if (this.statusEl) {
      this.statusEl.textContent = this.formatStatusText(count, active);
    }
  }

  private formatStatusText(count: number, active: number): string {
    if (count === 0) return 'No .silisave keyframes yet — click + Snap or ● Auto-Save';
    const kf = this.recorder.getKeyframes()[Math.max(0, active)];
    if (!kf) return `${count} keyframes loaded`;
    return `KF ${active + 1}/${count} • T+${kf.tick.toLocaleString()} • Gen ${kf.generation} • ${kf.livingCount} cells • ${kf.cladeCount} clades`;
  }

  private mount(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById('archive-scrubber-toggle-btn')) return;

    const dock = document.getElementById('microscope-optics-dock');
    if (dock) {
      const btn = document.createElement('button');
      btn.id = 'archive-scrubber-toggle-btn';
      btn.type = 'button';
      btn.title = 'Open .silisave Run Archive & Timeline Scrubber';
      btn.style.cssText = 'margin-left:6px;padding:3px 8px;border-radius:6px;border:1px solid rgba(56,189,248,0.35);font-size:10.5px;font-weight:700;cursor:pointer;background:transparent;color:#cbd5e1;white-space:nowrap;pointer-events:auto;';
      btn.addEventListener('click', () => this.toggleBar());
      dock.appendChild(btn);
      this.toggleBtn = btn;
    }

    this.mountBar();
    this.syncUI();
  }

  private toggleBar(): void {
    this.isOpen = !this.isOpen;
    if (this.barEl) {
      this.barEl.style.display = this.isOpen ? 'flex' : 'none';
    }
    this.syncUI();
  }

  private mountBar(): void {
    const bar = document.createElement('div');
    bar.id = 'archive-scrubber-bar';
    bar.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:72px', 'transform:translateX(-50%)',
      'z-index:42', 'display:none', 'align-items:center', 'gap:8px', 'flex-wrap:wrap',
      'padding:8px 14px', 'border-radius:12px', 'max-width:94vw',
      'background:rgba(7,13,25,0.95)', 'border:1px solid rgba(56,189,248,0.45)',
      'box-shadow:0 12px 32px rgba(0,0,0,0.55)', 'backdrop-filter:blur(10px)',
      'font-family:monospace', 'font-size:11px', 'color:#e2e8f0', 'pointer-events:auto'
    ].join(';');

    const recBtn = this.makeBtn('● Auto-Save', 'archive-btn-rec', 'rgba(244,63,94,0.18)');
    recBtn.addEventListener('click', () => this.handleRecToggle());

    const sel = document.createElement('select');
    sel.id = 'archive-interval-select';
    sel.style.cssText = 'background:#0f1d34;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:3px 6px;font-size:11px;';
    for (const [val, txt] of [['500', '500t'], ['2000', '2000t'], ['5000', '5000t'], ['15000', '15000t']]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      if (val === '2000') opt.selected = true;
      sel.appendChild(opt);
    }

    const snapBtn = this.makeBtn('+ Snap', 'archive-btn-snap', 'rgba(56,189,248,0.22)');
    snapBtn.addEventListener('click', () => {
      this.callbacks.onCaptureNow();
      this.syncUI();
    });

    const prevBtn = this.makeBtn('◀', 'archive-btn-prev', 'rgba(148,163,184,0.16)');
    prevBtn.addEventListener('click', () => this.stepBy(-1));

    const slider = document.createElement('input');
    slider.id = 'archive-timeline-slider';
    slider.type = 'range';
    slider.min = '0';
    slider.max = '0';
    slider.value = '0';
    slider.style.cssText = 'width:180px;accent-color:#38bdf8;cursor:pointer;';
    slider.addEventListener('input', () => {
      this.callbacks.onScrubToIndex(Number(slider.value));
      this.syncUI();
    });

    const nextBtn = this.makeBtn('▶', 'archive-btn-next', 'rgba(148,163,184,0.16)');
    nextBtn.addEventListener('click', () => this.stepBy(1));

    const continueBtn = this.makeBtn('⏭ Continue', 'archive-btn-continue', 'rgba(245,158,11,0.24)');
    continueBtn.title = 'Jump to latest keyframe, enable Auto-Save, and resume simulation';
    continueBtn.addEventListener('click', () => this.handleContinue());

    const status = document.createElement('span');
    status.id = 'archive-scrubber-status';
    status.style.cssText = 'color:#7dd3fc;min-width:210px;white-space:nowrap;';

    const saveBtn = this.makeBtn('💾 Save .silisave', 'archive-btn-save', 'rgba(16,185,129,0.22)');
    saveBtn.addEventListener('click', () => { void this.handleExport(); });

    const fileInput = document.createElement('input');
    fileInput.id = 'archive-file-input';
    fileInput.type = 'file';
    fileInput.accept = '.silisave,.json,.gz';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => { void this.handleFileLoad(fileInput); });

    const loadBtn = this.makeBtn('📂 Load .silisave', 'archive-btn-load', 'rgba(192,132,252,0.22)');
    loadBtn.addEventListener('click', () => fileInput.click());

    bar.append(recBtn, sel, snapBtn, prevBtn, slider, nextBtn, continueBtn, status, saveBtn, loadBtn, fileInput);
    document.body.appendChild(bar);

    this.barEl = bar;
    this.recBtn = recBtn;
    this.intervalSel = sel;
    this.sliderEl = slider;
    this.statusEl = status;
  }

  private makeBtn(text: string, id: string, bg: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = `padding:4px 9px;border-radius:6px;border:1px solid rgba(56,189,248,0.32);background:${bg};color:#f8fafc;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;`;
    return b;
  }

  private handleRecToggle(): void {
    const next = !this.recorder.isAutoCapturing();
    const interval = Number(this.intervalSel?.value ?? '2000');
    this.callbacks.onToggleAutoCapture(next, interval);
    this.syncUI();
  }

  private stepBy(delta: number): void {
    const count = this.recorder.getKeyframeCount();
    if (count === 0) return;
    const target = Math.max(0, Math.min(count - 1, this.recorder.getActiveIndex() + delta));
    this.callbacks.onScrubToIndex(target);
    this.syncUI();
  }

  private handleContinue(): void {
    const interval = Number(this.intervalSel?.value ?? '2000');
    this.callbacks.onContinueRun(interval);
    this.syncUI();
  }

  private async handleExport(): Promise<void> {
    const { filename, bytes } = await this.callbacks.onExportBytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/gzip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (this.statusEl) {
      const kb = (bytes.byteLength / 1024).toFixed(1);
      this.statusEl.textContent = `Saved ${kb} KB gzip .silisave (${this.recorder.getKeyframeCount()} KFs)`;
    }
  }

  private async handleFileLoad(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      await this.callbacks.onLoadArchiveBytes(new Uint8Array(buf));
      this.syncUI();
    } catch (err) {
      if (this.statusEl) {
        this.statusEl.textContent = `Load error: ${err instanceof Error ? err.message : String(err)}`;
      }
    } finally {
      input.value = '';
    }
  }
}
