import React from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import ScribbleBox from '../../components/ScribbleBox';
import { decorativeBudget } from '../../utils/decorativeMotion';
const host = document.getElementById('root');
if (host === null) throw new Error('Missing fixture root');
const root = createRoot(host);
root.render(<div style={{height: '2000px', padding: '20px'}}>
  <div id="bubble" style={{width: '320px', height: '150px'}}>
    <ScribbleBox seed={74} animated boilIntensity={4} roughness={2} minWidth={320} maxWidth={320}>
      <div style={{padding: '20px'}}>Keep the text still.</div>
    </ScribbleBox>
  </div>
</div>);
declare global {
  interface Window {
    proof: { root: typeof root; gsap: typeof gsap; decorativeBudget: typeof decorativeBudget };
  }
}
window.proof = { root, gsap, decorativeBudget };
