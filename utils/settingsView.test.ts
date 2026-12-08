import { describe, expect, it } from 'vitest';
import { initialSettingsOpen } from './settingsView';

describe('initial settings visibility', () => {
  it('does not flash the settings panel before auto-connecting a saved channel', () => {
    expect(initialSettingsOpen({}, 'xqc')).toBe(false);
  });

  it('does not flash the settings panel for a channel specified in an OBS URL', () => {
    expect(initialSettingsOpen({channel:'xqc'}, '')).toBe(false);
  });

  it('opens for first-time setup with no channel', () => {
    expect(initialSettingsOpen({}, '')).toBe(true);
    expect(initialSettingsOpen({}, '   ')).toBe(true);
  });

  it('respects explicit settings requests and the OBS hidden-settings parameter', () => {
    expect(initialSettingsOpen({settings:true,channel:'xqc'}, 'xqc')).toBe(true);
    expect(initialSettingsOpen({settings:false,channel:'xqc'}, 'xqc')).toBe(false);
    expect(initialSettingsOpen({settings:true}, '')).toBe(true);
  });
  it('does not flash settings for a YouTube video source',()=>{
    expect(initialSettingsOpen({platform:'youtube',video:'abc123XYZ_0'},'')).toBe(false);
  });

});
