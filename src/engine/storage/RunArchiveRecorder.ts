/**
 * Siliquarium Storage Subsystem
 * RunArchiveRecorder: Headless, Zero-DOM multi-checkpoint .silisave archive
 * recorder and timeline scrubber. Enables periodic or manual full-state
 * .silisave captures during long runs, portable export/import, and instant
 * bit-deterministic scrubbing to any saved epoch for re-filming at any
 * camera angle, zoom, stain, or optical Z-slice.
 */

import { SimulationWorld } from '../SimulationWorld.js';
import { ISimulationStateSnapshot } from './SimulationSnapshotManager.js';

export interface IRunArchiveKeyframe {
  readonly index: number;
  readonly label: string;
  readonly tick: number;
  readonly generation: number;
  readonly livingCount: number;
  readonly cladeCount: number;
  readonly plumeTemp: number;
  readonly capturedAt: string;
  readonly snapshot: ISimulationStateSnapshot;
}

export interface IRunArchiveBundle {
  readonly format: 'silisave-archive';
  readonly version: 1;
  readonly runName: string;
  readonly createdAt: string;
  readonly intervalTicks: number;
  readonly keyframes: readonly IRunArchiveKeyframe[];
}

export class RunArchiveRecorder {
  private runName: string = 'Siliquarium_Run';
  private createdAt: string = new Date().toISOString();
  private intervalTicks: number = 2000;
  private autoCapturing: boolean = false;
  private lastCapturedTick: number = -1;
  private activeIndex: number = -1;
  private readonly maxKeyframes: number;
  private keyframes: IRunArchiveKeyframe[] = [];

  constructor(maxKeyframes: number = 120) {
    this.maxKeyframes = maxKeyframes <= 0 ? Number.POSITIVE_INFINITY : Math.max(2, maxKeyframes);
  }

  public isAutoCapturing(): boolean {
    return this.autoCapturing;
  }

  public getIntervalTicks(): number {
    return this.intervalTicks;
  }

  public getActiveIndex(): number {
    return this.activeIndex;
  }

  public getKeyframes(): readonly IRunArchiveKeyframe[] {
    return this.keyframes;
  }

  public getKeyframeCount(): number {
    return this.keyframes.length;
  }

  public startAutoCapture(intervalTicks: number = 2000, runName?: string): void {
    this.intervalTicks = Math.max(10, Math.floor(intervalTicks));
    if (runName && runName.trim().length > 0) {
      this.runName = runName.trim();
    }
    this.autoCapturing = true;
  }

  public stopAutoCapture(): void {
    this.autoCapturing = false;
  }

  public setIntervalTicks(intervalTicks: number): void {
    this.intervalTicks = Math.max(10, Math.floor(intervalTicks));
  }

  public clear(): void {
    this.keyframes = [];
    this.lastCapturedTick = -1;
    this.activeIndex = -1;
    this.createdAt = new Date().toISOString();
  }

  public onTick(world: SimulationWorld): IRunArchiveKeyframe | null {
    if (!this.autoCapturing) return null;
    const tick = world.getTickCount();
    if (this.lastCapturedTick >= 0 && tick - this.lastCapturedTick < this.intervalTicks) {
      return null;
    }
    return this.captureNow(world);
  }

  public captureNow(world: SimulationWorld, label?: string): IRunArchiveKeyframe {
    const tele = world.exportTelemetry();
    const nextIdx = this.keyframes.length;
    const resolvedLabel = label?.trim() || `Tick ${tele.tick} (Gen ${tele.maxGeneration})`;
    const snapshot = world.captureStateSnapshot(resolvedLabel, 'archive', null, this.runName);
    const keyframe: IRunArchiveKeyframe = {
      index: nextIdx,
      label: resolvedLabel,
      tick: tele.tick,
      generation: tele.maxGeneration,
      livingCount: tele.livingCount,
      cladeCount: tele.activeCladesCount,
      plumeTemp: Math.round(tele.vent.thermalFlux ?? 0),
      capturedAt: new Date().toISOString(),
      snapshot
    };
    this.keyframes.push(keyframe);
    if (this.keyframes.length > this.maxKeyframes) {
      this.keyframes = this.keyframes.slice(this.keyframes.length - this.maxKeyframes).map((kf, i) => ({
        ...kf,
        index: i
      }));
    }
    this.lastCapturedTick = tele.tick;
    this.activeIndex = this.keyframes.length - 1;
    return this.keyframes[this.activeIndex];
  }

  public scrubToIndex(world: SimulationWorld, index: number): IRunArchiveKeyframe | null {
    if (index < 0 || index >= this.keyframes.length) return null;
    const target = this.keyframes[index];
    world.restoreSimulationSnapshot(target.snapshot);
    this.activeIndex = index;
    return target;
  }

  public scrubToLatest(world: SimulationWorld): IRunArchiveKeyframe | null {
    if (this.keyframes.length === 0) return null;
    return this.scrubToIndex(world, this.keyframes.length - 1);
  }

  public continueFromLatest(world: SimulationWorld, intervalTicks?: number): IRunArchiveKeyframe | null {
    const latest = this.scrubToLatest(world);
    if (!latest) return null;
    this.lastCapturedTick = latest.tick;
    this.startAutoCapture(intervalTicks ?? this.intervalTicks, this.runName);
    return latest;
  }

  public exportBundle(): IRunArchiveBundle {
    return {
      format: 'silisave-archive',
      version: 1,
      runName: this.runName,
      createdAt: this.createdAt,
      intervalTicks: this.intervalTicks,
      keyframes: this.keyframes.map((kf, i) => ({ ...kf, index: i }))
    };
  }

  public loadBundle(bundle: IRunArchiveBundle): void {
    this.runName = bundle.runName || 'Loaded_Archive';
    this.createdAt = bundle.createdAt || new Date().toISOString();
    this.intervalTicks = Math.max(10, Math.floor(bundle.intervalTicks || 2000));
    this.keyframes = bundle.keyframes.map((kf, i) => ({ ...kf, index: i }));
    this.lastCapturedTick = this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].tick : -1;
    this.activeIndex = this.keyframes.length > 0 ? 0 : -1;
    this.autoCapturing = false;
  }

  public static parseArchiveJson(raw: string): IRunArchiveBundle {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid .silisave JSON payload.');
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.format === 'silisave-archive' && Array.isArray(obj.keyframes)) {
      return RunArchiveRecorder.validateArchiveBundle(obj);
    }
    if (obj.format === 'silisave') {
      return RunArchiveRecorder.wrapSingleSnapshot(parsed as ISimulationStateSnapshot);
    }
    throw new Error(`Unsupported archive format: ${String(obj.format)}`);
  }

  private static validateArchiveBundle(obj: Record<string, unknown>): IRunArchiveBundle {
    const rawFrames = obj.keyframes as readonly Record<string, unknown>[];
    const keyframes: IRunArchiveKeyframe[] = rawFrames.map((f, i) => {
      const snap = f.snapshot as ISimulationStateSnapshot;
      if (!snap || snap.format !== 'silisave') {
        throw new Error(`Keyframe ${i} is missing a valid .silisave snapshot.`);
      }
      return {
        index: i,
        label: String(f.label ?? `Keyframe ${i}`),
        tick: Number(f.tick ?? snap.tick ?? 0),
        generation: Number(f.generation ?? 0),
        livingCount: Number(f.livingCount ?? 0),
        cladeCount: Number(f.cladeCount ?? 0),
        plumeTemp: Number(f.plumeTemp ?? 0),
        capturedAt: String(f.capturedAt ?? new Date().toISOString()),
        snapshot: snap
      };
    });
    return {
      format: 'silisave-archive',
      version: 1,
      runName: String(obj.runName ?? 'Loaded_Archive'),
      createdAt: String(obj.createdAt ?? new Date().toISOString()),
      intervalTicks: Number(obj.intervalTicks ?? 2000),
      keyframes
    };
  }

  private static wrapSingleSnapshot(snap: ISimulationStateSnapshot): IRunArchiveBundle {
    const tick = Number(snap.tick ?? 0);
    const livingCount = Number(snap.stats?.livingCount ?? snap.world?.pores?.filter(p => Boolean(p.cell)).length ?? 0);
    const kf: IRunArchiveKeyframe = {
      index: 0,
      label: snap.name || `Snapshot Tick ${tick}`,
      tick,
      generation: Number(snap.stats?.maxGeneration ?? 0),
      livingCount,
      cladeCount: Number(snap.stats?.activeCladesCount ?? 0),
      plumeTemp: 0,
      capturedAt: new Date().toISOString(),
      snapshot: snap
    };
    return {
      format: 'silisave-archive',
      version: 1,
      runName: kf.label,
      createdAt: kf.capturedAt,
      intervalTicks: 2000,
      keyframes: [kf]
    };
  }
}
