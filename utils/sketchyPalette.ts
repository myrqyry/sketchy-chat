/**
 * Deterministic small-palette color reduction for hand-drawn emotes.
 *
 * Adapted from ScribblyV's quantization idea, but median-cut keeps the
 * short-lived OBS image pipeline cheap and avoids random frame-to-frame colors.
 * Transparent pixels and antialiased alpha are preserved byte-for-byte.
 */
interface Swatch {
  r: number;
  g: number;
  b: number;
  count: number;
}
type Channel = 'r' | 'g' | 'b';

export function posterizeEmotePixels(
  input: Uint8ClampedArray, width: number, height: number, colors = 8,
): Uint8ClampedArray {
  if (width < 1 || height < 1 || input.length !== width * height * 4) {
    throw new Error('Invalid emote pixel dimensions');
  }
  const limit = Math.max(2, Math.min(12, Math.floor(colors)));
  const frequency = new Map<number, Swatch>();
  for (let i=0;i<input.length;i+=4) {
    if (input[i+3] === 0) continue;
    const key = (input[i] << 16) | (input[i+1] << 8) | input[i+2];
    const swatch = frequency.get(key);
    if (swatch) swatch.count++;
    else frequency.set(key, {r:input[i],g:input[i+1],b:input[i+2],count:1});
  }

  if (frequency.size <= limit) return input.slice();
  const buckets: Swatch[][] = [[...frequency.values()]];
  const span = (swatches: Swatch[]) => {
    const channels: Channel[]=['r','g','b'];
    let chosen: Channel='r', maxRange=0;
    for(const channel of channels){
      let min=255,max=0;
      for(const sample of swatches){
        min=Math.min(min,sample[channel]);
        max=Math.max(max,sample[channel]);
      }
      const range=max-min;
      if(range>maxRange){maxRange=range;chosen=channel;}
    }
    return {channel:chosen,range:maxRange};
  };

  while(buckets.length < limit){
    let target=-1, best=-1;
    for(let i=0;i<buckets.length;i++){
      if(buckets[i].length<2)continue;
      const weight=buckets[i].reduce((sum,s)=>sum+s.count,0);
      const score=span(buckets[i]).range * Math.sqrt(weight);
      if(score>best){target=i;best=score;}
    }
    if(target===-1)break;
    const channel=span(buckets[target]).channel;
    const items=buckets[target].slice().sort((a,b)=>a[channel]-b[channel]);
    const total=items.reduce((sum,s)=>sum+s.count,0);
    let cumulative=0,index=0;
    while(index<items.length-1 && cumulative<total/2) cumulative+=items[index++].count;
    buckets.splice(target,1,items.slice(0,index),items.slice(index));
  }

  const palette=buckets.map(bucket=>{
    const total=bucket.reduce((sum,s)=>sum+s.count,0);
    return {
      r:Math.round(bucket.reduce((sum,s)=>sum+s.r*s.count,0)/total),
      g:Math.round(bucket.reduce((sum,s)=>sum+s.g*s.count,0)/total),
      b:Math.round(bucket.reduce((sum,s)=>sum+s.b*s.count,0)/total),
    };
  });
  const out=input.slice();
  const memo=new Map<number,typeof palette[number]>();
  for(let i=0;i<out.length;i+=4){
    if(out[i+3]===0) continue;
    const key=(input[i]<<16)|(input[i+1]<<8)|input[i+2];
    let best=memo.get(key);
    if(!best){
      let d=Infinity;
      for(const entry of palette){
        const dist=(entry.r-input[i])**2*0.85+(entry.g-input[i+1])**2*1.2+(entry.b-input[i+2])**2;
        if(dist<d){best=entry;d=dist;}
      }
      best ??= palette[0];
      memo.set(key,best);
    }
    out[i]=best.r;out[i+1]=best.g;out[i+2]=best.b;
  }
  return out;
}
