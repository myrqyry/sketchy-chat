import { describe, expect, it } from 'vitest';
import { getThemeColors } from './colors';

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i+2), 16) / 255);
const hsl = (hex: string) => {
  const [r,g,b] = rgb(hex);
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
  let h=0;
  if(delta) {
    if(hi===r) h=((g-b)/delta)%6;
    else if(hi===g) h=(b-r)/delta+2;
    else h=(r-g)/delta+4;
  }
  const l=(hi+lo)/2;
  const s=delta===0?0:delta/(1-Math.abs(2*l-1));
  return {h:(h*60+360)%360,s,l};
};
const luminance = (hex: string) => rgb(hex)
  .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
  .reduce((sum,component,i)=>sum+component*[0.2126,0.7152,0.0722][i],0);
const contrast = (a:string,b:string) => {
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
};
const distance=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));

describe('user-colored chat palettes',()=>{
  const accents=['#ff0000','#ff8800','#ffff00','#00ff00','#00ffff','#0000ff',
    '#8a2be2','#ff00ff','#ff69b4','#228b22','#1e90ff','#932d58','#eeccaa'];

  it.each(accents)('gives %s a colored paper background with readable ink',accent=>{
    const result=getThemeColors('#6750a4',{useUserColorBoxes:true,userAccentColor:accent,username:'ExampleUser'});
    const surface=hsl(result.backgroundColor);
    expect(surface.l).toBeGreaterThanOrEqual(0.62);
    expect(surface.l).toBeLessThanOrEqual(0.79);
    expect(surface.s).toBeGreaterThanOrEqual(0.43);
    expect(contrast(result.textColor,result.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(result.strokeColor,result.backgroundColor)).toBeGreaterThanOrEqual(3);
    expect(distance(surface.h,hsl(accent).h)).toBeLessThan(12);
  });

  it('assigns distinct, repeatable hues when a user has no useful Twitch color',()=>{
    const user=(username:string,color?:string)=>getThemeColors('#6750a4',{
      useUserColorBoxes:true,userAccentColor:color,username,
    });
    expect(user('Myrqyry')).toEqual(user('myrqyry'));
    expect(user('alice').backgroundColor).not.toBe(user('bob').backgroundColor);
    expect(user('alice','#fdfdfd').backgroundColor).toBe(user('alice').backgroundColor);
    expect(hsl(user('alice').backgroundColor).s).toBeGreaterThan(0.43);
  });

  it('does not change global theme colors when User Colors is disabled',()=>{
    const base=getThemeColors('#6750a4');
    expect(getThemeColors('#6750a4',{useUserColorBoxes:false,userAccentColor:'#00ff00',username:'alice'}))
      .toEqual(base);
  });
});
