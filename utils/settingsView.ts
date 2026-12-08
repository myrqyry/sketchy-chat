import type { UrlParameters } from './urlParameters';

/** Fresh setup opens configuration. Existing channels go straight to chat.
 * An explicit ?settings=true/false always wins, including OBS sources.
 */
export const initialSettingsOpen = (
  url: Pick<UrlParameters, 'settings' | 'platform' | 'channel' | 'video'>,
  savedChannel: string,
): boolean => {
  if (url.settings !== undefined) return url.settings;
  return !url.channel && !url.video && !savedChannel.trim();
};
