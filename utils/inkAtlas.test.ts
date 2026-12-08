import {describe,expect,it,vi} from 'vitest';
import {createInkAtlasBuilder,layoutInkAtlas} from './inkAtlas';

describe('ink atlas',()=>{
  it('packs independent tiles with transparent gutters and bounded page dimensions',()=>{
    const layout=layoutInkAtlas([{width:36,height:24},{width:40,height:28},{width:36,height:24}]);
    expect(layout.tiles.map(tile=>[tile.width,tile.height])).toEqual([[72,48],[80,56],[72,48]]);
    for(const tile of layout.tiles){
      expect(tile.x).toBeGreaterThanOrEqual(2);
      expect(tile.y).toBeGreaterThanOrEqual(2);
      expect(tile.x+tile.width).toBeLessThan(layout.width);
      expect(tile.y+tile.height).toBeLessThan(layout.height);
    }
    for(const [i,a] of layout.tiles.entries())for(const b of layout.tiles.slice(i+1))
      expect(a.x+a.width<=b.x-4||b.x+b.width<=a.x-4||a.y+a.height<=b.y-4||b.y+b.height<=a.y-4).toBe(true);
    expect(layout.width).toBeLessThanOrEqual(2048);
    expect(layout.height).toBeLessThanOrEqual(2048);
  });
  it('reuses identical drawing objects across pages and keeps timeline references ordered',async()=>{
    const encode=vi.fn((frames:readonly {dataUrl:string}[])=>Promise.resolve('data:image/png;base64,'+frames.map(f=>f.dataUrl).join('')));
    const builder=createInkAtlasBuilder(encode,2);
    const a={dataUrl:'a',width:36,height:24},b={dataUrl:'b',width:36,height:24},c={dataUrl:'c',width:36,height:24};
    const first=await builder.append(a);
    const second=await builder.append(b);
    const repeated=await builder.append(a);
    const third=await builder.append(c);
    const atlas=await builder.finish();
    expect(atlas.frames).toEqual([first,second,repeated,third]);
    expect(repeated).toBe(first);
    expect(atlas.pages).toHaveLength(2);
    expect(atlas.frames.map(f=>f.page)).toEqual([0,0,0,1]);
    expect(encode).toHaveBeenCalledTimes(2);
  });
});
