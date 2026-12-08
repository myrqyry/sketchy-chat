/**
 * Draw one continuous Rough.js stroke around the canonical message shape.
 *
 * Rough.js path() starts fresh strokes at each L/Q/C command, which leaves
 * visible joins. Sample the same silhouette and use curve() to get one
 * unbroken outline per pass. The base fill and texture remain unchanged.
 */
import type rough from 'roughjs';
import type { MessageShape } from '../types';
import {
  buildArcMessagePath,
  buildCloudMessagePath,
  buildEllipseMessagePath,
  buildGemMessagePath,
  buildRoundedMessagePath,
} from './messageShapeGeometry';

type Generator = ReturnType<typeof rough.generator>;
type StrokeOptions = Parameters<Generator['curve']>[1];
type Point = [number, number];

const pointDistance = (a: Point, b: Point): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

const samplePath = (path: string): Point[] => {
  const tokens = path.match(/[MLQCZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const points: Point[] = [];
  let index = 0;
  let current: Point = [0, 0];
  let first: Point = [0, 0];

  const nextPoint = (): Point => {
    const x = Number(tokens[index++]);
    const y = Number(tokens[index++]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error('Invalid message shape outline');
    }
    return [x, y];
  };
  const sampleSegment = (target: Point, evaluate: (t: number) => Point, estimate: number): void => {
    const count = Math.max(1, Math.min(80, Math.ceil(estimate / 12)));
    for (let i = 1; i <= count; ++i) points.push(evaluate(i / count));
    current = target;
  };

  while (index < tokens.length) {
    const command = tokens[index++];
    if (command === 'M') {
      current = nextPoint();
      first = current;
      points.push(current);
    } else if (command === 'L') {
      const from = current;
      const end = nextPoint();
      sampleSegment(end, t => [from[0] + (end[0] - from[0]) * t,
                               from[1] + (end[1] - from[1]) * t], pointDistance(from, end));
    } else if (command === 'Q') {
      const from = current;
      const control = nextPoint();
      const end = nextPoint();
      sampleSegment(end, t => {
        const s = 1 - t;
        return [
          s * s * from[0] + 2 * s * t * control[0] + t * t * end[0],
          s * s * from[1] + 2 * s * t * control[1] + t * t * end[1],
        ];
      }, pointDistance(from, control) + pointDistance(control, end));
    } else if (command === 'C') {
      const from = current;
      const firstControl = nextPoint();
      const secondControl = nextPoint();
      const end = nextPoint();
      sampleSegment(end, t => {
        const s = 1 - t;
        return [
          s * s * s * from[0] + 3 * s * s * t * firstControl[0] +
            3 * s * t * t * secondControl[0] + t * t * t * end[0],
          s * s * s * from[1] + 3 * s * s * t * firstControl[1] +
            3 * s * t * t * secondControl[1] + t * t * t * end[1],
        ];
      }, pointDistance(from, firstControl) + pointDistance(firstControl, secondControl) +
         pointDistance(secondControl, end));
    } else if (command === 'Z') {
      if (pointDistance(current, first) > 0.001) {
        const from = current;
        sampleSegment(first, t => [
          from[0] + (first[0] - from[0]) * t,
          from[1] + (first[1] - from[1]) * t,
        ], pointDistance(from, first));
      }
    } else {
      throw new Error('Unsupported message shape command: ' + command);
    }
  }
  return points;
};

export const buildMessageShapePath = (
  width: number,
  height: number,
  shape: MessageShape,
  padding: number,
  seed = 0,
): string => {
  const x = padding;
  const y = padding;
  const w = width - padding * 2;
  const h = height - padding * 2;
  return (() => {
    switch (shape) {
      case 'rounded': return buildRoundedMessagePath(x, y, w, h, seed);
      case 'ellipse': return buildEllipseMessagePath(x, y, w, h);
      case 'diamond': return buildGemMessagePath(x, y, w, h);
      case 'cloud': return buildCloudMessagePath(x, y, w, h);
      case 'arc': return buildArcMessagePath(x, y, w, h);
      default: return 'M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y +
        ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z';
    }
  })();
};

export const buildContinuousMessageOutline = (
  generator: Generator,
  width: number,
  height: number,
  options: StrokeOptions,
  shape: MessageShape,
  padding: number,
  shapeSeed = options?.seed ?? 0,
): ReturnType<Generator['curve']> => {
  const path = buildMessageShapePath(width, height, shape, padding, shapeSeed);
  return generator.curve(samplePath(path), { ...options, fill: undefined });
};
