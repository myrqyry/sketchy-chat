import type { ReactNode } from 'react';
import { BTTV_EFFECT_FLAGS } from '../utils/bttvModifiers';

interface Props { flags: number; children: ReactNode }

export function BttvEmoteEffects({ flags, children }: Props) {
  const cursed = !!(flags & BTTV_EFFECT_FLAGS.cursed);
  const left = !!(flags & BTTV_EFFECT_FLAGS.rotateLeft);
  const right = !!(flags & BTTV_EFFECT_FLAGS.rotateRight);
  const party = !!(flags & BTTV_EFFECT_FLAGS.party);
  const shake = !!(flags & BTTV_EFFECT_FLAGS.shake);
  if (!cursed && !left && !right && !party && !shake) return <>{children}</>;

  return (
    <span data-testid="bttv-effect-root" className="bttv-fx-layer">
      <span className={'bttv-fx-layer' + (left ? ' bttv-fx-rotate-left' : '')}>
        <span className={'bttv-fx-layer' + (right ? ' bttv-fx-rotate-right' : '')}>
          <span className={'bttv-fx-layer' + (cursed ? ' bttv-fx-cursed' : '')}>
            <span className={'bttv-fx-layer' + (party ? ' bttv-fx-party' : '')}>
              <span className={'bttv-fx-layer' + (shake ? ' bttv-fx-shake' : '')}>
                {children}
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}
