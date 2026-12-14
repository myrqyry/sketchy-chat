/**
 * Sketchy Chat Overlay - Main Application
 * 
 * Full featured multi-platform chat overlay with:
 * - Rough.js hand-drawn styling with all options
 * - GSAP animations with multiple presets
 * - Seed-based color theming
 * - Multiple chat display modes
 * - Trigger rules with annotations
 */

import React, { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { AppSettings, ChatMessage, DIMENSION_PRESETS, STROKE_DASH_PATTERNS, MessageRenderConfig } from './types';
import ChatMessageItem from './components/ChatMessageItem';
import { SketchyButton } from './components/SketchyUI';
import {LargeEmoteDisplay} from './components/LargeEmoteDisplay';
import { SettingsLauncher } from './components/SettingsLauncher';
import { useComputedTheme } from './hooks/useComputedTheme';
import { useSketchyChat } from './hooks/useSketchyChat';
import { useOffscreenMessageCleanup } from './hooks/useOffscreenMessageCleanup';
import { useSettingsStore } from './stores/settingsStore';
import { useShallow } from 'zustand/react/shallow';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useSyncRef } from './hooks/useSyncRef';
import { SettingsPanel } from './components/SettingsPanel';
import { AlertDisplay } from './components/AlertDisplay';
import { ConnectionStatus } from './components/ConnectionStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { setupGSAPPerformanceMonitoring } from './utils/animations';
import { initVtracer } from './utils/rasterToSVG';
import { exportChatHistory } from './utils/exportChat';
import { logUrlParameters, UrlParameters } from './utils/urlParameters';
import { initUrlParams } from './stores/settingsStore';
import { PerformanceStats } from './components/PerformanceStats';
import { useSettingsPersistence } from './hooks/useSettingsPersistence';
import { observeServiceWorkerUpdates } from './utils/serviceWorkerUpdates';
import { initialSettingsOpen } from './utils/settingsView';
import { resolveMessageSpacing } from './utils/messageSpacing';
import { resolveChatExitEdgeFade } from './utils/chatExitEdgeFade';

import { PREVIEW_MESSAGE, PREVIEW_BADGES } from './utils/previewArtwork';
import { useStageSimulator } from './hooks/useStageSimulator';
import { StageControls } from './components/StageControls';
import { SettingsThemeProvider } from './components/SettingsPanel/SettingsThemeContext';

const App: React.FC = () => {
  // The store and app share the same one-shot URL parse.
  const [urlParams] = useState<UrlParameters>(() => initUrlParams);
  useEffect(() => { logUrlParameters(urlParams); }, [urlParams]);
  const urlParamsRef = useRef(urlParams);
  const settings = useSettingsStore(s => s.settings);
  const [settingsOpen, setSettingsOpen] = useState(() => initialSettingsOpen(urlParams, settings.platform === 'youtube' ? settings.youtubeVideoId : settings.channel));
  const [previewSettings, setPreviewSettings] = useState<AppSettings | null>(null);
  const setSettings = useSettingsStore(s => s.actions.setSettings);
  const renderFields = useSettingsStore(useShallow(s => ({
    dimensionPreset: s.settings.dimensionPreset,
    customMessageWidth: s.settings.customMessageWidth,
    emoteSizeMultiplier: s.settings.emoteSizeMultiplier,
    badgeSizeMultiplier: s.settings.badgeSizeMultiplier,
    messageSpacing: s.settings.messageSpacing,
    textSizeMultiplier: s.settings.textSizeMultiplier,
    enableTextWrapping: s.settings.enableTextWrapping,
    maxMessageLines: s.settings.maxMessageLines,
    messageFont: s.settings.messageFont,
    roughness: s.settings.roughness,
    bowing: s.settings.bowing,
    messageSeedOffset: s.settings.messageSeedOffset,
    fillStyle: s.settings.fillStyle,
    hachureAngle: s.settings.hachureAngle,
    hachureGap: s.settings.hachureGap,
    strokeWidth: s.settings.strokeWidth,
    disableMultiStroke: s.settings.disableMultiStroke,
    disableMultiStrokeFill: s.settings.disableMultiStrokeFill,
    preserveVertices: s.settings.preserveVertices,
    fillWeight: s.settings.fillWeight,
    fillShapeRoughnessGain: s.settings.fillShapeRoughnessGain,
    emoteStrokeWidth: s.settings.emoteStrokeWidth,
    badgeStrokeWidth: s.settings.badgeStrokeWidth,
    strokeLineDashOffset: s.settings.strokeLineDashOffset,
    strokeDashPreset: s.settings.strokeDashPreset,
    customStrokeDash: s.settings.customStrokeDash,
    curveStepCount: s.settings.curveStepCount,
    curveFitting: s.settings.curveFitting,
    fillLineDash: s.settings.fillLineDash,
    fillLineDashOffset: s.settings.fillLineDashOffset,
    simplification: s.settings.simplification,
    dashOffset: s.settings.dashOffset,
    dashGap: s.settings.dashGap,
    zigzagOffset: s.settings.zigzagOffset,
    entryAnimation: s.settings.entryAnimation,
    exitAnimation: s.settings.exitAnimation,
    animationSpeed: s.settings.animationSpeed,
    boilIntensity: s.settings.boilIntensity,
    variationIntensity: s.settings.variationIntensity,
    animateScribble: s.settings.animateScribble,
    themeColor: s.settings.themeColor,
    doodleEnabled: s.settings.doodleEnabled,
    doodleDensity: s.settings.doodleDensity,
    alertDoodle: s.settings.alertDoodle,
    messageTailEnabled: s.settings.messageTailEnabled,
    shadowEnabled: s.settings.shadowEnabled,
    shadowIntensity: s.settings.shadowIntensity,
    messageShape: s.settings.messageShape,
    printMaterial: s.settings.printMaterial,
    printMaterialPalette: s.settings.printMaterialPalette,
    userColorMessageBoxes: s.settings.userColorMessageBoxes,
    sevenTVPaintsEnabled: s.settings.sevenTVPaintsEnabled,
    sketchyEmotes: s.settings.sketchyEmotes,
    linkImageRoughSettings: s.settings.linkImageRoughSettings,
    optimizeLongEmotes: s.settings.optimizeLongEmotes,
    emoteFrameThreshold: s.settings.emoteFrameThreshold,
    emoteRoughness: s.settings.emoteRoughness,
    emoteFillWeight: s.settings.emoteFillWeight,
    badgeFillWeight: s.settings.badgeFillWeight,
    imageVectorStyle: s.settings.imageVectorStyle,
    imageRoughOptions: s.settings.imageRoughOptions,
    badgeRoughness: s.settings.badgeRoughness,
    badgeRoughOptions: s.settings.badgeRoughOptions,
    sketchyBadges: s.settings.sketchyBadges,
    autoHighlightKeywords: s.settings.autoHighlightKeywords,
    autoHighlightUsers: s.settings.autoHighlightUsers,
    autoHighlightNumbers: s.settings.autoHighlightNumbers,
    autoHighlightEmotes: s.settings.autoHighlightEmotes,
    annotationStyle: s.settings.annotationStyle,
    boilFrequency: s.settings.boilFrequency,
    annotationStagger: s.settings.annotationStagger,
    forceHighDensity: s.settings.forceHighDensity ?? false,
    premiumStyle: s.settings.premiumStyle,
  })));

  // Draft changes render only in the chat preview until Apply. OBS transport
  // and persisted user settings never receive uncommitted draft values.
  const visualSettings = settingsOpen && previewSettings ? previewSettings : settings;
  const visualFields = useMemo(
    () => settingsOpen && previewSettings ? { ...renderFields, ...previewSettings } : renderFields,
    [renderFields, settingsOpen, previewSettings],
  );
  const resolvedMaxWidth = useMemo(() => {
    if (visualFields.dimensionPreset === 'custom') {
      return visualFields.customMessageWidth;
    }
    if (visualFields.dimensionPreset === 'auto') {
      return undefined;
    }
    return DIMENSION_PRESETS[visualFields.dimensionPreset]?.maxWidth;
  }, [visualFields.dimensionPreset, visualFields.customMessageWidth]);

  // Memoized render config to avoid prop drilling
  const [siteUpdateAvailable, setSiteUpdateAvailable] = useState(false);

  useEffect(() => observeServiceWorkerUpdates(() => { setSiteUpdateAvailable(true); }), []);

  const handleOpenSettings = useCallback(() => {
    setPreviewSettings(null);
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    setPreviewSettings(null);
  }, []);

  const renderConfig = useMemo<MessageRenderConfig>(() => {
    return {
      maxWidth: resolvedMaxWidth,
      messageSpacing: visualFields.messageSpacing,
      emoteSizeMultiplier: visualFields.emoteSizeMultiplier,
      badgeSizeMultiplier: visualFields.badgeSizeMultiplier,
      textSizeMultiplier: visualFields.textSizeMultiplier,
      enableTextWrapping: visualFields.enableTextWrapping,
      maxMessageLines: visualFields.maxMessageLines,
      messageFont: visualFields.messageFont,

      roughness: visualFields.roughness,
      bowing: visualFields.bowing,
      messageSeedOffset: visualFields.messageSeedOffset,
      fillStyle: visualFields.fillStyle,
      hachureAngle: visualFields.hachureAngle,
      hachureGap: visualFields.hachureGap,
      strokeWidth: visualFields.strokeWidth,
      disableMultiStroke: visualFields.disableMultiStroke,
      disableMultiStrokeFill: visualFields.disableMultiStrokeFill,
      preserveVertices: visualFields.preserveVertices,
      fillWeight: visualFields.fillWeight,
      fillShapeRoughnessGain: visualFields.fillShapeRoughnessGain,
      emoteStrokeWidth: visualFields.emoteStrokeWidth,
      badgeStrokeWidth: visualFields.badgeStrokeWidth,
      strokeLineDashOffset: visualFields.strokeLineDashOffset,
      strokeLineDash: visualFields.strokeDashPreset === 'custom' ? visualFields.customStrokeDash : STROKE_DASH_PATTERNS[visualFields.strokeDashPreset],

      curveStepCount: visualFields.curveStepCount,
      curveFitting: visualFields.curveFitting,

      fillLineDash: visualFields.fillLineDash,
      fillLineDashOffset: visualFields.fillLineDashOffset,
      simplification: visualFields.simplification,

      dashOffset: visualFields.dashOffset,
      dashGap: visualFields.dashGap,
      zigzagOffset: visualFields.zigzagOffset,

      entryAnimation: visualFields.entryAnimation,
      exitAnimation: visualFields.exitAnimation,
      animationSpeed: visualFields.animationSpeed,
      boilIntensity: visualFields.boilIntensity,
      variationIntensity: visualFields.variationIntensity,
      animateScribble: visualFields.animateScribble,

      themeColor: visualFields.themeColor,

      doodleEnabled: visualFields.doodleEnabled,
      doodleDensity: visualFields.doodleDensity,
      alertDoodle: visualFields.alertDoodle,

      messageTailEnabled: visualFields.messageTailEnabled,
      shadowEnabled: visualFields.shadowEnabled,
      shadowIntensity: visualFields.shadowIntensity,
      messageShape: visualFields.messageShape,
      printMaterial: visualFields.printMaterial,
      printMaterialPalette: visualFields.printMaterialPalette,
      userColorMessageBoxes: visualFields.userColorMessageBoxes,
      sevenTVPaintsEnabled: visualFields.sevenTVPaintsEnabled,
      sketchyEmotes: visualFields.sketchyEmotes,
      linkImageRoughSettings: visualFields.linkImageRoughSettings,
      optimizeLongEmotes: visualFields.optimizeLongEmotes,
      emoteFrameThreshold: visualFields.emoteFrameThreshold,
      emoteRoughness: visualFields.emoteRoughness,
      emoteFillWeight: visualFields.emoteFillWeight,
      badgeFillWeight: visualFields.badgeFillWeight,
      imageVectorStyle: visualFields.imageVectorStyle,
      imageRoughOptions: visualFields.imageRoughOptions,
      badgeRoughness: visualFields.badgeRoughness,
      badgeRoughOptions: visualFields.badgeRoughOptions,
      sketchyBadges: visualFields.sketchyBadges,

      autoHighlightKeywords: visualFields.autoHighlightKeywords,
      autoHighlightUsers: visualFields.autoHighlightUsers,
      autoHighlightNumbers: visualFields.autoHighlightNumbers,
      autoHighlightEmotes: visualFields.autoHighlightEmotes,
      annotationStyle: visualFields.annotationStyle,

      boilFrequency: visualFields.boilFrequency,
      annotationStagger: visualFields.annotationStagger,
      forceHighDensity: visualFields.forceHighDensity ?? false,

      premiumStyle: visualFields.premiumStyle,
    };
  }, [visualFields, resolvedMaxWidth]);

  // Use hooks
  useEffect(() => {
    const cleanupMonitoring = setupGSAPPerformanceMonitoring();
    initVtracer().catch(() => {});
    return cleanupMonitoring;
  }, []);

  useSettingsPersistence(settings, urlParams.style === undefined && urlParams.styleInvalid !== true);

  const {
    connected,
    largeEmote,
    markLargeEmoteReady,
    messages,
    retiringMessages,
    clearMessages,
    cullOffscreenMessages,
    alert,
    setAlert,
    badges,
    connectionState,
    connectionError,
    latency,
    activeChannel,
    handleConnect,
    handleDisconnect: disconnectChat,
    handleExpire
  } = useSketchyChat(settings);

  const stageAllowed = settingsOpen && !connected && connectionState !== 'connecting';
  const stage = useStageSimulator(stageAllowed, visualSettings);
  const stageMessages = useMemo(() => [...stage.retiring, ...stage.messages], [stage.retiring, stage.messages]);
  const stageRetiringIds = useMemo(() => new Set(stage.retiring.map(message => message.id)), [stage.retiring]);

  // Keep expiring entries mounted so their existing GSAP exit can finish.
  // Retirement is bounded by maxMessages and does not affect active chat stats.
  const renderedMessages = useMemo(() => [...retiringMessages, ...messages], [retiringMessages, messages]);
  const retiringIds = useMemo(() => new Set(retiringMessages.map(message => message.id)), [retiringMessages]);

  // Sync refs for use in callbacks without stale closures
  const settingsRef = useSyncRef(settings);
  const settingsOpenRef = useSyncRef(settingsOpen);
  const connectedRef = useSyncRef(connected);
  const alertRef = useSyncRef(alert);
  const connectionStateRef = useSyncRef(connectionState);
  const handleConnectRef = useSyncRef(handleConnect);

  // Auto connect on load if channel is specified in URL or saved in settings
  // Read-only effect — all values accessed via refs to avoid stale closure issues
  const hasAutoConnectedRef = useRef(false);
  useEffect(() => {
    const sourcePlatform = urlParamsRef.current.platform ?? settingsRef.current.platform;
    const channelToAutoConnect = sourcePlatform === 'youtube'
      ? (urlParamsRef.current.video || settingsRef.current.youtubeVideoId)
      : (urlParamsRef.current.channel || settingsRef.current.channel);
    if (!channelToAutoConnect) return;
    if (hasAutoConnectedRef.current) return;
    if (connectedRef.current || connectionStateRef.current !== 'idle') return;

    const timer = setTimeout(() => {
      hasAutoConnectedRef.current = true;
      void handleConnectRef.current();
    }, 200);
    return () => {
      clearTimeout(timer);
      hasAutoConnectedRef.current = false;
    };
    // Refs are stable — adding them keeps react-doctor happy without changing behavior
  }, [settingsRef, connectedRef, connectionStateRef, handleConnectRef]);

  const latestMessagesRef = useRef(messages);
  useEffect(() => {
    latestMessagesRef.current = messages;
  }, [messages]);

  const chatBoardRef = useRef<HTMLDivElement>(null);
  const messageViewportRef = useRef<HTMLDivElement>(null);
  const activeMessageIds = useMemo(() => messages.map(message => message.id), [messages]);
  // An OBS overlay is not scrollback. Cull offscreen entries without
  // introducing wheel/touch scrolling or a "jump to latest" affordance.
  const ephemeralOverlay = connected && !settingsOpen && visualSettings.chatMode !== 'danmaku';
  useOffscreenMessageCleanup({
    boardRef: messageViewportRef,
    edge: visualSettings.chatMode === 'horizontal' ? 'left' : 'top',
    activeIds: activeMessageIds,
    enabled: ephemeralOverlay,
    onCull: cullOffscreenMessages,
  });

  const handleExportChat = useCallback(() => {
    exportChatHistory(latestMessagesRef.current, 'txt');
  }, []);

  const handleDisconnect = useCallback(async () => {
    try {
      await disconnectChat();
    } catch (err) {
      console.warn('Disconnect error:', err);
    } finally {
      handleOpenSettings();
    }
  }, [disconnectChat, handleOpenSettings]);

  const globalShortcuts = useMemo(() => ({
    'ctrl+shift+s': handleDisconnect,
    'escape': () => {
      if (alertRef.current) {
        setAlert(null);
      } else if (settingsOpenRef.current && connectedRef.current) {
        handleCloseSettings();
      }
    },
    // Refs are stable — adding them keeps react-doctor happy without changing behavior
  }), [handleDisconnect, setAlert, handleCloseSettings, alertRef, settingsOpenRef, connectedRef]);

  const connectedShortcuts = useMemo(() => ({
    'ctrl+k': () => { clearMessages(); },
    'ctrl+r': () => handleConnect(),
  }), [handleConnect, clearMessages]);

  const allShortcuts = useMemo(() => ({
    ...globalShortcuts,
    ...(connected ? connectedShortcuts : {}),
  }), [globalShortcuts, connectedShortcuts, connected]);

  useKeyboardShortcuts(allShortcuts, true);

  // Theme colors via CSS variables from myrqyry-theme-kit
  const themeColors = useComputedTheme();

  const exitEdgeFade = useMemo(
    () => resolveChatExitEdgeFade(visualSettings.chatMode, visualSettings.exitEdgeFade),
    [visualSettings.chatMode, visualSettings.exitEdgeFade],
  );

  const messageStackMaxWidth = useMemo(() => {
    if (
      visualSettings.chatMode === 'horizontal' ||
      visualSettings.chatMode === 'flow' ||
      visualSettings.chatMode === 'danmaku'
    ) {
      return '100%';
    }

    if (visualSettings.dimensionPreset === 'auto') {
      return 'none';
    }

    if (resolvedMaxWidth && Number.isFinite(resolvedMaxWidth)) {
      return `${String(resolvedMaxWidth)}px`;
    }

    return '680px';
  }, [visualSettings.chatMode, visualSettings.dimensionPreset, resolvedMaxWidth]);

  return (
    <ErrorBoundary>
      {/* Performance Stats Overlay */}
      <PerformanceStats enabled={urlParams.stats === true} />

      <div
        className={`chat-screen ${connected ? 'chat-screen-live' : ''} ${settingsOpen ? 'chat-screen-editing' : ''}`}
        style={{
          backgroundColor: settingsOpen || !connected || urlParams.debug
            ? themeColors.backgroundColor
            : 'transparent',
        }}
      >
        <div className={`chat-board ${connected || settingsOpen ? 'chat-board-live' : ''} ${settingsOpen ? 'chat-preview' : ''} ${visualSettings.chatMode === 'horizontal' ? 'chat-board-horizontal' : ''}`} ref={chatBoardRef} data-stage-background={stage.active ? stage.background : undefined} >
          {/* === ALERT COMPONENT === */}
          {!stage.active && <AlertDisplay alert={alert} settings={settings} />}
          {settingsOpen && <SettingsThemeProvider value={themeColors}><StageControls stage={stage} allowed={stageAllowed} /></SettingsThemeProvider>}
          {stage.active && stage.alert && <div className="stage-alert"><AlertDisplay alert={stage.alert} settings={visualSettings} /></div>}

          {/* === CONNECTION STATUS === */}
          {connected && (
            <ConnectionStatus
              connected={connected}
              channel={activeChannel || (settings.platform === 'youtube' ? settings.youtubeVideoId : settings.channel)}
              platform={settings.platform}
              messageCount={messages.length}
              connectionState={connectionState}
              latency={latency}
            />
          )}

          {/* On compact screens, tapping the settings launcher again closes it. */}
          <SettingsLauncher
            open={settingsOpen}
            enabled={urlParams.settings !== false}
            onOpen={handleOpenSettings}
            onClose={handleCloseSettings}
          />

          {stage.active && stage.largeEmote && <LargeEmoteDisplay key={stage.largeEmote.message.id} request={stage.largeEmote} config={renderConfig} onReady={stage.markLargeEmoteReady}/>}
          {!stage.active&&largeEmote&&<LargeEmoteDisplay key={largeEmote.message.id} request={largeEmote} config={renderConfig} onReady={markLargeEmoteReady}/>}
          {/* === MESSAGE LIST === */}
          <div
            ref={messageViewportRef}
            className="chat-message-viewport"
            data-chat-mode={visualSettings.chatMode}
            data-exit-edge={exitEdgeFade.edge}
            style={{
              maskImage: exitEdgeFade.maskImage || undefined,
              WebkitMaskImage: exitEdgeFade.maskImage || undefined,
            }}
          >
            <div
              aria-live="polite"
              aria-label={stage.active ? "Simulated chat messages" : "Chat messages"}
              className={`message-stack ${
                visualSettings.chatMode === 'horizontal'
                  ? 'horizontal-gap'
                  : visualSettings.chatMode === 'flow'
                    ? 'flow-mode'
                    : ''
              }`}
              style={{
                opacity: visualSettings.opacity,
                maxWidth: messageStackMaxWidth,
                gap: resolveMessageSpacing(visualSettings.chatMode, visualSettings.messageSpacing) + 'px',
              }}
            >
              {settingsOpen && !stage.active && renderedMessages.length === 0 && (
                <div className="chat-preview-sample" data-chat-preview-sample aria-hidden="true">
                  <div className="chat-preview-sample-label">Sample · not live</div>
                  <ChatMessageItem
                    message={PREVIEW_MESSAGE}
                    badgesMap={PREVIEW_BADGES}
                    renderConfig={renderConfig}
                    hideAfter={0}
                    chatMode={visualSettings.chatMode}
                    preview
                  />
                </div>
              )}
              {(stage.active ? stageMessages : renderedMessages).map(msg => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  retiring={(stage.active ? stageRetiringIds : retiringIds).has(msg.id)}
                  badgesMap={stage.active ? PREVIEW_BADGES : badges}
                  renderConfig={renderConfig}
                  onExpire={stage.active ? stage.expire : handleExpire}
                  hideAfter={visualSettings.hideAfter}
                  triggerRules={visualSettings.triggerRules}
                  chatMode={visualSettings.chatMode}
                />
              ))}
            </div>
          </div>
        </div>

        {/* A sibling, not a fixed overlay: resizing chat leaves the preview
            visible while connected and during first-time setup. */}
        {settingsOpen && (
          <aside id="sketchy-settings-sidebar" aria-label="Chat settings" className="settings-sidebar">
            <SettingsPanel
              sidebar
              onDraftPreview={setPreviewSettings}
              settings={settings}
              setSettings={setSettings}
              connected={connected}
              activeChannel={activeChannel ?? undefined}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              onClose={handleCloseSettings}
              updateAvailable={siteUpdateAvailable}
              onUpdateReload={() => { window.location.reload(); }}
              connectionState={connectionState}
              connectionError={connectionError}
              messageCount={messages.length}
              onExportChat={handleExportChat}
            />
          </aside>
        )}
      </div>
    </ErrorBoundary>
  );
};

export default App;
