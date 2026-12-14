import React from 'react';
import { SketchyButton, SketchySelect } from './SketchyUI';
import type { useStageSimulator, StageBackground } from '../hooks/useStageSimulator';

type Stage = ReturnType<typeof useStageSimulator>;
const backgrounds: { value: StageBackground; label: string }[] = [
  { value: 'theme', label: 'Theme' }, { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' }, { value: 'checker', label: 'Checker' },
];

export function StageControls({ stage, allowed }: { stage: Stage; allowed: boolean }) {
  if (!allowed) return null;
  return <section className="stage-controls" aria-label="Stage simulator" data-stage-controls>
    <div className="stage-control-row">
      <span className="stage-control-label">{stage.active ? 'Stage · not live' : 'Offline preview'}</span>
      <SketchyButton size="sm" onClick={stage.active ? stage.stop : stage.start}>{stage.active ? 'Exit stage' : 'Simulate chat'}</SketchyButton>
    </div>
    {stage.active && <>
      <div className="stage-control-row">
        <SketchyButton size="sm" onClick={stage.add}>Message</SketchyButton>
        <SketchyButton size="sm" onClick={stage.burst}>Burst</SketchyButton>
        <SketchyButton size="sm" ariaPressed={stage.playing} onClick={() => { stage.setPlaying(!stage.playing); }}>{stage.playing ? 'Pause' : 'Play'}</SketchyButton>
        <SketchyButton size="sm" onClick={stage.removeLatest} disabled={stage.messages.length === 0}>Delete</SketchyButton>
        <SketchyButton size="sm" onClick={stage.clear}>Clear</SketchyButton>
      </div>
      <div className="stage-control-row">
        <SketchyButton size="sm" onClick={() => { stage.triggerAlert('sub'); }}>Sub</SketchyButton>
        <SketchyButton size="sm" onClick={() => { stage.triggerAlert('resub'); }}>Resub</SketchyButton>
        <SketchyButton size="sm" onClick={() => { stage.triggerAlert('raid'); }}>Raid</SketchyButton>
        <SketchyButton size="sm" onClick={() => { stage.triggerAlert('subgift'); }}>Gift</SketchyButton>
        <SketchyButton size="sm" onClick={() => { stage.triggerAlert('submysterygift'); }}>Community gift</SketchyButton>
        <SketchyButton size="sm" onClick={stage.bigEmote}>Big emote</SketchyButton>
        <div className="stage-background-label"><span>Backdrop</span><SketchySelect compact ariaLabel="Stage backdrop" value={stage.background}
          options={backgrounds} onChange={value => { stage.setBackground(value as StageBackground); }} /></div>
      </div>
    </>}
  </section>;
}
