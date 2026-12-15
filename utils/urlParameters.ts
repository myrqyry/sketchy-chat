/**
 * URL Parameter parser and initial settings loader
 * Follows moonscreens/intro-example patterns for safe URL handling
 * Supports hot reload and HMR refresh
 */

import { AppSettings, type ChatSourcePlatform } from '../types';
import { normalizeYouTubeVideoId, sourceTarget } from './chatSource';
import { decodePortableStyle } from './portableStyle';

export interface UrlParameters {
  style?: ReturnType<typeof decodePortableStyle>;
  styleInvalid?: boolean;
  platform?: ChatSourcePlatform;
  chatProvider?: AppSettings['chatProvider'];
  channel?: string;
  video?: string;
  stats?: boolean;
  theme?: string;
  debug?: boolean;
  settings?: boolean;
}

/**
 * Parse URL search parameters with sanitization and safe defaults
 * Returns parsed values without modifying existing settings
 */
export function parseUrlParameters(): UrlParameters {
  if (typeof window === 'undefined' || !window.location) {
    return {};
  }

  try {
    const params = new URLSearchParams(window.location.search);

    const encodedStyle = new URLSearchParams(window.location.hash.slice(1)).get('style');
    const style = encodedStyle === null ? undefined : decodePortableStyle(encodedStyle);
    return {
      style,
      styleInvalid: encodedStyle !== null && !style ? true : undefined,
      platform: params.has('platform') && ['twitch','kick','youtube','tiktok'].includes(params.get('platform') ?? '')
        ? params.get('platform') as ChatSourcePlatform
        : undefined,
      chatProvider: params.has('chatProvider') && ['auto','chatbus','chatterino'].includes(params.get('chatProvider') ?? '') ? params.get('chatProvider') as AppSettings['chatProvider'] : undefined,
      channel: params.has('channel')
        ? (params.get('platform')==='tiktok'?sourceTarget('tiktok',params.get('channel')??'',''):sanitizeChannelName(params.get('channel')!))
        : undefined,

      video: params.has('video')
        ? normalizeYouTubeVideoId(params.get('video') ?? '') || undefined
        : undefined,

      stats: params.has('stats')
        ? params.get('stats')?.toLowerCase() !== 'false'
        : undefined,

      theme: params.has('theme')
        ? sanitizeThemeColor(params.get('theme')!)
        : undefined,

      debug: params.has('debug')
        ? params.get('debug')?.toLowerCase() !== 'false'
        : undefined,

      settings: params.has('settings')
        ? params.get('settings')?.toLowerCase() !== 'false'
        : undefined,
    };
  } catch (err) {
    console.warn('Failed to parse URL parameters:', err);
    return {};
  }
}

/**
 * Apply URL parameter overrides to existing settings
 * Preserves all values not explicitly present in URL
 */
export function applyUrlOverrides(settings: AppSettings, params: UrlParameters): AppSettings {
  const result = { ...settings, ...params.style };

  if (params.platform) result.platform = params.platform;
  else if (params.video) result.platform = 'youtube';
  else if (params.channel) result.platform = 'twitch'; // legacy OBS links were Twitch-only
  if (params.chatProvider) result.chatProvider = params.chatProvider;
  if (params.channel) result.channel = params.channel;
  if (params.video) result.youtubeVideoId = params.video;

  if (params.theme) {
    result.themeColor = params.theme;
  }

  return result;
}

/**
 * Sanitize channel name - only allow valid Twitch usernames
 */
function sanitizeChannelName(name: string): string {
  // Twitch usernames: alphanumeric, underscores, max 25 chars
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  return clean.slice(0, 25);
}

/**
 * Sanitize theme color - only allow hex codes and known theme names
 */
function sanitizeThemeColor(color: string): string | undefined {
  const clean = color.trim().toLowerCase();

  // Allow valid hex colors
  if (/^#[0-9a-f]{6}$/.test(clean)) {
    return clean;
  }

  // Allow known theme names (will be validated later)
  if (/^[a-z]+$/.test(clean) && clean.length <= 20) {
    return clean;
  }

  return undefined;
}

/**
 * Track URL parameter usage for debug reporting
 */
export function logUrlParameters(params: UrlParameters): void {
  if (params.styleInvalid === true) console.warn('Invalid OBS style link; using saved settings.');
  const active = Object.entries(params)
    .filter(([k, v]) => k !== 'style' && v !== undefined)
    .map(([k, v]) => `${k}=${v}`);

  if (active.length > 0) {
    console.info(`🌐 URL parameters applied: ${active.join(', ')}`);
  }
}


