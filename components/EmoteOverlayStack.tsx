import React, { useEffect, useRef, type ReactNode } from 'react';
import {AtlasArtwork} from './AtlasArtwork';
import type { EmoteLayer, SketchyImageResult } from '../types';

interface Props {
  layers: readonly EmoteLayer[];
  sources: Record<string, SketchyImageResult>;
  loading: ReadonlySet<string>;
  children: ReactNode;
  noGapBefore?: boolean;
  noGapAfter?: boolean;
}

interface ImagesProps {
  layers: readonly EmoteLayer[];
  sources: Record<string, SketchyImageResult>;
  loading: ReadonlySet<string>;
}

/** Each converted overlay has its own frame clock. The base animation and
 * other overlay layers must not dictate its timing or freeze frame zero. */
function OverlayArtwork({ source, original }: {
  source?: SketchyImageResult;
  original: string;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const frames = source?.frames;
  const durations = source?.frameDurations;
  useEffect(() => {
    if (!frames || frames.length < 2 || !imageRef.current) return;
    let index = 0;
    let timer: number;
    const advance = () => {
      index = (index + 1) % frames.length;
      if (imageRef.current) imageRef.current.src = frames[index];
      timer = window.setTimeout(advance, Math.max(10, durations?.[index] ?? 150));
    };
    timer = window.setTimeout(advance, Math.max(10, durations?.[0] ?? 150));
    return () => { window.clearTimeout(timer); };
  }, [frames, durations]);
  if(source?.atlas)return <AtlasArtwork atlas={source.atlas} durations={durations} alt="" width="100%" height="100%"/>;
  return <img ref={imageRef} src={source?.dataUrl ?? original} alt="" draggable={false}
    data-unconverted-artwork={source?.liveSketch ? true : undefined}
    style={{width:'100%',height:'100%',objectFit:'contain'}} />;
}

/** Shared decoration; can live inside SketchyEmote's animated transform. */
export function EmoteOverlayImages({ layers, sources }: ImagesProps) {
  return (
    <>
      {layers.map((layer, index) => {
        const converted = sources[layer.src];
        const src = converted?.dataUrl ?? layer.src;
        return (
          <span
            key={layer.src + '-' + index}
            data-emote-overlay={index}
            aria-hidden="true"
            className="pointer-events-none"
            style={{ position: 'absolute', inset: 0, zIndex: index + 1 }}
          >
            {src && <OverlayArtwork source={converted} original={layer.src} />}
          </span>
        );
      })}
    </>
  );
}

/** A single chat-layout slot with a base and co-located transparent layers. */
export function EmoteOverlayStack({ layers, sources, loading, children, noGapBefore, noGapAfter }: Props) {
  return (
    <span
      data-testid="emote-overlay-stack"
      className="relative inline-flex mx-1 align-middle"
      style={{ verticalAlign: 'middle', ...(noGapBefore ? { marginLeft: 0 } : {}), ...(noGapAfter ? { marginRight: 0 } : {}) }}
    >
      {children}
      <EmoteOverlayImages layers={layers} sources={sources} loading={loading} />
    </span>
  );
}
