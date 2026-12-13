import type { StoryMission } from '../../shared/story/types';

// Small pixel portraits with the mission colour framing the face.
export function portrait(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, face: StoryMission['portrait']) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 10, r / 10);
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.clip();
  const ink = '#152030';
  function block(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  if (face === 'driver') {
    block(-8, 5, 16, 6, '#1f2f4f');
    block(-6, -4, 12, 9, ink);
    block(-5, -3, 10, 9, '#e8b98f');
    block(-5, -8, 10, 5, '#b8a27a');
    block(-5, -5, 10, 2, '#725835');
    block(-8, -4, 16, 2, '#e0c698');
    block(-3, -1, 2, 2, ink);
    block(2, -1, 2, 2, ink);
    block(-2, 3, 5, 1, '#743e30');
  } else {
    block(-1, -8, 2, 5, ink);
    block(-2, -9, 4, 3, '#ffdf71');
    block(-8, -5, 16, 12, '#fff2d8');
    block(-7, -4, 14, 9, ink);
    block(-5, -2, 3, 3, '#78fff7');
    block(2, -2, 3, 3, '#78fff7');
    block(-2, 2, 4, 1, '#78fff7');
  }
  ctx.restore();
}
