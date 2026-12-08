import { initVtracer, rasterToSVG } from './rasterToSVG';
import { traceInteriorInk, type InkStroke } from './interiorInk';

export interface RasterGeometry {
  svg: string | null;
  strokes: InkStroke[];
}

export interface RasterGeometryJob {
  id: number;
  pixels: Uint8Array;
  width: number;
  height: number;
}

export interface RasterGeometryReply {
  id: number;
  result?: RasterGeometry;
  error?: string;
}

/** The same implementation runs in a worker or on the compatibility path. */
export async function extractRasterGeometry(
  pixels: Uint8ClampedArray | Uint8Array, width: number, height: number,
): Promise<RasterGeometry> {
  await initVtracer();
  const svg = rasterToSVG(pixels,width,height);
  const strokes = width <= 256 && height <= 256 ? traceInteriorInk(pixels,width,height) : [];
  return {svg,strokes};
}
