import { RpsMove } from '../rps.model';

/** The parts of MediaPipe's API used here. The library itself is only fetched on request. */
interface Recognizer {
  recognizeForVideo(
    video: HTMLVideoElement,
    timestamp: number,
  ): { gestures: { categoryName: string; score: number }[][] };
  close(): void;
}

interface VisionLibrary {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  GestureRecognizer: { createFromOptions(files: unknown, options: object): Promise<Recognizer> };
}

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

const GESTURE_TO_MOVE: Partial<Record<string, RpsMove>> = {
  Closed_Fist: 'Stone',
  Open_Palm: 'Paper',
  Victory: 'Scissors',
};
const SURE_ENOUGH = 0.55;

export interface HandReader {
  read(video: HTMLVideoElement): RpsMove | null;
  close(): void;
}

/** Loads Google's hand model. It runs on this device; no picture is ever sent anywhere. */
export async function createHandReader(): Promise<HandReader> {
  const url = `${LIBRARY}/vision_bundle.mjs`;
  const { FilesetResolver, GestureRecognizer } = (await import(
    /* @vite-ignore */ url
  )) as VisionLibrary;
  const files = await FilesetResolver.forVisionTasks(`${LIBRARY}/wasm`);

  const create = (delegate: 'GPU' | 'CPU') =>
    GestureRecognizer.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: 1,
    });
  // Not every device can run it on the graphics chip.
  const recognizer = await create('GPU').catch(() => create('CPU'));

  return {
    read(video) {
      const best = recognizer.recognizeForVideo(video, performance.now()).gestures[0]?.[0];
      if (!best || best.score < SURE_ENOUGH) return null;
      return GESTURE_TO_MOVE[best.categoryName] ?? null;
    },
    close: () => recognizer.close(),
  };
}
