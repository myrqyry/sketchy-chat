import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { buildObsUrl, encodePortableStyle, decodePortableStyle } from './portableStyle';
import { applyUrlOverrides, parseUrlParameters } from './urlParameters';

describe('portable OBS style', () => {
  afterEach(() => { history.replaceState({}, '', location.pathname); });

  it('restores selected and default visual settings into an independent browser profile', () => {
    const source = { ...DEFAULT_SETTINGS, platform: 'kick' as const, channel: 'test_channel',
      themeColor: '#ff7755', chatMode: 'flow' as const, opacity: .65, sketchyEmotes: true,
      imageRoughOptions: { ...DEFAULT_SETTINGS.imageRoughOptions, hachureGap: 3 } };
    const url = buildObsUrl('https://example.test/sketchy/?settings=true&token=private#old', source);
    expect(url.pathname).toBe('/sketchy/');
    expect(url.searchParams.get('platform')).toBe('kick');
    expect(url.searchParams.get('channel')).toBe('test_channel');
    expect(url.searchParams.has('token')).toBe(false);
    history.replaceState({}, '', '/' + url.search + url.hash);
    const target = applyUrlOverrides({ ...DEFAULT_SETTINGS, roughness: 5, themeColor: '#123456' }, parseUrlParameters());
    expect(target).toEqual(source);
  });

  it('excludes local artwork, custom rules, premium effects and connection fields from style data', () => {
    const source = { ...DEFAULT_SETTINGS, channel: 'private_channel', localStickers: [{ code: ':private:', url: 'data:image/png;base64,secret' }], premiumStyle: { glow: { color: '#123456', intensity: .5, pulse: false, pulseSpeed: 1 } } };
    const decoded = decodePortableStyle(encodePortableStyle(source));
    expect(decoded).toBeDefined();
    for (const field of ['platform', 'channel', 'youtubeVideoId', 'chatProvider', 'localStickers', 'triggerRules', 'premiumStyle']) {
      expect(decoded).not.toHaveProperty(field);
    }
  });

  it('rejects corrupt, oversized and unsupported style payloads', () => {
    expect(decodePortableStyle('invalid!')).toBeUndefined();
    expect(decodePortableStyle('a'.repeat(9000))).toBeUndefined();
    expect(decodePortableStyle(btoa(JSON.stringify({ v: 2, style: {} })))).toBeUndefined();
    expect(decodePortableStyle(btoa(JSON.stringify({ v: 1, style: { maxMessages: 10000000 } })))).toBeUndefined();
    history.replaceState({}, '', '/?channel=legacy#style=bad');
    expect(applyUrlOverrides(DEFAULT_SETTINGS, parseUrlParameters()).channel).toBe('legacy');
  });

  it('copies only the native provider preference, never a bridge capability',()=>{
    const url=buildObsUrl('https://example.test/?nativeLocal=secret#chatterino=secret',{...DEFAULT_SETTINGS,channel:'room',chatProvider:'chatterino'});
    expect(url.searchParams.get('chatProvider')).toBe('chatterino');
    expect(url.href).not.toContain('secret');
    history.replaceState({},'',url.search+url.hash);
    expect(applyUrlOverrides(DEFAULT_SETTINGS,parseUrlParameters()).chatProvider).toBe('chatterino');
  });
  it('normalizes YouTube source without copying unrelated search parameters', () => {
    const url = buildObsUrl('https://example.test/?channel=old&debug=true', {
      ...DEFAULT_SETTINGS, platform: 'youtube', youtubeVideoId: 'https://youtu.be/abc123XYZ_0',
    });
    expect(url.searchParams.get('video')).toBe('abc123XYZ_0');
    expect(url.searchParams.has('channel')).toBe(false);
    expect(url.searchParams.has('debug')).toBe(false);
  });
});
