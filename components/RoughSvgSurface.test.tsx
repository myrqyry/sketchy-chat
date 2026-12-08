import React, { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { RoughSvgSurface, type RoughSvgSurfaceHandle } from './RoughSvgSurface';
import { NOTO_SVG_ROUGH_PRESET } from '../utils/roughSvg';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#efa45a"/><path d="M10 20 L38 20" stroke="#352626" stroke-width="2"/></svg>';

describe('RoughSvgSurface', () => {
  it('keeps the original SVG and produces a portable rough SVG with actual paths', async () => {
    const ref = createRef<RoughSvgSurfaceHandle>();
    const { container } = render(<RoughSvgSurface ref={ref} svg={svg} options={NOTO_SVG_ROUGH_PRESET} />);
    await waitFor(() => {
      const rough = ref.current?.getRoughSvgMarkup();
      expect(rough).toContain('<svg');
      expect(rough).toContain('<path');
    });
    expect(ref.current?.getPlainSvgMarkup()).toContain('circle');
    expect(container.querySelector('[data-rough-svg-output]')).not.toBeNull();
  });
});
