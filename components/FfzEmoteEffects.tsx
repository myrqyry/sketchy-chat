import type { ReactNode } from 'react';
import { FFZ_EFFECT_FLAGS, FFZ_SUPPORTED_EFFECTS } from '../utils/ffzModifiers';

interface Props {
  flags: number;
  children: ReactNode;
}

const has = (flags: number, value: number): boolean => (flags & value) !== 0;

/** Independent nested effect planes preserve the GSAP-owned outer transform. */
export function FfzEmoteEffects({ flags, children }: Props) {
  const effects = flags & FFZ_SUPPORTED_EFFECTS;
  if (!effects) return <>{children}</>;

  return (
    <span className="ffz-fx-layer" data-testid="ffz-effect-root"
      data-ffz-grow-x={has(effects, FFZ_EFFECT_FLAGS.growX) ? 'true' : undefined}>
      <span className={[
        'ffz-fx-layer',
        has(effects, FFZ_EFFECT_FLAGS.flipX) ? 'ffz-fx-flip-x' : '',
        has(effects, FFZ_EFFECT_FLAGS.flipY) ? 'ffz-fx-flip-y' : '',
      ].filter(Boolean).join(' ')}>
        <span className={has(effects, FFZ_EFFECT_FLAGS.hyperShake) ? 'ffz-fx-layer ffz-fx-hyper-shake' : 'ffz-fx-layer'}>
          <span className={has(effects, FFZ_EFFECT_FLAGS.jam) ? 'ffz-fx-layer ffz-fx-jam' : 'ffz-fx-layer'}>
            <span className={has(effects, FFZ_EFFECT_FLAGS.bounce) ? 'ffz-fx-layer ffz-fx-bounce' : 'ffz-fx-layer'}>
              <span className={has(effects, FFZ_EFFECT_FLAGS.rainbow) ? 'ffz-fx-layer ffz-fx-rainbow' : 'ffz-fx-layer'}>
                <span className={has(effects, FFZ_EFFECT_FLAGS.hyperRed) ? 'ffz-fx-layer ffz-fx-hyper-red' : 'ffz-fx-layer'}>
                  <span className={has(effects, FFZ_EFFECT_FLAGS.cursed) ? 'ffz-fx-layer ffz-fx-cursed' : 'ffz-fx-layer'}>
                    {children}
                  </span>
                </span>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}
