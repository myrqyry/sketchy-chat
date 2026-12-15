import React, { useRef, useState } from 'react';
import type { AppSettings } from '../../types';
import { importSticker, MAX_STICKERS, normalizeLocalStickers } from '../../utils/localStickers';
import { PanelCard, PanelSection, PanelText } from './PanelPrimitives';

export const LocalStickerPanel: React.FC<{
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}> = ({ settings, setSettings }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const stickers = normalizeLocalStickers(settings.localStickers);
  const add = async (file: File) => {
    setBusy(true);
    setStatus('');
    try {
      const trimmed = code.trim();
      const alias = trimmed.startsWith(':') ? trimmed : ':' + trimmed + ':';
      const sticker = await importSticker(file, alias);
      if (stickers.some(s => s.code === alias)) {
        setStatus('This alias already exists. Remove it first to replace the artwork.');
        return;
      }
      setSettings(prev => {
        const current = normalizeLocalStickers(prev.localStickers);
        if (current.length >= MAX_STICKERS || current.some(s => s.code === alias)) return prev;
        return { ...prev, localStickers: [...current, sticker] };
      });
      setStatus('Added ' + alias + '. Apply settings to use it in new messages.');
      setCode('');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not import sticker.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return <PanelCard className="space-y-3">
    <PanelSection title="Local stickers">
      <PanelText>Use a transparent PNG from ScribblyV or another local drawing. A complete alias such as :ink: in chat becomes your artwork. Existing platform emotes keep precedence.</PanelText>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm">Alias <input aria-label="Sticker alias" value={code} onChange={e => { setCode(e.target.value); }}
          placeholder=":ink:" maxLength={26} className="bg-transparent border border-current/30 rounded px-2 py-1 w-28" /></label>
        <input ref={input} aria-label="Sticker PNG" type="file" accept="image/png" hidden
          onChange={e => { const file = e.target.files?.[0]; if (file) void add(file); }} />
        <button type="button" onClick={() => input.current?.click()} disabled={busy || !code.trim() || stickers.length >= MAX_STICKERS}
          className="border border-current/40 rounded px-3 py-1 text-sm disabled:opacity-40">{busy ? 'Importing…' : 'Import PNG'}</button>
      </div>
      <div className="sketch-help-text text-sm">{stickers.length}/{MAX_STICKERS} stickers · stored in this browser</div>
      <div role="status" className="text-xs">{status}</div>
      <div className="grid grid-cols-2 gap-2">
        {stickers.map(sticker => <div key={sticker.code} className="flex items-center gap-2 border border-current/20 rounded p-1.5">
          <img src={sticker.url} alt={sticker.code} className="w-9 h-9 object-contain" />
          <span className="truncate flex-1 text-sm">{sticker.code}</span>
          <button type="button" aria-label={'Remove ' + sticker.code} onClick={() => { setSettings(prev => ({...prev,localStickers: normalizeLocalStickers(prev.localStickers).filter(s => s.code !== sticker.code)})); }} className="px-1 opacity-70">×</button>
        </div>)}
      </div>
    </PanelSection>
  </PanelCard>;
};
