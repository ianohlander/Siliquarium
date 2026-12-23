/**
 * SpecimenFocusCoordinator: Single source of truth for the currently focused
 * Safari / Inspector specimen across Co-Pilot, Naturalist Field Scope,
 * Circuit Microscope/Netlist, and 3D Seafloor Spotlight Dimming.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export type SpecimenFocusSource = 'safari-copilot' | 'field-scope' | 'seafloor-click' | 'naturalist-drawer' | 'clear';

export interface IFocusedSpecimenState {
  readonly coord: HexCoord3D;
  readonly specimenId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly source: SpecimenFocusSource;
  readonly skipCameraFlyTo?: boolean;
}

export type SpecimenFocusListener = (state: IFocusedSpecimenState | null) => void;

export class SpecimenFocusCoordinator {
  private static instance: SpecimenFocusCoordinator | null = null;
  private current: IFocusedSpecimenState | null = null;
  private readonly listeners: Set<SpecimenFocusListener> = new Set();
  private isNotifying: boolean = false;

  public static getInstance(): SpecimenFocusCoordinator {
    if (!SpecimenFocusCoordinator.instance) {
      SpecimenFocusCoordinator.instance = new SpecimenFocusCoordinator();
    }
    return SpecimenFocusCoordinator.instance;
  }

  public getCurrent(): IFocusedSpecimenState | null {
    return this.current;
  }

  public subscribe(listener: SpecimenFocusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public focus(state: IFocusedSpecimenState): void {
    this.current = state;
    this.emit();
  }

  public clear(): void {
    if (this.current === null) return;
    this.current = null;
    this.emit();
  }

  public isFocusedCoord(coord: HexCoord3D): boolean {
    return this.current !== null && this.current.coord.equals(coord);
  }

  private emit(): void {
    if (this.isNotifying) return;
    this.isNotifying = true;
    try {
      for (const listener of this.listeners) {
        listener(this.current);
      }
    } finally {
      this.isNotifying = false;
    }
  }
}
