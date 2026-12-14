import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import {
  AppSettings,
  STROKE_DASH_PATTERNS,
  ChatMessage,
} from '../../types';
import ScribbleBox from '../ScribbleBox';
import { SketchyButton } from '../SketchyUI';
import { getControlPalette } from '../../utils/controlColors';
import { useComputedTheme } from '../../hooks/useComputedTheme';
import { ThemeSwitcher } from '../../src/theme/ThemeSwitcher';
import { exportChatHistory } from '../../utils/exportChat';
import { DEFAULT_SETTINGS } from './constants';
import { BasicTab } from './BasicTab';
import { SketchTab } from './SketchTab';
import { AnimationTab } from './AnimationTab';
import { TriggersTab } from './TriggersTab';
import { PremiumTab } from './PremiumTab';
import { RoughSvgWorkbench } from '../RoughSvgWorkbench';
import { PanelCard } from './PanelPrimitives';
import { SettingsThemeProvider } from './SettingsThemeContext';
import { useDashPattern } from './hooks/useDashPattern';
import { useTriggerRules } from './hooks/useTriggerRules';
import { useSketchPreset } from './hooks/useSketchPreset';

type SettingsTab = 'basic' | 'sketch' | 'svg-lab' | 'animation' | 'triggers' | 'premium';

const TAB_ICONS: Record<SettingsTab, React.ReactNode> = {
  basic: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6" />
      <path d="M5 8h6M8 5v6" />
    </svg>
  ),
  sketch: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13l9-9 3 3-9 9H3z" />
      <path d="M10 4l2 2" />
    </svg>
  ),
  'svg-lab': (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3h10v10H3zM5 11l2-4 2 2 2-3" />
    </svg>
  ),
  animation: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v4l2 2-2 2v4" />
      <circle cx="8" cy="8" r="6" fill="none" />
    </svg>
  ),
  triggers: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 14l2-2 2 2-2 2zM4 14l2-2 2 2-2 2zM7 7l2-2 2 2-2 2z" />
    </svg>
  ),
  premium: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1l2 5h5l-4 3 1.5 5L8 11l-4.5 3L5 9 1 6h5z" />
    </svg>
  ),
};

interface TabButtonProps {
  tab: SettingsTab;
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
  compact?: boolean;
}

const TabButton: React.FC<TabButtonProps> = memo(({ tab, label, icon, isActive, onClick, compact = false }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={isActive ? 'page' : undefined}
    className={`sketch-panel-tab font-bold relative transition-opacity duration-200 flex items-center ${compact ? 'min-w-0 px-1 py-1 text-base gap-1' : 'px-2 py-1.5 text-lg gap-2'} ${
      isActive ? 'opacity-100' : 'opacity-60 hover:opacity-100'
    }`}
  >
    <span className="w-4 h-4">{icon}</span>
    {label}
  </button>
));

interface SettingsPanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  connected: boolean;
  sidebar?: boolean;
  onDraftPreview?: (settings: AppSettings) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onClose: () => void;
  updateAvailable?: boolean;
  onUpdateReload?: () => void;
  connectionState?: 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
  connectionError?: string | null;
  messageCount: number;
  messages?: ChatMessage[];
  activeChannel?: string;
  onExportChat?: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = memo(({
  settings,
  setSettings,
  connected,
  sidebar = false,
  onDraftPreview,
  onConnect,
  onDisconnect,
  onClose,
  updateAvailable = false,
  onUpdateReload,
  connectionState = 'idle',
  connectionError,
  messageCount,
  messages,
  activeChannel,
  onExportChat,
}) => {
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('basic');
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);
  const [pendingReset, setPendingReset] = useState(false);

  // Preview draft visual changes without committing them to connection state
  // or localStorage; Apply and Cancel retain their existing semantics.
  useEffect(() => { onDraftPreview?.(draftSettings); }, [draftSettings, onDraftPreview]);

  const handleTabBasic = useCallback(() => { setSettingsTab('basic'); }, []);
  const handleTabSketch = useCallback(() => { setSettingsTab('sketch'); }, []);
  const handleTabSvgLab = useCallback(() => { setSettingsTab('svg-lab'); }, []);
  const handleTabAnimation = useCallback(() => { setSettingsTab('animation'); }, []);
  const handleTabTriggers = useCallback(() => { setSettingsTab('triggers'); }, []);
  const handleTabPremium = useCallback(() => { setSettingsTab('premium'); }, []);

  // Only sync draft from settings on mount (panel open), not on every prop change
  const initialSettingsRef = useRef(settings);
  useEffect(() => {
    initialSettingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    setDraftSettings(initialSettingsRef.current);
  }, []);

  const themeColors = useComputedTheme();
  const surfaceFill = themeColors.surfaceColor || themeColors.backgroundColor;
  const editorControls = getControlPalette(surfaceFill, themeColors.accentColor, themeColors.textColor, themeColors.strokeColor);

  const dashPattern = useDashPattern(draftSettings, setDraftSettings);
  const triggerRules = useTriggerRules(setDraftSettings);
  const sketchPreset = useSketchPreset(draftSettings, setDraftSettings);

  return (
    <div className="flex items-start justify-center p-3">
      <ScribbleBox
        className="max-w-5xl w-full shadow-2xl"
        backgroundColor={themeColors.backgroundColor}
        strokeColor={themeColors.strokeColor}
        animated={draftSettings.animateScribble}
        roughness={draftSettings.roughness}
        bowing={draftSettings.bowing}
        fillStyle={draftSettings.fillStyle}
        fillWeight={draftSettings.fillWeight}
        fillShapeRoughnessGain={draftSettings.fillShapeRoughnessGain}
        boilIntensity={draftSettings.boilIntensity}
        hachureGap={10}
        strokeWidth={1.5}
        strokeLineDash={draftSettings.strokeDashPreset === 'custom' ? draftSettings.customStrokeDash : STROKE_DASH_PATTERNS[draftSettings.strokeDashPreset]}
        strokeLineDashOffset={draftSettings.strokeLineDashOffset}
        disableMultiStrokeFill={draftSettings.disableMultiStrokeFill}
        preserveVertices={draftSettings.preserveVertices}
        curveStepCount={draftSettings.curveStepCount}
        curveFitting={draftSettings.curveFitting}
        fillLineDash={draftSettings.fillLineDash}
        fillLineDashOffset={draftSettings.fillLineDashOffset}
        simplification={draftSettings.simplification}
        dashOffset={draftSettings.dashOffset}
        dashGap={draftSettings.dashGap}
        zigzagOffset={draftSettings.zigzagOffset}
      >
          <div className={`handwritten-menu sketch-settings-panel flex flex-col gap-2 max-h-[calc(100dvh-1.5rem)] ${sidebar ? '' : 'md:max-h-none'}`} style={{ color: themeColors.textColor }}>
            <header className={`sketch-panel-header handwritten-menu shrink-0 pb-3 pt-1 flex flex-col justify-between items-center gap-2 ${sidebar ? '' : 'sm:flex-row'}`}>
              <div className="flex items-center gap-3">
                <h1 className="sketch-panel-title text-3xl md:text-4xl font-bold">Sketchy Chat</h1>
                <ThemeSwitcher showLabel={false} sketchy />
              </div>
                <div className="flex flex-wrap justify-center sm:justify-end gap-2">
                  {updateAvailable && onUpdateReload && (
                    <SketchyButton
                      onClick={onUpdateReload}
                      size="sm"
                      variant="primary"
                      strokeColor={themeColors.strokeColor}
                      textColor={themeColors.textColor}
                      fillColor={themeColors.accentColor || themeColors.strokeColor}
                      ariaLabel="A new Sketchy Chat version is ready. Reload to update; unapplied settings will be lost."
                    >
                      ↻ New version · Reload
                    </SketchyButton>
                  )}
                  {pendingReset ? (
                    <div className="flex gap-2">
                      <SketchyButton onClick={() => { setDraftSettings({ ...DEFAULT_SETTINGS, platform: draftSettings.platform, channel: draftSettings.channel, youtubeVideoId: draftSettings.youtubeVideoId }); setPendingReset(false); }} size="sm" variant="default" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} fillColor={themeColors.surfaceColor || themeColors.backgroundColor}>
                        ✓ Confirm
                      </SketchyButton>
                      <SketchyButton onClick={() => { setPendingReset(false); }} size="sm" variant="default" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} fillColor={themeColors.surfaceColor || themeColors.backgroundColor}>
                        ✕
                      </SketchyButton>
                    </div>
                  ) : (
                    <SketchyButton onClick={() => { setPendingReset(true); }} size="sm" variant="default" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} fillColor={themeColors.surfaceColor || themeColors.backgroundColor}>
                      ↺ Reset Style
                    </SketchyButton>
                  )}
                  {messageCount > 0 && onExportChat && (
                    <SketchyButton onClick={onExportChat} size="sm" variant="default" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} fillColor={themeColors.surfaceColor || themeColors.backgroundColor}>
                      📥 Export
                    </SketchyButton>
                  )}
                  <SketchyButton 
                    onClick={onClose} 
                    size="sm" 
                    variant="default" 
                    strokeColor={themeColors.strokeColor} 
                    textColor={themeColors.textColor} 
                    fillColor={themeColors.surfaceColor || themeColors.backgroundColor}
                  >
                    ✕ Close
                  </SketchyButton>
                </div>
             </header>

            <nav className={`sketch-tab-nav shrink-0 gap-1 border-b-2 border-current/20 mb-1 ${sidebar ? 'grid sketch-tab-nav-compact' : 'flex flex-wrap'}`}>
              <TabButton
                compact={sidebar}
                tab="basic"
                label="Basic"
                isActive={settingsTab === 'basic'}
                onClick={handleTabBasic}
                icon={TAB_ICONS.basic}
              />
              <TabButton
                compact={sidebar}
                tab="sketch"
                label="Sketch Style"
                isActive={settingsTab === 'sketch'}
                onClick={handleTabSketch}
                icon={TAB_ICONS.sketch}
              />
              <TabButton
                compact={sidebar}
                tab="svg-lab"
                label="SVG Lab"
                isActive={settingsTab === 'svg-lab'}
                onClick={handleTabSvgLab}
                icon={TAB_ICONS['svg-lab']}
              />
              <TabButton
                compact={sidebar}
                tab="animation"
                label="Animations"
                isActive={settingsTab === 'animation'}
                onClick={handleTabAnimation}
                icon={TAB_ICONS.animation}
              />
              <TabButton
                compact={sidebar}
                tab="triggers"
                label="Triggers"
                isActive={settingsTab === 'triggers'}
                onClick={handleTabTriggers}
                icon={TAB_ICONS.triggers}
              />
              <TabButton
                compact={sidebar}
                tab="premium"
                label="Premium"
                isActive={settingsTab === 'premium'}
                onClick={handleTabPremium}
                icon={TAB_ICONS.premium}
              />
            </nav>

          <div className={`sketch-settings-scroll @container min-w-0 min-h-0 flex-1 overflow-y-auto px-1 ${sidebar ? '' : 'md:min-h-[400px]'}`}>
            <SettingsThemeProvider value={themeColors}>
            {settingsTab === 'basic' && <BasicTab settings={draftSettings} setSettings={setDraftSettings} connected={connected} onConnect={() => { setSettings(draftSettings); onConnect(); }} onDisconnect={onDisconnect} />}

            {settingsTab === 'sketch' && (
              <SketchTab
                settings={draftSettings}
                setSettings={setDraftSettings}
                customDashInput={dashPattern.customDashInput}
                ensureCustomStrokeDash={dashPattern.ensureCustomStrokeDash}
                parseDashPattern={dashPattern.parseDashPattern}
                updateCustomStrokeDashValue={dashPattern.updateCustomStrokeDashValue}
                addCustomStrokeDashValue={dashPattern.addCustomStrokeDashValue}
                removeCustomStrokeDashValue={dashPattern.removeCustomStrokeDashValue}
                handlePresetChange={sketchPreset.handlePresetChange}
              />
            )}

            {settingsTab === 'svg-lab' && <RoughSvgWorkbench />}

            {settingsTab === 'animation' && (
              <AnimationTab settings={draftSettings} setSettings={setDraftSettings} />
            )}

            {settingsTab === 'triggers' && (
              <TriggersTab
                settings={draftSettings}
                setSettings={setDraftSettings}
                newRule={triggerRules.newRule}
                setNewRule={triggerRules.setNewRule}
                addTriggerRule={triggerRules.addTriggerRule}
                removeRule={triggerRules.removeRule}
                getBracketLayoutValue={triggerRules.getBracketLayoutValue}
                bracketLayouts={triggerRules.bracketLayouts}
              />
            )}

            {settingsTab === 'premium' && (
              <PremiumTab settings={draftSettings} setSettings={setDraftSettings} />
            )}
            </SettingsThemeProvider>
          </div>

            <SettingsThemeProvider value={themeColors}>
            <PanelCard className={`shrink-0 mt-3 p-2! flex gap-2 border-current/20 ${sidebar ? 'flex-row' : 'flex-col sm:flex-row'}`} >
              <SketchyButton
                onClick={() => {
                  setDraftSettings(settings);
                  onClose();
                }}
                variant="default"
                size="md"
                className="flex-1 min-w-0"
                strokeColor={editorControls.outline}
                textColor={editorControls.text}
                fillColor={surfaceFill}
              >
                Cancel
              </SketchyButton>
             <SketchyButton
               onClick={() => {
                 setSettings(draftSettings);
               }}
                variant="default"
                size="md"
                className="flex-1 min-w-0"
                strokeColor={editorControls.outline}
                textColor={editorControls.text}
                fillColor={themeColors.backgroundColor}
              >
                Apply
              </SketchyButton>
             <SketchyButton
               onClick={() => {
                 setSettings(draftSettings);
                 onClose();
               }}
                variant="primary"
                size="md"
                className="flex-1 min-w-0"
                strokeColor={editorControls.outline}
                textColor={editorControls.checkInk}
                fillColor={editorControls.checkedFill}
              >
                Ok
              </SketchyButton>
            </PanelCard>
            </SettingsThemeProvider>
             {connectionError && <div className="font-handwritten mt-3 text-2xl font-black text-red-500 text-center animate-pulse">Error: {connectionError}</div>}
        </div>
      </ScribbleBox>
    </div>
  );
});
