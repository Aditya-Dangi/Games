import { Component, ElementRef, OnDestroy, input, output, signal, viewChild } from '@angular/core';
import { RpsMove } from '../rps.model';
import { ThrowIcon } from '../throw-icon/throw-icon';
import { HandReader, createHandReader } from './gesture-recognizer';

type CameraState = 'off' | 'starting' | 'on' | 'failed';

/** Hold a sign this long and it counts as your throw. */
const HOLD_MS = 800;
/** Reading ten times a second is quick enough and leaves the device idle in between. */
const READ_EVERY_MS = 100;

@Component({
  selector: 'app-hand-camera',
  imports: [ThrowIcon],
  templateUrl: './hand-camera.html',
  styleUrl: './hand-camera.scss',
})
export class HandCamera implements OnDestroy {
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');

  /** Only throws made while this is true count. */
  readonly listening = input.required<boolean>();
  readonly thrown = output<RpsMove>();
  readonly running = output<boolean>();

  protected readonly state = signal<CameraState>('off');
  protected readonly problem = signal('');
  protected readonly seen = signal<RpsMove | null>(null);
  /** 0 to 1, how much of the hold is done. */
  protected readonly held = signal(0);

  private stream?: MediaStream;
  private reader?: HandReader;
  private frame = 0;
  private lastRead = 0;
  private heldSince = 0;
  /** Goes up when the camera is stopped, so a slow start knows it is no longer wanted. */
  private attempt = 0;

  ngOnDestroy(): void {
    this.release();
  }

  protected async start(): Promise<void> {
    const attempt = ++this.attempt;
    this.state.set('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 360, facingMode: 'user' },
      });
      if (attempt !== this.attempt) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();

      const reader = await createHandReader();
      if (attempt !== this.attempt) {
        reader.close();
        return;
      }
      this.reader = reader;
      this.state.set('on');
      this.running.emit(true);
      this.frame = requestAnimationFrame((now) => this.watch(now));
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.release();
      this.problem.set(explain(error));
      this.state.set('failed');
    }
  }

  protected stop(): void {
    this.release();
    this.state.set('off');
    this.running.emit(false);
  }

  private watch(now: number): void {
    this.frame = requestAnimationFrame((next) => this.watch(next));
    const video = this.video().nativeElement;
    if (now - this.lastRead < READ_EVERY_MS || !this.reader || video.readyState < 2) return;
    this.lastRead = now;

    const move = this.reader.read(video);
    if (!move || move !== this.seen() || !this.listening()) {
      this.seen.set(move);
      this.heldSince = now;
      this.held.set(0);
      return;
    }

    const held = (now - this.heldSince) / HOLD_MS;
    this.held.set(Math.min(held, 1));
    if (held >= 1) {
      this.heldSince = now;
      this.held.set(0);
      this.thrown.emit(move);
    }
  }

  private release(): void {
    this.attempt++;
    cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    this.reader?.close();
    this.reader = undefined;
    this.seen.set(null);
    this.held.set(0);
  }
}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError')
    return 'The camera is blocked. Allow it for this site in your browser, then try again.';
  if (name === 'NotFoundError') return 'No camera was found on this device.';
  if (name === 'NotReadableError')
    return 'Another app is using the camera. Close it and try again.';
  return 'The hand model could not be loaded. Check your connection and try again.';
}
