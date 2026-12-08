import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import type { Options as RoughOptions } from 'roughjs/bin/core';
import { convertSvgToRoughMarkup, sanitizeSvgMarkup, svgMarkupToDataUrl } from '../utils/roughSvg';

export interface RoughSvgSurfaceHandle {
  getPlainSvgMarkup: () => string;
  getRoughSvgMarkup: () => string;
}

interface Props {
  svg: string;
  options: RoughOptions;
  size?: number;
  showRough?: boolean;
  roughSvgMarkup?: string;
  className?: string;
}

/**
 * Reusable SVG surface for a viewer, editor, or export dialog. The generated markup
 * is standalone SVG (not a canvas screenshot) and is never inserted as unsafe HTML.
 */
export const RoughSvgSurface = forwardRef<RoughSvgSurfaceHandle, Props>(
  function RoughSvgSurface({ svg, options, size = 160, showRough = true, roughSvgMarkup, className = '' }, ref) {
    const original = useMemo(() => sanitizeSvgMarkup(svg), [svg]);
    const roughSvg = useMemo(() => roughSvgMarkup ?? convertSvgToRoughMarkup(original, options), [original, options, roughSvgMarkup]);
    useImperativeHandle(ref, () => ({
      getPlainSvgMarkup: () => original,
      getRoughSvgMarkup: () => roughSvg,
    }), [original, roughSvg]);

    return (
      <div className={className}>
        <div data-rough-svg-output style={{ display: showRough ? 'block' : 'none' }}>
          <img src={svgMarkupToDataUrl(roughSvg)} width={size} height={size}
            alt="Hand-drawn SVG preview" className="object-contain" />
        </div>
        <div data-original-svg-output style={{ display: showRough ? 'none' : 'block' }}>
          <img src={svgMarkupToDataUrl(original)} width={size} height={size}
            alt="Original SVG preview" className="object-contain" />
        </div>
      </div>
    );
  }
);
