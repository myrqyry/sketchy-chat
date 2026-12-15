import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./rasterToSVG', () => ({
  initVtracer: vi.fn(() => Promise.resolve()),
  rasterToSVG: vi.fn(() => '<svg></svg>'),
}));

vi.mock('./rustorizerTrace', () => ({ traceRustorizer: vi.fn(() => Promise.resolve(null)) }));

import { traceRustorizer } from './rustorizerTrace';
import { convertToSketchyDataUrl, convertToSketchySvg } from './sketchyConverter';
import { rasterToSVG } from './rasterToSVG';

describe('convertToSketchySvg', () => {
  const originalImage = globalThis.Image;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;

  beforeEach(() => {
    vi.mocked(rasterToSVG).mockReset().mockReturnValue('<svg></svg>');
    vi.mocked(traceRustorizer).mockReset().mockResolvedValue(null);
    vi.stubGlobal('Image', class {
      crossOrigin = '';
      height = 24;
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;
      width = 32;

      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    });

    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,dGVzdA==');
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn(),
      createImageData: vi.fn((width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)})),
      putImageData: vi.fn(),
      getImageData: vi.fn((_x:number,_y:number,width:number,height:number) => ({
        data: new Uint8ClampedArray(width * height * 4).fill(255),
      })),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  afterEach(() => {
    vi.stubGlobal('Image', originalImage);
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toDataURL = originalToDataURL;
    vi.restoreAllMocks();
  });

  it.each([1, 3, 55])('uses the selected fill for every region of a %i-path emote without a raster overlay', async count => {
    const geometry = '<svg xmlns="http://www.w3.org/2000/svg">' + Array.from({length:count}, (_, i) =>
      '<path d="M'+String(i%10)+' 1h12v12h-12z" fill="#b23f68"/>').join('') + '</svg>';
    vi.mocked(rasterToSVG).mockReturnValue(geometry);
    const options = {vectorStyle:'noto' as const, fillWeight:1.5, roughOptions:{fillStyle:'solid',seed:42}};
    const solid = new DOMParser().parseFromString((await convertToSketchySvg('https://example.com/consistent.png',options)).svg,'image/svg+xml');
    const hatch = new DOMParser().parseFromString((await convertToSketchySvg('https://example.com/consistent.png',{...options,roughOptions:{fillStyle:'hachure',seed:42}})).svg,'image/svg+xml');
    expect(solid.querySelector('image')).toBeNull();
    expect(hatch.querySelector('image')).toBeNull();
    expect(solid.querySelectorAll('path[fill="#b23f68"]')).toHaveLength(count);
    expect(hatch.querySelectorAll('path[fill="#b23f68"]')).toHaveLength(0);
    expect(hatch.querySelectorAll('path[stroke="#b23f68"]').length).toBeGreaterThanOrEqual(count);
    vi.mocked(rasterToSVG).mockReturnValue('<svg></svg>');
  });

  it('renders identical geometry identically for an image URL and decoded pixels', async () => {
    vi.mocked(rasterToSVG).mockReturnValue('<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 1h20v20z" fill="#c42d65"/></svg>');
    const options = {size:32,vectorStyle:'noto' as const,roughOptions:{fillStyle:'hachure',seed:42}};
    const url = await convertToSketchySvg('https://example.com/identical.png',options);
    const pixels = await convertToSketchySvg({width:32,height:24,data:new Uint8ClampedArray(32*24*4)} as ImageData,options);
    expect(url.svg).toEqual(pixels.svg);
    vi.mocked(rasterToSVG).mockReturnValue('<svg></svg>');
  });

  it('rejects a stalled source image and releases its handlers at the deadline', async () => {
    vi.useFakeTimers();
    const loaded = { onload: null as (() => void) | null, onerror: null as (() => void) | null, src: '' };
    vi.stubGlobal('Image', class {
      crossOrigin = '';
      set onload(value: (() => void) | null) { loaded.onload = value; }
      set onerror(value: (() => void) | null) { loaded.onerror = value; }
      set src(value: string) { loaded.src = value; }
    });
    try {
      const pending = convertToSketchySvg('https://example.com/stalled.png');
      const rejected = expect(pending).rejects.toThrow('Image load timed out');
      await vi.advanceTimersByTimeAsync(5000);
      await rejected;
      expect(loaded.onload).toBeNull();
      expect(loaded.onerror).toBeNull();
      expect(loaded.src).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('recovers geometry for every sparse raster source without changing its brush', async () => {
    // The detailed trace actually represents these three source pigments.
    // The old all-white stub is itself an underfit trace by the new rule.
    vi.mocked((HTMLCanvasElement.prototype as unknown as {getContext:(id:'2d')=>CanvasRenderingContext2D|null}).getContext).mockReturnValue({
      drawImage:vi.fn(),putImageData:vi.fn(),
      getImageData:(_x:number,_y:number,width:number,height:number)=>{
        const data=new Uint8ClampedArray(width*height*4);
        const colors=[[17,34,51,255],[68,85,102,255],[119,136,153,255]];
        for(let i=0;i<data.length;i+=4)data.set(colors[(i/4)%3],i);
        return {data,width,height};
      },
    } as unknown as CanvasRenderingContext2D);
    const sparse = '<svg><path d="M1 1H40V40Z" fill="#222222"/></svg>';
    const detailed = '<svg><path d="M2 2H12V12Z" fill="#112233"/><path d="M14 14H25V25Z" fill="#445566"/><path d="M27 27H38V38Z" fill="#778899"/></svg>';
    vi.mocked(rasterToSVG).mockReturnValue(sparse);
    vi.mocked(traceRustorizer).mockResolvedValue(detailed);
    const options={size:32,vectorStyle:'noto' as const,roughOptions:{fillStyle:'solid',seed:42}};
    const rescued = await convertToSketchySvg('https://example.com/emote.png', options);
    const pixels=await convertToSketchySvg({width:32,height:24,data:new Uint8ClampedArray(32*24*4)} as ImageData,options);
    const doc = new DOMParser().parseFromString(rescued.svg, 'image/svg+xml');
    expect(rescued.usedDetailRescue).toBe(true);
    expect(doc.querySelectorAll('path[fill="#112233"]')).toHaveLength(1);
    expect(doc.querySelector('image')).toBeNull();
    expect(pixels.svg).toBe(rescued.svg);
    expect(traceRustorizer).toHaveBeenCalledTimes(2);
    vi.mocked(rasterToSVG).mockReturnValue(detailed);
    const direct=await convertToSketchySvg('https://example.com/emote.png',options);
    expect(direct.svg).toBe(rescued.svg);
    expect(traceRustorizer).toHaveBeenCalledTimes(2);
  });

  it('retains fully transparent source frames as transparent vector artwork', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg></svg>');
    // Model the transparent readback after browser interpolation.
    vi.mocked((HTMLCanvasElement.prototype as unknown as {getContext:(id:'2d')=>CanvasRenderingContext2D|null}).getContext).mockReturnValue({drawImage:vi.fn(),putImageData:vi.fn(),getImageData:()=>({data:new Uint8ClampedArray(64*48*4)})} as unknown as CanvasRenderingContext2D);
    const result=await convertToSketchySvg({width:32,height:24,data:new Uint8ClampedArray(32*24*4)} as ImageData,{size:32});
    const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml');
    expect(result.fallbackSrc).toBeUndefined();
    expect(doc.querySelector('path,image,rect')).toBeNull();
    expect(result.width).toBeGreaterThan(0);
  });

  it('keeps the sparse original trace when the rescue cannot return usable geometry', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><path d="M1 1H40V40Z" fill="#222222"/></svg>');
    vi.mocked(traceRustorizer).mockResolvedValueOnce(null);
    const result = await convertToSketchySvg('https://example.com/emote.png');
    expect(result.fallbackSrc).toBeUndefined();
    expect(result.svg).toContain('data-traced-regions');
  });

  it('preserves the original image when tracing returns no paths', async () => {
    const result = await convertToSketchySvg('https://example.com/emote.png', {
      background: 'transparent',
      size: 32,
    });

    expect(result.fallbackSrc).toBe('https://example.com/emote.png');
    expect(result.svg).toBe('');
  });

  it('returns the original URL rather than caching fake vector artwork when tracing returns no paths', async () => {
    const result = await convertToSketchyDataUrl('https://example.com/emote.png', {
      background: 'transparent',
      size: 32,
    });

    expect(result).toBe('https://example.com/emote.png');
  });

  it('encodes SVG data URLs when the source URL contains Unicode characters', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><path d="M0 0 H48 V48 Z" fill="#ac658a"/></svg>');
    const result = await convertToSketchyDataUrl('https://example.com/방송/고양이.png', {
      background: 'transparent',
      size: 32,
    });

    expect(result).toMatch(/^data:image\/svg\+xml;base64,/);
  });
  it('upsamples tiny badges for tracing, restores path placement and preserves the visible colors', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce(
      '<svg><path d="M0 0 H48 V48 Z" fill="#ac658a" transform="translate(4,6)"/></svg>'
    );
    const pixels={width:28,height:28,data:new Uint8ClampedArray(28*28*4)} as ImageData;
    const result=await convertToSketchySvg(pixels,{size:28,stroke:'transparent',background:'transparent'});
    const tracedCall=vi.mocked(rasterToSVG).mock.calls.at(-1);
    expect(tracedCall?.[1]).toBeGreaterThanOrEqual(32);
    expect(tracedCall?.[2]).toBeGreaterThanOrEqual(32);
    expect(result.svg).toContain('#ac658a');
    expect(result.svg).toContain('scale(');
    expect(result.svg).toContain('translate(4,6)');
    expect(result.svg).not.toContain('<image href="http');
  });

  it('draws badge and emote color regions with the same brush but omits the badge perimeter', async () => {
    const shape='<svg><path d="M5 5 H30 V30 Z" fill="#b23f68"/></svg>';
    vi.mocked(rasterToSVG).mockReturnValue(shape);
    const options={size:32,vectorStyle:'noto' as const,roughOptions:{fillStyle:'solid',seed:42}};
    const badge=await convertToSketchySvg('https://example.com/badge.png',{...options,outlineRegions:false});
    const emote=await convertToSketchySvg('https://example.com/emote.png',{...options,outlineRegions:true});
    const doc=new DOMParser().parseFromString(badge.svg,'image/svg+xml');
    const emoteDoc=new DOMParser().parseFromString(emote.svg,'image/svg+xml');
    expect(doc.querySelector('image')).toBeNull();
    expect(doc.querySelectorAll('path[fill="#b23f68"]')).toHaveLength(1);
    expect(doc.querySelectorAll('path[stroke="#b23f68"]')).toHaveLength(0);
    expect(emoteDoc.querySelectorAll('path[stroke="#b23f68"]')).toHaveLength(1);
    expect(emoteDoc.querySelectorAll('path[fill="#b23f68"]')).toHaveLength(1);
  });

  it('changes emote hachure fill stroke weight independently of outline weight', async () => {
    vi.mocked(rasterToSVG).mockReturnValue('<svg><path d="M3 3 L28 3 L28 28 Z" fill="#bd6f48"/></svg>');
    const make=(fillWeight:number)=>convertToSketchySvg('https://example.com/emote.png',{
      fillWeight,strokeWidth:1.2,outlineRegions:true,vectorStyle:'noto',roughOptions:{fillStyle:'hachure',seed:42},
    });
    const parse=(svg:string)=>new DOMParser().parseFromString(svg,'image/svg+xml');
    const normal=parse((await make(0.5)).svg);
    const heavy=parse((await make(3.5)).svg);
    expect(normal.querySelector('path[stroke-width="0.5"]')).not.toBeNull();
    expect(heavy.querySelector('path[stroke-width="3.5"]')).not.toBeNull();
    expect(normal.querySelector('path[stroke-width="1.2"]')?.outerHTML)
      .toBe(heavy.querySelector('path[stroke-width="1.2"]')?.outerHTML);
  });

  it('honors badge fill style without an enclosing outline or raster base', async () => {
    vi.mocked(rasterToSVG).mockReturnValue('<svg><path d="M3 3 L28 3 L28 28 Z" fill="#bd6f48"/></svg>');
    const make=(fillStyle:string,fillWeight:number)=>convertToSketchySvg('https://example.com/badge.png',{
      fillWeight,outlineRegions:false,vectorStyle:'noto',roughOptions:{fillStyle,hachureGap:3,seed:42},
    });
    const parse=(svg:string)=>new DOMParser().parseFromString(svg,'image/svg+xml');
    const thin=parse((await make('hachure',0.4)).svg);
    const heavy=parse((await make('hachure',3)).svg);
    const dots=parse((await make('dots',3)).svg);
    expect(thin.querySelector('path[stroke-width="0.4"]')).not.toBeNull();
    expect(heavy.querySelector('path[stroke-width="3"]')).not.toBeNull();
    expect(heavy.querySelector('path')?.outerHTML).not.toBe(dots.querySelector('path')?.outerHTML);
    expect(heavy.querySelector('path[stroke-width="1.2"]')).toBeNull();
    expect(heavy.querySelector('image')).toBeNull();
  });

  it('draws sparse raster geometry without ornamental shapes or a raster overlay', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><path d="M5 5 H30 V30 Z" fill="#b23f68"/></svg>');
    const result=await convertToSketchySvg('https://example.com/emote.png',{size:32,stroke:'transparent',background:'transparent'});
    const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml');
    expect(doc.querySelector('svg > g > g[data-traced-regions]')).not.toBeNull();
    expect(doc.querySelector('image,rect')).toBeNull();
    expect(doc.querySelectorAll('path[stroke="#b23f68"]').length).toBeGreaterThanOrEqual(2);
  });

  it('renders real interior pencil strokes when VTracer collapses a face to one region', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce(
      '<svg><path d="M2 2 H46 V46 H2 Z" fill="#c4a280"/></svg>'
    );
    const width=48,height=48;
    const data=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const eye=(y>=16&&y<=19&&(x>=10&&x<=18||x>=29&&x<=37));
      const mouth=y>=33&&y<=35&&x>=14&&x<=33;
      data.set(eye||mouth?[16,21,29,255]:[218,191,154,255],(y*width+x)*4);
    }
    const result=await convertToSketchySvg({width,height,data} as ImageData,{
      size:48,stroke:'transparent',background:'transparent',
    });
    const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml');
    const ink=doc.querySelector('#interior-ink');
    expect(ink).not.toBeNull();
    expect(ink?.querySelectorAll('path').length).toBeGreaterThanOrEqual(3);
    expect([...doc.querySelectorAll('#interior-ink path')].every(p=>p.getAttribute('fill')==='none')).toBe(true);
  });

  it('retains local geometry transforms without a painted raster base', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><g transform="translate(2,3)"><path fill="#e8a43b" d="M3 3 H29 V29 H3 Z"/><path fill="#824b2b" d="M4 4H11V11H4Z"/><path fill="#eeceb4" d="M16 16H22V22H16Z"/></g></svg>');
    const result = await convertToSketchySvg('https://example.com/emote.png', {
      size: 32, stroke: 'transparent', background: 'transparent', vectorStyle: 'noto',
    });
    const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml');
    expect(doc.querySelector('svg > g > image')).toBeNull();
    const rough = doc.querySelector('[data-noto-vector-rough]');
    expect(rough).not.toBeNull();
    expect(rough?.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(rough?.querySelector('[transform="translate(2,3)"]')).not.toBeNull();
    expect(doc.querySelector('svg > g > g')).not.toBeNull();
  });

  it('uses the selected hachure fill for sparse Noto artwork instead of switching to contour-only', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><path d="M1 1H47V47H1Z" fill="#a29c92"/></svg>');
    const output = await convertToSketchySvg('https://example.com/kappa.png', {
      size:32,vectorStyle:'noto',roughness:2.4,fillWeight:1.5,stroke:'transparent',
      roughOptions:{fillStyle:'hachure',seed:42},
    });
    const doc=new DOMParser().parseFromString(output.svg,'image/svg+xml');
    expect(doc.querySelector('[data-noto-vector-rough] path[stroke-width="1.5"]')).not.toBeNull();
    expect(doc.querySelector('image')).toBeNull();
  });

  it('keeps Noto ink on complex traces instead of changing renderer at 48 paths',async()=>{
    const geometry=Array.from({length:55},(_,i)=>'<path d="M'+String(i%10)+' 1h4v4h-4z" fill="#b23f68"/>').join('');
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg>'+geometry+'</svg>');
    const result=await convertToSketchySvg('https://example.com/complex.png',{size:32,vectorStyle:'noto'});
    expect(result.svg).toContain('data-noto-vector-rough');
    expect(result.svg).not.toContain('data-emote-hatching');
  });
  it('uses the same fill and outline options on dominant and small color regions', async () => {
    const primary = 'M2 2H46V46H2Z ' + Array.from({ length: 24 }, (_, i) =>
      'M' + (3 + i) + ' ' + (5 + i % 4) + 'L' + (4 + i) + ' ' + (10 + i % 4)).join(' ');
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg><path d="'+primary+'" fill="#a7826a"/>'+
      '<path d="M5 5H12V12H5Z" fill="#21150f"/><path d="M25 25H32V32H25Z" fill="#6c4839"/></svg>');
    const result=await convertToSketchySvg('https://example.com/face.png',{
      size:36,vectorStyle:'noto',roughness:2,fillWeight:1.5,roughOptions:{fillStyle:'solid',seed:42},
    });
    const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml');
    expect(doc.querySelectorAll('path[fill="#a7826a"]')).toHaveLength(1);
    expect(doc.querySelectorAll('path[fill="#21150f"]')).toHaveLength(1);
    expect(doc.querySelectorAll('path[fill="#6c4839"]')).toHaveLength(1);
  });

  it.each([
    ['emote', true],
    ['badge', false],
  ])('roughens %s interior artwork as the roughness slider changes', async (_name, outlineRegions) => {
    vi.mocked(rasterToSVG).mockReturnValue(
      '<svg><path d="M1 1H47V47H1Z" fill="#c4a280"/></svg>'
    );
    const width = 48, height = 48;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const eye = y >= 15 && y <= 20 && ((x >= 10 && x <= 19) || (x >= 29 && x <= 38));
      const mouth = y >= 32 && y <= 36 && x >= 13 && x <= 35;
      pixels.set(eye || mouth ? [20, 26, 32, 255] : [220, 191, 153, 255], (y * width + x) * 4);
    }
    const make = (roughness: number, brushSeed?: number) => convertToSketchySvg(
      { width, height, data: pixels } as ImageData,
      {
        size:48,roughness, stroke: 'transparent', outlineRegions, vectorStyle: 'noto',
        seed: 42, roughOptions: brushSeed === undefined ? undefined : { seed: brushSeed },
      },
    );
    const mild = new DOMParser().parseFromString((await make(0.3)).svg, 'image/svg+xml');
    const bold = new DOMParser().parseFromString((await make(4.5)).svg, 'image/svg+xml');
    const lines = (doc: Document) => [...doc.querySelectorAll('#interior-ink path')]
      .map(path => path.getAttribute('d')).join('|');
    expect(mild.querySelectorAll('#interior-ink path').length).toBeGreaterThan(0);
    expect(lines(mild)).not.toEqual(lines(bold));
    const high = new DOMParser().parseFromString((await make(6)).svg, 'image/svg+xml');
    const veryHigh = new DOMParser().parseFromString((await make(9)).svg, 'image/svg+xml');
    expect(lines(high)).not.toEqual(lines(veryHigh));
    const seed42 = new DOMParser().parseFromString((await make(2, 42)).svg, 'image/svg+xml');
    const seed99 = new DOMParser().parseFromString((await make(2, 99)).svg, 'image/svg+xml');
    expect(lines(seed42)).not.toEqual(lines(seed99));
    if (!outlineRegions) {
      expect(bold.querySelector('[data-traced-regions] path[stroke-width="1.2"]')).toBeNull();
    }
  });

  it('rejects a false converted result when the tracer cannot produce vector paths', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce(null);
    const pixels={width:28,height:28,data:new Uint8ClampedArray(28*28*4).fill(255)} as ImageData;
    await expect(convertToSketchySvg(pixels,{size:28})).rejects.toThrow(/trac/i);
  });
});

describe('Noto vector rendering for traced emotes', () => {
  it('uses the shared roughifier on raster-traced SVG without losing local transforms', async () => {
    vi.mocked(rasterToSVG).mockReturnValueOnce('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#db7846" d="M2 2H46V46H2z" transform="translate(3,2)"/><path fill="#5b3b26" d="M5 5H14V14H5Z"/><path fill="#f0ca83" d="M20 20H27V27H20Z"/></svg>');
    const source={width:48,height:48,data:new Uint8ClampedArray(48*48*4)} as ImageData;
    const result=await convertToSketchySvg(source,{
      size:48,stroke:'transparent',background:'transparent',vectorStyle:'noto',
    });
    const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml');
    const group=doc.querySelector('[data-noto-vector-rough]');
    expect(group).not.toBeNull();
    expect(group?.querySelectorAll('path').length).toBeGreaterThan(1);
    expect(group?.querySelector('[transform="translate(3,2)"]')).not.toBeNull();
    expect(result.svg).toContain('#db7846');
  });
});

describe('Noto traced-emote options', () => {
  it('renders the actual VTracer geometry differently when full fill settings change', async () => {
    const traced='<svg xmlns="http://www.w3.org/2000/svg"><path d="M2 2h40v40H2z" fill="#ebba47"/><path d="M7 7h8v8H7Z" fill="#bc7639"/><path d="M25 25h10v10H25Z" fill="#d5a246"/></svg>';
    vi.mocked(rasterToSVG).mockReturnValue(traced);
    const img={width:48,height:48,data:new Uint8ClampedArray(48*48*4)} as ImageData;
    const a=await convertToSketchySvg(img,{size:48,vectorStyle:'noto',roughness:1,fillWeight:1.5,roughOptions:{fillStyle:'hachure',hachureGap:3,seed:42}});
    const b=await convertToSketchySvg(img,{size:48,vectorStyle:'noto',roughness:1,fillWeight:1.5,roughOptions:{fillStyle:'dots',hachureGap:7,seed:42}});
    expect(a.svg).toContain('data-noto-vector-rough');
    expect(b.svg).toContain('data-noto-vector-rough');
    expect(a.svg).not.toEqual(b.svg);
  });
});
