import React, { memo } from 'react';
import type { MessageShape, SevenTVPaint } from '../types';
import {resolvePaintPaper} from '../utils/paintPaper';
import { buildMessageShapePath } from '../utils/messageShapeOutline';

interface BubblePaintSurfaceProps {
  paint?: SevenTVPaint;
  width: number;
  height: number;
  shape: MessageShape;
  padding: number;
  seed: number;
  backgroundColor: string;
}

/**
 * Full-silhouette 7TV composition. The provider's layered CSS paint stays in
 * CSS (gradients/images are not rasterized to a single solid color). The
 * canonical path clips the colored paper fill. The ordinary Rough.js
 * outline and boiling texture remain independent of the paint.
 * No user text, pointer events, or badge graphics are clipped.
 */
export const BubblePaintSurface = memo(function BubblePaintSurface({
  paint, width, height, shape, padding, seed, backgroundColor,
}: BubblePaintSurfaceProps) {
  if (!paint?.layers.length || width <= 0 || height <= 0) return null;
  const paper = resolvePaintPaper(backgroundColor);
  const path = buildMessageShapePath(width, height, shape, padding, seed);
  const clipPath = 'path("' + path + '")';
  return (
    <div data-bubble-paint aria-hidden="true" style={{
      position: 'absolute', inset: 0,
      width, height, pointerEvents: 'none',
      zIndex: 0, filter: paint.filter,
    }}>
      <div data-bubble-paint-clip style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%',
        pointerEvents: 'none', overflow: 'hidden',
        clipPath, WebkitClipPath: clipPath,
        backgroundColor:paper.paper, isolation: 'isolate',
      }}>
        <div data-bubble-paint-wash style={{position:'absolute',inset:0,opacity:paper.opacity}}>
          {paint.layers.map((layer, index) => (
          <div key={index} data-bubble-paint-layer={index} style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            opacity: layer.opacity,
            ...(layer.backgroundImage
              ? { backgroundImage: layer.backgroundImage, backgroundSize: '100% 100%' }
              : { backgroundColor: layer.color }),
          }} />
          ))}
        </div>
      </div>
    </div>
  );
});
