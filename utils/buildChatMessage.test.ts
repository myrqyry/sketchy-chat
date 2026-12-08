import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { buildChatMessage } from './buildChatMessage';

describe('native Twitch badge normalization', () => {
  it('keeps defined badge versions and drops absent optional badge entries', () => {
    const message = buildChatMessage({
      username: 'viewer', badges: { broadcaster: '1', subscriber: '12', vip: undefined },
    }, 'hello', DEFAULT_SETTINGS, {});
    expect(message.badges).toEqual({ broadcaster: '1', subscriber: '12' });
    expect(Object.keys(message.badges ?? {})).toEqual(['broadcaster', 'subscriber']);
    expect(message.isMod).toBe(true);
  });
  it('preserves the null badge contract when the tags contain no badges', () => {
    expect(buildChatMessage({username:'viewer'}, 'hello', DEFAULT_SETTINGS, {}).badges).toBeNull();
  });
});
