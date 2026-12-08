import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BttvEmoteEffects } from './BttvEmoteEffects';
import { BTTV_EFFECT_FLAGS } from '../utils/bttvModifiers';

describe('BetterTTV extended emote effects', () => {
  it('preserves content while composing five independent visual effect planes', () => {
    const flags = BTTV_EFFECT_FLAGS.cursed | BTTV_EFFECT_FLAGS.rotateLeft |
      BTTV_EFFECT_FLAGS.rotateRight | BTTV_EFFECT_FLAGS.party | BTTV_EFFECT_FLAGS.shake;
    render(<BttvEmoteEffects flags={flags}><img src="/lul.webp" alt="LUL" /></BttvEmoteEffects>);
    const wrapper = screen.getByTestId('bttv-effect-root');
    for (const className of [
      '.bttv-fx-cursed', '.bttv-fx-rotate-left', '.bttv-fx-rotate-right',
      '.bttv-fx-party', '.bttv-fx-shake',
    ]) expect(wrapper.querySelector(className)).not.toBeNull();
    expect(screen.getByAltText('LUL')).not.toBeNull();
  });

  it('does not change markup for a message with no extended flags', () => {
    render(<BttvEmoteEffects flags={BTTV_EFFECT_FLAGS.flipX}><img alt="Base" src="/b" /></BttvEmoteEffects>);
    expect(screen.queryByTestId('bttv-effect-root')).toBeNull();
  });
});
