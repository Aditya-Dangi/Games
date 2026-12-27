import { FRUITS } from './fruit-physics';

const INK = '#22130f';
const LEAF = '#3f9a55';

/** Draws one fruit, centred on the origin, with its face. */
function paintAtOrigin(context: CanvasRenderingContext2D, level: number, radius: number): void {
  const { colour, shade, name } = FRUITS[level];

  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fillStyle = shade;
  context.fill();
  context.save();
  context.clip();
  context.beginPath();
  context.arc(-radius * 0.1, -radius * 0.12, radius * 0.96, 0, Math.PI * 2);
  context.fillStyle = colour;
  context.fill();
  paintPattern(context, name, radius);
  context.restore();

  if (name !== 'watermelon' && name !== 'melon') paintLeaf(context, name, radius);

  context.beginPath();
  context.ellipse(-radius * 0.46, -radius * 0.5, radius * 0.2, radius * 0.11, -0.7, 0, Math.PI * 2);
  context.fillStyle = 'rgba(255, 255, 255, 0.6)';
  context.fill();

  paintFace(context, radius);
}

function paintPattern(context: CanvasRenderingContext2D, name: string, radius: number): void {
  context.lineCap = 'round';
  switch (name) {
    case 'strawberry':
      context.fillStyle = '#ffe3a3';
      for (const [x, y] of [
        [-0.6, 0.1],
        [0.62, 0],
        [-0.3, 0.68],
        [0.34, 0.66],
        [0, -0.55],
        [0.5, -0.5],
      ]) {
        context.beginPath();
        context.ellipse(x * radius, y * radius, radius * 0.06, radius * 0.1, 0, 0, Math.PI * 2);
        context.fill();
      }
      break;
    case 'watermelon':
      context.strokeStyle = '#23703b';
      context.lineWidth = radius * 0.16;
      for (const offset of [-0.72, -0.26, 0.26, 0.72]) {
        context.beginPath();
        context.moveTo(offset * radius, -radius);
        for (let step = 0; step <= 8; step++) {
          const wobble = step % 2 ? 0.07 : -0.07;
          context.lineTo((offset * 1.15 + wobble) * radius, (-1 + step / 4) * radius);
        }
        context.stroke();
      }
      break;
    case 'pineapple':
    case 'melon':
      context.strokeStyle = name === 'melon' ? 'rgba(255,255,255,0.4)' : 'rgba(190,120,20,0.4)';
      context.lineWidth = radius * 0.045;
      for (let offset = -2; offset <= 2; offset += 0.42) {
        context.beginPath();
        context.moveTo((offset - 1) * radius, -radius);
        context.lineTo((offset + 1) * radius, radius);
        context.moveTo((offset + 1) * radius, -radius);
        context.lineTo((offset - 1) * radius, radius);
        context.stroke();
      }
      break;
    case 'peach':
      context.strokeStyle = 'rgba(214, 96, 80, 0.45)';
      context.lineWidth = radius * 0.05;
      context.beginPath();
      context.arc(radius * 0.75, -radius * 0.3, radius * 0.9, Math.PI * 0.75, Math.PI * 1.25);
      context.stroke();
      break;
  }
}

function paintLeaf(context: CanvasRenderingContext2D, name: string, radius: number): void {
  context.fillStyle = LEAF;
  const leaves =
    name === 'pineapple' || name === 'strawberry' || name === 'tomato' ? [-0.9, 0, 0.9] : [0.7];
  for (const angle of leaves) {
    context.save();
    context.translate(0, -radius * 0.93);
    context.rotate(angle);
    context.beginPath();
    context.ellipse(0, -radius * 0.16, radius * 0.11, radius * 0.24, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function paintFace(context: CanvasRenderingContext2D, radius: number): void {
  context.fillStyle = INK;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.arc(side * radius * 0.3, radius * 0.02, radius * 0.085, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = INK;
  context.lineWidth = Math.max(1.5, radius * 0.06);
  context.lineCap = 'round';
  context.beginPath();
  context.arc(0, radius * 0.12, radius * 0.15, 0.25, Math.PI - 0.25);
  context.stroke();
}

export function paintFruit(
  context: CanvasRenderingContext2D,
  level: number,
  { x, y, radius, angle = 0 }: { x: number; y: number; radius: number; angle?: number },
): void {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  paintAtOrigin(context, level, radius);
  context.restore();
}
