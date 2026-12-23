/**
 * TopBarOverflowMenu: Accessible compact popover controller for secondary
 * header utility controls (Docs, Stats, Branches, Discoveries, Audio, Engine,
 * View Mode) so the top bar fits cleanly at 1920px and 1440px without clipping.
 */

export class TopBarOverflowMenu {
  private readonly triggerBtn: HTMLElement | null;
  private readonly popoverEl: HTMLElement | null;
  private open: boolean = false;

  constructor(
    triggerId: string = 'hud-tools-menu-btn',
    popoverId: string = 'hud-tools-popover'
  ) {
    this.triggerBtn = document.getElementById(triggerId);
    this.popoverEl = document.getElementById(popoverId);
    this.bindEvents();
  }

  public isOpen(): boolean {
    return this.open;
  }

  public toggle(): void {
    this.setOpen(!this.open);
  }

  public setOpen(nextOpen: boolean): void {
    if (!this.popoverEl || !this.triggerBtn) return;
    this.open = nextOpen;
    this.popoverEl.classList.toggle('hidden', !nextOpen);
    this.triggerBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    if (nextOpen) {
      this.positionPopover();
    }
  }

  private positionPopover(): void {
    if (!this.triggerBtn || !this.popoverEl) return;
    const rect = this.triggerBtn.getBoundingClientRect();
    this.popoverEl.style.top = `${Math.round(rect.bottom + 8)}px`;
    this.popoverEl.style.right = `${Math.max(12, Math.round(window.innerWidth - rect.right))}px`;
  }

  private handleDocumentClick(e: MouseEvent): void {
    if (!this.open) return;
    const target = e.target as Node | null;
    const isInside = Boolean(
      target && (this.popoverEl?.contains(target) || this.triggerBtn?.contains(target))
    );
    if (!isInside) {
      this.setOpen(false);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.open) {
      this.setOpen(false);
    }
  }

  private bindEvents(): void {
    if (!this.triggerBtn || !this.popoverEl) return;

    this.triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });
    document.addEventListener('click', (e) => this.handleDocumentClick(e));
    document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    window.addEventListener('resize', () => {
      if (this.open) this.positionPopover();
    });
  }
}
