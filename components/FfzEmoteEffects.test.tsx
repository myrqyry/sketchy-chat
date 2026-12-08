import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FfzEmoteEffects } from './FfzEmoteEffects';

describe('FFZ effect modifier rendering', () => {
  it('keeps layered emote children together through combined hidden FFZ effect flags', () => {
    render(
      <FfzEmoteEffects flags={1 | 2 | 8 | 2048 | 4096 | 8192 | 16384 | 32768 | 65536}>
        <span data-testid="stack"><img alt="Base" src="/base.png"/><img alt="" src="/hat.png"/></span>
      </FfzEmoteEffects>,
    );
    const scope = screen.getByTestId('ffz-effect-root');
    expect(scope.querySelector('.ffz-fx-flip-x')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-rainbow')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-hyper-red')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-hyper-shake')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-cursed')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-jam')).not.toBeNull();
    expect(scope.querySelector('.ffz-fx-bounce')).not.toBeNull();
    expect(scope.getAttribute('data-ffz-grow-x')).toBe('true');
    expect(screen.getByTestId('stack').querySelectorAll('img')).toHaveLength(2);
  });

  it('leaves unchanged emotes unwrapped and ignores unsupported flags', () => {
    const { rerender } = render(<FfzEmoteEffects flags={0}><span data-testid="plain" /></FfzEmoteEffects>);
    expect(screen.queryByTestId('ffz-effect-root')).toBeNull();
    rerender(<FfzEmoteEffects flags={16}><span data-testid="plain" /></FfzEmoteEffects>);
    expect(screen.queryByTestId('ffz-effect-root')).toBeNull();
  });
});
