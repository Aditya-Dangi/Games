import { ThinkRequest, think } from './chess-engine';

addEventListener('message', ({ data }: MessageEvent<ThinkRequest>) => {
  postMessage({ id: data.id, ...think(data.position, data.depth, data.milliseconds) });
});
