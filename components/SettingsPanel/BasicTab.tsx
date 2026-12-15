import React, { useState } from 'react';
import {
  AppSettings,
  ChatMode,
  MessageShape,
  DimensionPreset,
  type ChatSourcePlatform,
} from '../../types';
import { SketchyInput, SketchySlider, SketchyCheckbox, SketchySelect, SketchyButton } from '../SketchyUI';
import { buildObsUrl } from '../../utils/portableStyle';
import { normalizePrintMaterial, PRINT_MATERIALS } from '../../utils/printMaterials';
import { clearOpfsCache, getOpfsUsage } from '../../utils/opfsStorage';
import { PresetManager } from './PresetManager';
import {MIN_EMOTE_FRAME_THRESHOLD,MAX_EMOTE_FRAME_THRESHOLD} from '../../utils/emoteFramePolicy';
import { CompactImageInkEditor } from './CompactImageInkEditor';
import { PanelCard, PanelSection, PanelText } from './PanelPrimitives';
import { useThemeColors } from './SettingsThemeContext';
import {
  CHAT_MODES,
  MESSAGE_SHAPES,
  DIMENSION_PRESETS_UI,
  DOODLE_STYLES,
  DEFAULT_SETTINGS,
} from './constants';
import { CHAT_FONTS, normalizeChatFont } from '../../constants/chatFonts';
import { getLocalChatbusRelayStatus, type LocalChatbusRelayStatus } from '../../utils/chatbusRelay';
import { nativeDiscoveryAllowed, nativePreference } from '../../utils/chatterinoSource';
import { CHAT_SOURCE_OPTIONS, normalizeYouTubeVideoId, sourceTarget } from '../../utils/chatSource';
import { beginYouTubeLocalOAuth, disconnectYouTubeLocalOAuth, getYouTubeLocalOAuthStatus } from '../../utils/localOAuth';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  connected: boolean;
  onConnect?: () => void | Promise<void>;
  onDisconnect?: () => void | Promise<void>;
}

const formatSize = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const BasicTab: React.FC<Props> = React.memo(({ settings, setSettings, connected, onConnect, onDisconnect }) => {
  const themeColors = useThemeColors();
  const [cacheSize, setCacheSize] = React.useState<number | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);
  const [youtubeOAuth, setYoutubeOAuth] = useState({available:false, configured:false, connected:false});
  const [relayStatus,setRelayStatus]=useState<LocalChatbusRelayStatus | null>(null);
  const preference = nativePreference(settings.chatProvider);
  const directAllowed = preference !== 'chatterino';
  const nativeAllowed = nativeDiscoveryAllowed(globalThis.location?.origin ?? '');
  const relayPlatforms = relayStatus?.available ? relayStatus.platforms : [];
  const target = sourceTarget(settings.platform,settings.channel,settings.youtubeVideoId);
  const selectedStreamerbot = directAllowed && relayStatus?.available === true &&
    relayStatus.streamerbotRoom?.platform === settings.platform &&
    relayStatus.streamerbotRoom.target === target;
  // Auto must retain fallback settings; a configured matching Streamer.bot
  // room takes precedence over both direct provider credentials and discovery.
  const showNativeHelp = preference === 'chatterino' ||
    (preference === 'auto' && nativeAllowed && relayStatus !== null && !selectedStreamerbot);
  const showDirectProvider = directAllowed && relayStatus !== null && !selectedStreamerbot;
  const showYouTube = showDirectProvider && settings.platform === 'youtube';
  const youtubeApiKeyConfigured = Boolean(import.meta.env.VITE_YOUTUBE_API_KEY?.trim());
  const showYouTubeOAuth = showYouTube && !youtubeApiKeyConfigured;
  React.useEffect(()=>{
    if(!directAllowed)return;
    const controller=new AbortController();
    void getLocalChatbusRelayStatus(undefined,controller.signal).then(status=>{
      if(!controller.signal.aborted)setRelayStatus(status);
    }).catch(()=>{
      if(!controller.signal.aborted)setRelayStatus({available:false,protocol:1,platforms:[]});
    });
    return ()=>controller.abort();
  },[directAllowed]);
  const [youtubeOAuthError, setYoutubeOAuthError] = useState<string | null>(null);

  const refreshYouTubeOAuth = React.useCallback(async () => {
    const status = await getYouTubeLocalOAuthStatus();
    setYoutubeOAuth(status);
    return status;
  }, []);

  React.useEffect(() => {
    if (!showYouTubeOAuth) return;
    void refreshYouTubeOAuth();
  }, [showYouTubeOAuth, refreshYouTubeOAuth]);

  const handleYouTubeOAuthSignIn = async () => {
    setYoutubeOAuthError(null);
    try {
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.set('platform', 'youtube');
      returnUrl.searchParams.set('chatProvider', preference);
      returnUrl.searchParams.delete('channel');
      const videoId = normalizeYouTubeVideoId(settings.youtubeVideoId);
      if (videoId) returnUrl.searchParams.set('video', videoId);
      else returnUrl.searchParams.delete('video');
      returnUrl.searchParams.set('settings', 'true');
      await beginYouTubeLocalOAuth(returnUrl.pathname + returnUrl.search);
    } catch (error) { setYoutubeOAuthError(error instanceof Error ? error.message : 'Unable to start YouTube sign-in'); }
  };
  const handleYouTubeOAuthSignOut = async () => {
    setYoutubeOAuthError(null);
    try {
      if (connected) await onDisconnect?.();
      await disconnectYouTubeLocalOAuth();
      await refreshYouTubeOAuth();
    } catch (error) { setYoutubeOAuthError(error instanceof Error ? error.message : 'Unable to sign out of YouTube'); }
  };

  React.useEffect(() => {
    void getOpfsUsage().then(setCacheSize).catch((error: unknown) => {
      console.warn('Failed to read sketchy image cache size:', error);
    });
  }, []);

  React.useEffect(() => {
    const normalized = normalizeChatFont(settings.messageFont);
    document.documentElement.style.setProperty('--chat-font', `'${normalized === 'random' ? CHAT_FONTS[0].id : normalized}', cursive`);
  }, [settings.messageFont]);

  const handleClearCache = async () => {
    await clearOpfsCache();
    const updatedSize = await getOpfsUsage();
    setCacheSize(updatedSize);
  };

  const handleCopyUrl = () => {
    setCopyError(null);
    try {
      const url = buildObsUrl(window.location.href, settings);
      void navigator.clipboard.writeText(url.toString()).then(() => {
        setCopyStatus('copied');
        setTimeout(() => { setCopyStatus('idle'); }, 2000);
      }).catch(() => { setCopyError('Clipboard unavailable. Could not copy OBS URL.'); });
    } catch (error) {
      setCopyError(error instanceof Error ? error.message : 'Could not create OBS URL.');
    }
  };

    return (
      <div className="@container min-w-0 w-full">
      <div data-basic-settings className="flex flex-col gap-4">
<PanelCard as="section" data-settings-section="connection" className="p-3 space-y-3">
  <PanelSection title="Connection & Presets" description="Your stream channel, OBS link, and saved appearances.">
    <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 @min-[880px]:grid-cols-12 gap-x-3 gap-y-3 items-start">
        <div data-basic-group="connection" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-6">
          <PanelSection
            title="Channel Connection" className="!space-y-1"
            action={
              target ? (
                <SketchyButton
                  onClick={handleCopyUrl}
                  size="sm"
                  variant="default"
                  ariaLabel={copyStatus === 'copied' ? 'OBS URL copied' : 'Copy OBS URL'}
                  strokeColor={themeColors.strokeColor}
                  textColor={copyStatus === 'copied' ? '#22c55e' : themeColors.textColor}
                  fillColor={themeColors.surfaceColor || themeColors.backgroundColor}
                  className={`${copyStatus === 'copied' ? 'scale-110' : 'opacity-60 hover:opacity-100'} [&_button]:!text-sm`}
                >
                  {copyStatus === 'copied' ? '✓ URL copied' : '🔗 Copy OBS URL'}
                </SketchyButton>
              ) : null
            }
          >
            <div className="space-y-2">
              <p className="sketch-help-text text-sm">OBS links include core visual settings. Local stickers, custom trigger rules and premium effects stay in this browser.</p>
              {copyError !== null && <p role="alert" className="text-xs">{copyError}</p>}
              <SketchySelect
                value={settings.platform}
                onChange={(val) => { setSettings((s) => ({ ...s, platform: val as ChatSourcePlatform })); }}
                options={CHAT_SOURCE_OPTIONS}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
                themeColors={themeColors}
              />
              <SketchySelect value={settings.chatProvider ?? 'auto'}
                onChange={val=>{setSettings(s=>({...s,chatProvider:val as AppSettings['chatProvider']}));}}
                options={[{value:'auto',label:'Auto · prefer shared native feed'},{value:'chatbus',label:'Direct Chatbus'},{value:'chatterino',label:'Chatterino only'}]}
                strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} themeColors={themeColors}/>
              {showNativeHelp && <p data-backend-help="chatterino" className="sketch-help-text text-sm">{nativeAllowed
                ? preference === 'chatterino'
                  ? 'Native chat requires an explicitly shared channel in Chatterino. No direct fallback.'
                  : 'Native chat requires an explicitly shared channel in Chatterino. Auto falls back to the normal provider connection.'
                : 'Native sharing is available on the approved Pages origin or local port 5219 only.'}</p>}
              <div className="flex gap-2">
                <SketchyInput
                  value={settings.platform === 'youtube' ? settings.youtubeVideoId : settings.channel}
                  onChange={(val) => { setSettings((s) => s.platform === 'youtube'
                    ? { ...s, youtubeVideoId: val }
                    : { ...s, channel: s.platform==='tiktok'?val:val.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') }); }}
                  hint={settings.platform === 'youtube' ? 'YouTube video ID or live URL' : settings.platform==='tiktok'?'TikTok username or LIVE URL':`${settings.platform === 'kick' ? 'Kick' : 'Twitch'} channel`}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                  className="flex-1"
                />
                <SketchyButton
                  onClick={() => { void (connected ? onDisconnect : onConnect)?.(); }}
                  disabled={!(connected ? onDisconnect : onConnect) || (!connected&&!target)}
                variant="primary"
                size="md"
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
                fillColor={connected ? themeColors.strokeColor : themeColors.primaryContainer || themeColors.strokeColor}
                ariaLabel={connected ? 'Disconnect' : 'Connect'}
                >
                  {connected ? '🔌 Disconnect' : '🔗 Connect'}
                </SketchyButton>
              </div>
              {showDirectProvider && settings.platform==='tiktok' && <p data-backend-help="tiktok" className="text-sm opacity-75">{relayPlatforms.includes('tiktok')?'TikTok LIVE uses the local Chatbus host. Stream must be live.':preference==='auto' && nativeAllowed?'Direct TikTok fallback requires the local Sketchy Chat host.':'TikTok LIVE requires the local Sketchy Chat host; static Pages cannot connect directly.'}</p>}
              {selectedStreamerbot && <p className="text-sm opacity-75" data-streamerbot-room>Local Streamer.bot feed configured for this room.</p>}
              {showYouTube && youtubeApiKeyConfigured && <p data-backend-help="youtube-api" className="text-sm opacity-75">Using the configured YouTube API key for direct chat.</p>}
              {showYouTubeOAuth && (
                <div data-backend-help="youtube-oauth" className="flex flex-wrap items-center gap-2 pt-1">
                  {youtubeOAuth.available && youtubeOAuth.configured ? (
                    <SketchyButton
                      onClick={youtubeOAuth.connected ? handleYouTubeOAuthSignOut : handleYouTubeOAuthSignIn}
                      variant="default"
                      size="sm"
                      strokeColor={themeColors.strokeColor}
                      textColor={themeColors.textColor}
                      fillColor={themeColors.surfaceColor || themeColors.backgroundColor}
                      ariaLabel={youtubeOAuth.connected ? 'Sign out YouTube' : 'Sign in to YouTube'}
                    >
                      {youtubeOAuth.connected ? '✓ YouTube signed in · Sign out' : '▶ Sign in to YouTube'}
                    </SketchyButton>
                  ) : (
                    <p className="sketch-help-text text-sm leading-snug">
                      {relayPlatforms.includes('youtube')?'Public YouTube chat is available through the local host without signing in. Official API or OAuth is preferred when configured.':youtubeOAuth.available
                        ? 'Local OAuth is available; configure SKETCHY_YOUTUBE_CLIENT_ID in the local host environment.'
                        : 'Local OAuth is loopback-only. Hosted YouTube can use VITE_YOUTUBE_API_KEY.'}
                    </p>
                  )}
                  {youtubeOAuthError && <p role="alert" className="text-sm text-red-500">{youtubeOAuthError}</p>}
                </div>
              )}
            </div>
          </PanelSection>
        </div>

        <div data-basic-group="presets" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-6">
          <PresetManager compact
            settings={settings}
            onLoad={(newSettings) => { setSettings((current) => ({ ...DEFAULT_SETTINGS, ...newSettings, messageFont: normalizeChatFont(newSettings.messageFont), platform: current.platform, chatProvider: current.chatProvider, channel: current.channel, youtubeVideoId: current.youtubeVideoId })); }}
            strokeColor={themeColors.strokeColor}
            textColor={themeColors.textColor}
          />
        </div>
    </div>
  </PanelSection>
</PanelCard>

<PanelCard as="section" data-settings-section="layout" className="p-3 space-y-3">
  <PanelSection title="Layout & Display" description="Message arrangement, shape, spacing, width, and limits.">
    <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 @min-[880px]:grid-cols-12 gap-x-3 gap-y-3 items-start">
        <div data-basic-group="chat-mode" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <PanelSection className="!space-y-1" title="Chat Mode">
            <SketchySelect
              value={settings.chatMode}
              onChange={(val) => { setSettings((s) => ({ ...s, chatMode: val as ChatMode })); }}
              options={CHAT_MODES.map((m) => ({ value: m.id, label: m.label }))}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
              themeColors={themeColors}
            />
          </PanelSection>
        </div>

        <div data-basic-group="shape" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <PanelSection className="!space-y-1" title="Message Box Shape">
            <SketchySelect
              value={settings.messageShape}
              onChange={(val) => { setSettings((s) => ({ ...s, messageShape: val as MessageShape })); }}
              options={MESSAGE_SHAPES.map((m) => ({ value: m.id, label: m.label }))}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
              themeColors={themeColors}
            />
          </PanelSection>
        </div>

        <div data-basic-group="width" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-4">
          <PanelSection className="!space-y-1" title="Message Width">
            <SketchySelect
              value={settings.dimensionPreset}
              onChange={(val) => { setSettings((s) => ({ ...s, dimensionPreset: val as DimensionPreset })); }}
              options={DIMENSION_PRESETS_UI.map((d) => ({ value: d.id, label: d.label }))}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
              themeColors={themeColors}
            />
            {settings.dimensionPreset === 'custom' && (
              <div className="mt-2">
                <SketchyInput
                  type="number"
                  value={String(settings.customMessageWidth)}
                  onChange={(val) => { setSettings((s) => ({ ...s, customMessageWidth: parseInt(val) || 400 })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                  min={100}
                  max={1200}
                />
              </div>
            )}
          </PanelSection>
        </div>

        <div data-basic-group="message-spacing" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <SketchySlider
            showValue={false}
            label={'Message Spacing: ' + settings.messageSpacing + ' px'}
            min={0}
            max={48}
            step={1}
            value={settings.messageSpacing}
            onChange={(value) => { setSettings((current) => ({
              ...current, messageSpacing: Math.round(value),
            })); }}
            strokeColor={themeColors.strokeColor}
            textColor={themeColors.textColor}
          />
        </div>

        {settings.chatMode !== 'danmaku' && (
        <div data-basic-group="exit-edge-fade" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <SketchySlider
            showValue={false}
            label={'Exit Edge Fade: ' + settings.exitEdgeFade + '%'}
            min={0}
            max={40}
            step={1}
            value={settings.exitEdgeFade}
            onChange={(value) => { setSettings((current) => ({
              ...current, exitEdgeFade: Math.round(value),
            })); }}
            strokeColor={themeColors.strokeColor}
            textColor={themeColors.textColor}
          />
          <p className="sketch-help-text text-sm leading-snug mt-1">Softens older chat where it leaves the canvas. Follows the current chat mode automatically.</p>
        </div>
        )}

        <div data-basic-group="limits" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-4">
          <div className="grid grid-cols-2 gap-3">
            <section className="space-y-1">
               <label htmlFor="max-messages" className="block text-lg font-bold opacity-80 mb-1">Max Messages</label>
               <SketchyInput
                 id="max-messages"
                 type="number"
                 value={String(settings.maxMessages)}
                 onChange={(val) => { setSettings((s) => ({ ...s, maxMessages: parseInt(val) || 15 })); }}
                 strokeColor={themeColors.strokeColor}
                 textColor={themeColors.textColor}
                 min={1}
                 max={100}
               />
            </section>
            <section className="space-y-1">
               <label htmlFor="hide-timer" className="block text-lg font-bold opacity-80 mb-1">Hide Timer (s)</label>
               <SketchyInput
                 id="hide-timer"
                 type="number"
                 value={String(settings.hideAfter / 1000)}
                 onChange={(val) => { setSettings((s) => ({ ...s, hideAfter: (parseInt(val) || 0) * 1000 })); }}
                 strokeColor={themeColors.strokeColor}
                 textColor={themeColors.textColor}
                 min={0}
               />
            </section>
          </div>
        </div>
    </div>
  </PanelSection>
</PanelCard>

<PanelCard as="section" data-settings-section="text" className="p-3 space-y-3">
  <PanelSection title="Text & Readability" description="Fonts, message text size, and wrapping rules.">
    <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 @min-[880px]:grid-cols-12 gap-x-3 gap-y-3 items-start">
        <div data-basic-group="font" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <div className="space-y-1">
             <label htmlFor="chat-font" className="block text-lg font-bold opacity-80 mb-1">Chat Font</label>
              <SketchySelect
                id="chat-font"
                value={normalizeChatFont(settings.messageFont)}
                onChange={(val) => { setSettings((s) => ({ ...s, messageFont: normalizeChatFont(val) })); }}
                options={[
                  { value: 'random', label: 'Random (per message)' },
                  ...CHAT_FONTS.map((f) => ({ value: f.id, label: f.label }))
                ]}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
                themeColors={themeColors}
              />
           </div>
        </div>

<div data-basic-group="text-size" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
  <SketchySlider showValue={false}
                label={`Text Size: ${settings.textSizeMultiplier.toFixed(1)}x`}
                min={0.5}
                max={3}
                step={0.1}
                value={settings.textSizeMultiplier}
                onChange={(val) => { setSettings((s) => ({ ...s, textSizeMultiplier: val })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
</div>

<div data-basic-group="text-toggles" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-12 flex flex-wrap items-center gap-x-5 gap-y-3">
<SketchyCheckbox checked={settings.enableTextWrapping} onChange={(c) => { setSettings((s) => ({ ...s, enableTextWrapping: c })); }} label="Wrap Text" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
</div>

        {settings.enableTextWrapping && (
        <div data-basic-group="max-lines" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
              <div>
                <SketchySlider showValue={false}
                  label={`Max Lines: ${settings.maxMessageLines === 0 ? 'Unlimited' : settings.maxMessageLines}`}
                  min={0}
                  max={10}
                  step={1}
                  value={settings.maxMessageLines}
                  onChange={(val) => { setSettings((s) => ({ ...s, maxMessageLines: val })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                />
              </div>
        </div>
        )}
    </div>
  </PanelSection>
</PanelCard>

<PanelCard as="section" data-settings-section="media" className="p-2.5">
  <PanelSection title="Emotes & Badges" className="!space-y-2">
    <div data-basic-group="media-toggles" className="flex flex-wrap gap-x-3 gap-y-1.5">
      <SketchyCheckbox
        checked={settings.sketchyEmotes}
        onChange={enabled => { setSettings(current => ({ ...current, sketchyEmotes: enabled })); }}
        label="Sketchy Emotes" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
      />
      <SketchyCheckbox
        checked={settings.sketchyBadges}
        onChange={enabled => { setSettings(current => ({ ...current, sketchyBadges: enabled })); }}
        label="Sketchy Badges" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
      />
      {(settings.sketchyEmotes || settings.sketchyBadges) && (
      <SketchyCheckbox
        checked={settings.imageVectorStyle === 'noto'}
        onChange={enabled => { setSettings(current => ({ ...current, imageVectorStyle: enabled ? 'noto' : 'classic' })); }}
        label="Noto Vector Ink" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
      />
      )}
      <SketchyCheckbox
        checked={settings.sevenTVPaintsEnabled}
        onChange={enabled => { setSettings(current => ({ ...current, sevenTVPaintsEnabled: enabled })); }}
        label="7TV Paints" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
      />
    </div>
    {settings.sketchyEmotes && (
    <div data-basic-group="emote-animation" className="min-w-0 space-y-2">
      <SketchyCheckbox checked={settings.optimizeLongEmotes}
        onChange={enabled => { setSettings(current => ({ ...current, optimizeLongEmotes: enabled })); }}
        label="Optimize long animations" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}/>
      <PanelText>Halves source frames above the threshold while keeping the original loop duration. Shorter emotes and badges are unchanged.</PanelText>
      {settings.optimizeLongEmotes && <SketchySlider label="Frame count threshold"
        min={MIN_EMOTE_FRAME_THRESHOLD} max={MAX_EMOTE_FRAME_THRESHOLD} step={4}
        value={settings.emoteFrameThreshold}
        onChange={value => { setSettings(current => ({ ...current, emoteFrameThreshold: value })); }}
        strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}/>}
    </div>
    )}
    {(!settings.sketchyEmotes || !settings.sketchyBadges) && (!settings.linkImageRoughSettings || (!settings.sketchyEmotes && !settings.sketchyBadges)) && (
      <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 gap-2">
        {!settings.sketchyEmotes && <SketchySlider compact label="Emote size" min={0.5} max={3} step={0.1}
          value={settings.emoteSizeMultiplier} onChange={value => { setSettings(current => ({ ...current, emoteSizeMultiplier: value })); }} />}
        {!settings.sketchyBadges && <SketchySlider compact label="Badge size" min={0.5} max={3} step={0.1}
          value={settings.badgeSizeMultiplier} onChange={value => { setSettings(current => ({ ...current, badgeSizeMultiplier: value })); }} />}
      </div>
    )}
    <CompactImageInkEditor settings={settings} setSettings={setSettings} />
  </PanelSection>
</PanelCard>

<PanelCard as="section" data-settings-section="decoration" className="p-3 space-y-3">
  <PanelSection title="Appearance & Doodles" description="Bubble opacity, user colors, decorative effects, and doodle controls.">
    <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 @min-[880px]:grid-cols-12 gap-x-3 gap-y-3 items-start">
        <div data-basic-group="print-material" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <label className="block font-bold text-sm mb-1">Print material</label>
          <SketchySelect ariaLabel="Print material" value={settings.printMaterial}
            options={PRINT_MATERIALS} onChange={value => { setSettings(s => ({ ...s, printMaterial: normalizePrintMaterial(value) })); }}
            strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} themeColors={themeColors} />
          <p className="sketch-help-text text-sm mt-1">{PRINT_MATERIALS.find(item => item.value === settings.printMaterial)?.description}</p>
          {settings.printMaterial !== 'sketch' && !settings.userColorMessageBoxes && <SketchyCheckbox checked={settings.printMaterialPalette}
            onChange={value => { setSettings(s => ({ ...s, printMaterialPalette: value })); }}
            label="Material colors" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />}

        </div>
        <div data-basic-group="opacity" className="min-w-0 @min-[520px]:col-span-1 @min-[880px]:col-span-4">
          <SketchySlider showValue={false}
             label={`Opacity: ${String(Math.round(settings.opacity * 100))}%`}
             min={0.1}
             max={1}
             step={0.05}
             value={settings.opacity}
             onChange={(val) => { setSettings((s) => ({ ...s, opacity: val })); }}
             strokeColor={themeColors.strokeColor}
             textColor={themeColors.textColor}
           />
        </div>

<div data-basic-group="appearance-toggles" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-12 flex flex-wrap items-center gap-x-5 gap-y-3">
<SketchyCheckbox checked={settings.userColorMessageBoxes} onChange={(c) => { setSettings((s) => ({ ...s, userColorMessageBoxes: c })); }} label="User Colors" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
{settings.chatMode !== 'bubble' && settings.chatMode !== 'comic' && (
<SketchyCheckbox checked={settings.messageTailEnabled} onChange={(c) => { setSettings((s) => ({ ...s, messageTailEnabled: c })); }} label="Speech Tail" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
)}
<SketchyCheckbox checked={settings.shadowEnabled} onChange={(c) => { setSettings((s) => ({ ...s, shadowEnabled: c })); }} label="Drop Shadow" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
<SketchyCheckbox checked={settings.doodleEnabled} onChange={(c) => { setSettings((s) => ({ ...s, doodleEnabled: c })); }} label="Enable Doodles" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
</div>

            {settings.shadowEnabled && (
              <PanelCard className="pt-4">
                <SketchySlider
                  label={`Drop Shadow Depth: ${String(settings.shadowIntensity)}px`}
                  min={1}
                  max={20}
                  step={1}
                  value={settings.shadowIntensity}
                  onChange={(val) => { setSettings((s) => ({ ...s, shadowIntensity: val })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                />
              </PanelCard>
            )}

        {settings.doodleEnabled && (
        <div data-basic-group="doodles" className="min-w-0 @min-[520px]:col-span-2 @min-[880px]:col-span-8">
              <div className="grid grid-cols-1 @min-[620px]:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="doodle-style" className="block text-lg font-bold opacity-80 mb-1">Doodle Style</label>
                  <SketchySelect
                    id="doodle-style"
                    value={settings.alertDoodle}
                    onChange={(val) => { setSettings((s) => ({ ...s, alertDoodle: val as typeof settings.alertDoodle })); }}
                    options={DOODLE_STYLES.map((d) => ({ value: d.id, label: d.label }))}
                    strokeColor={themeColors.strokeColor}
                    textColor={themeColors.textColor}
                    themeColors={themeColors}
                  />
                </div>
                {settings.alertDoodle !== 'none' && (
                <SketchySlider showValue={false}
                  label={`Doodle Density: ${String(settings.doodleDensity)}`}
                  min={1}
                  max={8}
                  step={1}
                  value={settings.doodleDensity}
                  onChange={(val) => { setSettings((s) => ({ ...s, doodleDensity: val })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                />
                )}
              </div>
        </div>
        )}
    </div>
  </PanelSection>
</PanelCard>

<PanelCard as="section" data-settings-section="maintenance" className="p-3 space-y-3">
  <PanelSection title="Asset Cache" description="Manage cached image conversions without changing your other settings.">

<div data-basic-group="cache" className="w-full">
  <PanelCard className="flex items-center justify-between gap-3 text-base p-2!">
    <PanelText className="italic">Asset Cache: {cacheSize !== null ? formatSize(cacheSize) : '...'}</PanelText>
    <SketchyButton
      onClick={handleClearCache}
      size="sm"
      variant="default"
      strokeColor={themeColors.strokeColor}
      textColor={themeColors.textColor}
      fillColor={themeColors.surfaceColor || themeColors.backgroundColor}
      className="[&_button]:!text-base"
    >
      Clear Cache
    </SketchyButton>
  </PanelCard>
</div>
  </PanelSection>
</PanelCard>
      </div>
      </div>
    );
});
