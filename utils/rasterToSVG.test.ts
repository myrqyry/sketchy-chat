import { describe,expect,it,vi } from 'vitest';
import initWasm from 'vtracer-wasm';
import { initVtracer } from './rasterToSVG';

vi.mock('vtracer-wasm',()=>({
  default:vi.fn(()=>Promise.resolve(undefined)),
  to_svg:vi.fn(()=>'<svg/>'),
}));

describe('vtracer WASM asset loading',()=>{
  it('passes the bundled WASM URL explicitly rather than resolving a nonexistent default next to Vite JS',async()=>{
    await initVtracer();
    const input=vi.mocked(initWasm).mock.calls[0]?.[0];
    expect(input).toBeDefined();
    expect(input).toMatchObject({ module_or_path: expect.stringMatching(/\.wasm(?:\?|$)/) });
  });
});
