import React, { useMemo, useRef, useState } from 'react';
import { SketchyButton, SketchyInput, SketchySelect } from './SketchyUI';
import { SketchyCard } from './SketchyCard';
import { RoughSettingsFields } from './RoughSettingsFields';
import { getPresetRoughSettings, type RoughSettings } from '../vendor/svg-roughifier/src/roughSettings';
import { applyArtworkStyle, normalizeArtworkStyle, DEFAULT_ARTWORK_STYLE, type ArtworkStyle } from '../vendor/svg-roughifier/src/artworkStyle';
import { RoughSvgSurface } from './RoughSvgSurface';
import { PanelCard, PanelSection, PanelText } from './SettingsPanel/PanelPrimitives';
import { useThemeColors } from './SettingsPanel/SettingsThemeContext';
import {
  convertSvgToRoughMarkup,
  sanitizeSvgMarkup,
  type SvgRoughPreset,
} from '../utils/roughSvg';

// A local example that works without any network, clipboard access or provider login.
const SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><circle cx="64" cy="64" r="55" fill="#efb64f"/><ellipse cx="44" cy="54" rx="6" ry="9" fill="#372a23"/><ellipse cx="84" cy="54" rx="6" ry="9" fill="#372a23"/><path d="M32 78 Q64 112 96 78 Q64 91 32 78Z" fill="#963f33"/></svg>';

type PresetChoice = SvgRoughPreset | 'custom';

export const RoughSvgWorkbench: React.FC = () => {
  const themeColors = useThemeColors();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(SAMPLE_SVG);
  const [source, setSource] = useState(SAMPLE_SVG);
  const [fileName, setFileName] = useState('sketched-icon');
  const [preset, setPreset] = useState<PresetChoice>('noto');
  const [options, setOptions] = useState<RoughSettings>(() => getPresetRoughSettings('noto'));
  const [artwork, setArtwork] = useState<ArtworkStyle>(() => ({ ...DEFAULT_ARTWORK_STYLE }));
  const [showRough, setShowRough] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const preview = useMemo(() => {
    try {
      const clean = sanitizeSvgMarkup(source);
      const styled = applyArtworkStyle(clean, artwork);
      return { original: styled, rough: convertSvgToRoughMarkup(styled, options), error: '' };
    } catch (cause) {
      return { original: '', rough: '', error: cause instanceof Error ? cause.message : 'Cannot convert this SVG.' };
    }
  }, [source, options, artwork]);

  const updateOptions = (next: RoughSettings) => {
    setOptions(next);
    setPreset('custom');
    setStatus('');
  };

  const updateArtwork = (change: Partial<ArtworkStyle>) => {
    setArtwork(current => normalizeArtworkStyle({ ...current, ...change }));
    setStatus('');
  };

  const choosePreset = (name: string) => {
    if (name === 'custom') return;
    const selected = name as SvgRoughPreset;
    setOptions(getPresetRoughSettings(selected));
    setPreset(selected);
    setStatus('');
  };

  const applySvg = (markup: string, name = 'sketched-icon') => {
    try {
      const clean = sanitizeSvgMarkup(markup);
      convertSvgToRoughMarkup(applyArtworkStyle(clean, artwork), options); // Validate before replacing the good preview.
      setSource(clean);
      setDraft(markup);
      setFileName(name.replace(/[^a-z0-9_.-]/gi, '-').replace(/\.svg$/i, '') || 'sketched-icon');
      setError('');
      setStatus('SVG loaded. Rough preview is ready.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load this SVG.');
    }
  };

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 512_000) throw new Error('SVG is too large (512 KB limit).');
      applySvg(await file.text(), file.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to read the SVG file.');
    } finally {
      event.target.value = ''; // Allow loading the same file again.
    }
  };

  const getExport = () => {
    if (preview.error || !preview.original) throw new Error(preview.error || 'No SVG preview is ready.');
    return showRough ? preview.rough : preview.original;
  };

  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(getExport());
      setError('');
      setStatus(`Copied ${showRough ? 'rough' : 'original'} SVG.`);
    } catch {
      setError('Clipboard unavailable. Use Download SVG instead.');
    }
  };

  const downloadSvg = () => {
    try {
      const blob = new Blob([getExport()], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `${fileName}${showRough ? '-rough' : ''}.svg`;
      link.href = url;
      link.click();
      setTimeout(() => { URL.revokeObjectURL(url); }, 1000);
      setError('');
      setStatus('SVG downloaded.');
    } catch {
      setError('Download unavailable in this browser.');
    }
  };

  return (
    <section data-testid="svg-rough-workbench" className="space-y-4" aria-label="SVG Lab">
      <PanelSection title="SVG Roughifier" description="Paste or load an SVG. Roughen its real vector shapes, then export an SVG—not a raster screenshot." />
      <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 gap-4">
        <div className="min-w-0 space-y-3">
          <label htmlFor="svg-lab-markup" className="block text-base font-bold">SVG markup</label>
          <SketchyCard className="p-0">
            <textarea
              id="svg-lab-markup"
              aria-label="SVG markup"
              value={draft}
              onChange={event => { setDraft(event.target.value); }}
              spellCheck={false}
              rows={6}
              className="block w-full resize-y bg-transparent px-3 py-2 font-mono text-xs leading-relaxed"
              style={{ color: themeColors.textColor }}
            />
          </SketchyCard>
          <input ref={fileInputRef} type="file" accept=".svg,image/svg+xml" aria-label="Choose SVG file"
            className="sr-only" onChange={event => { void upload(event); }} />
          <div className="flex flex-wrap gap-2">
            <SketchyButton variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>Upload SVG</SketchyButton>
            <SketchyButton variant="primary" size="sm" onClick={() => { applySvg(draft, fileName); }}>Render SVG</SketchyButton>
          </div>
          {showRough && <>
          <label className="block text-base font-bold" htmlFor="svg-lab-preset">Rough preset</label>
          <SketchySelect
            id="svg-lab-preset"
            value={preset}
            onChange={choosePreset}
            options={[
              { value: 'noto', label: 'Noto / Uwarp style' },
              { value: 'soft', label: 'Soft hachure' },
              { value: 'bold', label: 'Bold cross-hatch' },
              ...(preset === 'custom' ? [{ value: 'custom', label: 'Custom' }] : []),
            ]}
            themeColors={themeColors}
          />
          <div className="space-y-2">
            <h3 className="font-semibold">Rough settings</h3>
            <RoughSettingsFields value={options} onChange={updateOptions} />
          </div>
          </>}
          <SketchyCard className="p-3">
            <details open>
              <summary className="cursor-pointer font-semibold text-sm">Icon appearance</summary>
              <div className="grid grid-cols-1 @min-[520px]:grid-cols-2 gap-3 mt-3 text-xs">
                <label className="flex flex-col gap-1">Icon size (px)
                  <SketchyInput compact type="number" hint="Icon size (px)" min={8} max={128} step={4}
                    value={String(artwork.size)} onChange={value => { updateArtwork({ size: Number(value) }); }} />
                </label>
                <label className="flex flex-col gap-1">Icon stroke width
                  <SketchyInput compact type="number" hint="Icon stroke width" min={0.5} max={80} step={0.25}
                    value={String(artwork.strokeWidth)} onChange={value => { updateArtwork({ strokeWidth: Number(value) }); }} />
                </label>
                <label className="flex flex-col gap-1">Icon padding (%)
                  <SketchyInput compact type="number" hint="Icon padding (%)" min={0} max={100} step={1}
                    value={String(artwork.padding)} onChange={value => { updateArtwork({ padding: Number(value) }); }} />
                </label>
                <label className="flex flex-col gap-1">Icon flip
                  <SketchySelect compact ariaLabel="Icon flip"
                    value={artwork.flip} onChange={value => { updateArtwork({ flip: value as ArtworkStyle['flip'] }); }}
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'horizontal', label: 'Horizontal' },
                      { value: 'vertical', label: 'Vertical' },
                      { value: 'both', label: 'Both' },
                    ]} />
                </label>
                <label className="flex flex-col gap-1">Icon rotation
                  <SketchySelect compact ariaLabel="Icon rotation"
                    value={String(artwork.rotation)}
                    onChange={value => { updateArtwork({ rotation: Number(value) as ArtworkStyle['rotation'] }); }}
                    options={[0, 45, 90, 180, 270, 315].map(degrees => ({ value: String(degrees), label: `${String(degrees)}°` }))} />
                </label>
                <label className="flex flex-col gap-1">Diagonal shortcut
                  <SketchySelect compact ariaLabel="Diagonal shortcut"
                    value={String(artwork.rotation === 45 || artwork.rotation === 315 ? artwork.rotation : 0)}
                    onChange={value => { updateArtwork({ rotation: Number(value) as ArtworkStyle['rotation'] }); }}
                    options={[
                      { value: '0', label: 'None' },
                      { value: '45', label: '45°' },
                      { value: '315', label: '315°' },
                    ]} />
                </label>
              </div>
            </details>
          </SketchyCard>
        </div>

        <div className="min-w-0 space-y-3">
          <PanelCard className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <SketchyButton variant={showRough ? 'primary' : 'secondary'} size="sm" onClick={() => { setShowRough(true); }}>Rough</SketchyButton>
              <SketchyButton variant={!showRough ? 'primary' : 'secondary'} size="sm" onClick={() => { setShowRough(false); }}>Original</SketchyButton>
            </div>
            <div data-testid="rough-svg-preview"
              className="min-h-[190px] flex items-center justify-center overflow-hidden rounded-md border border-dashed border-current/20"
              style={{ backgroundColor: 'rgba(255,255,255,0.08)', backgroundImage: 'radial-gradient(currentColor 0.5px, transparent 0.5px)', backgroundSize: '16px 16px' }}>
              {preview.error
                ? <p className="px-2 text-center text-sm opacity-75">Unable to render this SVG.</p>
                : <RoughSvgSurface svg={preview.original} roughSvgMarkup={preview.rough}
                    options={options} showRough={showRough} size={170} />}
            </div>
            <div className="flex flex-wrap gap-2">
              <SketchyButton variant="primary" size="sm" onClick={() => { void copySvg(); }} disabled={!!preview.error}>Copy SVG</SketchyButton>
              <SketchyButton variant="secondary" size="sm" onClick={downloadSvg} disabled={!!preview.error}>Download SVG</SketchyButton>
            </div>
            <PanelText>Runs locally in your browser. Original artwork and rough output stay editable as SVG.</PanelText>
          </PanelCard>
        </div>
      </div>
      {(error || preview.error) && <p role="alert" className="text-sm text-red-500">{error || preview.error}</p>}
      {status && !error && <p role="status" className="text-sm opacity-70">{status}</p>}
    </section>
  );
};
