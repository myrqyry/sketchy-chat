import React from 'react';
import { act, cleanup, render } from '@testing-library/react';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage, MessageRenderConfig } from '../types';
import { DEFAULT_SETTINGS } from './SettingsPanel/constants';
import ChatMessageItem from './ChatMessageItem';
import { parseMessage } from '../utils/chatParser';
import type { ParsedMessageNode } from '../types';

vi.mock('./ScribbleBox', () => ({
  default: ({ children, outlineColorOverride, paint }: {
    children: React.ReactNode; outlineColorOverride?: string; paint?: {layers: unknown[]};
  }) => <div data-box-renderer="svg" data-box-outline-color={outlineColorOverride ?? ''}
           data-box-paint-layers={paint?.layers.length ?? 0}>{children}</div>,
}));
vi.mock('./CanvasScribbleBox', () => ({
  default: ({ children, outlineColorOverride, paint }: {
    children: React.ReactNode; outlineColorOverride?: string; paint?: {layers: unknown[]};
  }) => <div data-box-renderer="canvas" data-box-outline-color={outlineColorOverride ?? ''}
           data-box-paint-layers={paint?.layers.length ?? 0}>{children}</div>,
}));
vi.mock('./SketchyAvatar', () => ({default:()=> <svg data-generated-avatar="true" />}));
const convertedImageFixtures=vi.hoisted(()=>({
  sources:{},
  options:[] as {urls:string[];roughness:number;outlineRegions?:boolean}[],
}));

vi.mock('./SketchyEmote', () => ({
  default: ({ src, alt, loading, width, height, liveSketch, sketchFrame, style, fitSourceDimensions, atlas }: {
    src:string;alt:string;loading?:boolean;width:number;height:number;liveSketch?:boolean;sketchFrame?:boolean;style?:React.CSSProperties;fitSourceDimensions?:boolean;atlas?:import("../types").InkAtlas;
  }) => loading ? (
    <span data-emote-conversion-scribble={alt} data-source={src} style={{width,height}} />
  ) : (
    <img alt={alt} src={src} width={width} height={height}
      data-atlas-count={atlas?.frames.length} data-fit-source={String(!!fitSourceDimensions)} data-live-sketch={String(!!liveSketch)} data-sketch-frame={String(!!sketchFrame)} style={style}/>
  ),
}));
vi.mock('./SketchyUnderline', () => ({default:()=>null}));
vi.mock('../hooks/useSketchyImages', () => ({
  useSketchyImages: (urls:string[],_enabled:boolean,options:{roughness:number;outlineRegions?:boolean}) => {
    convertedImageFixtures.options.push({urls,roughness:options.roughness,outlineRegions:options.outlineRegions});
    return ({
    sources:Object.fromEntries(urls.filter(url=>convertedImageFixtures.sources[url])
      .map(url=>[url,convertedImageFixtures.sources[url]])),
    loading:new Set(urls),
  });
  },
}));

const msg: ChatMessage = {
  id:'message-a', username:'someone',color:'#ffffff',content:'hello',
  message:'hello',parsedContent:[{type:'text',content:'hello'}],
  badges:null,timestamp:123,
};

describe('ChatMessageItem capacity retirement animation',()=>{

  it('shows only evidenced provider reply context and message traits as literal text', () => {
    const message: ChatMessage={...msg,reply:{parentDisplayName:'Ink',parentMessageBody:'<b>earlier</b>'},
      traits:{firstMessage:true,highlighted:true,customRewardId:'reward-1'}};
    const view=render(<ChatMessageItem message={message} badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig} hideAfter={0} chatMode="vertical"/>);
    expect(view.getByText('↳ @Ink: <b>earlier</b>')).not.toBeNull();
    expect(view.getByText('First chat')).not.toBeNull();
    expect(view.getByText('Highlighted')).not.toBeNull();
    expect(view.getByText('Reward')).not.toBeNull();
    expect(view.container.querySelector('[data-message-reply] b')).toBeNull();
    view.rerender(<ChatMessageItem message={msg} badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig} hideAfter={0} chatMode="vertical"/>);
    expect(view.container.querySelector('[data-message-reply]')).toBeNull();
    expect(view.container.querySelector('[data-message-traits]')).toBeNull();
  });

  it('shows honest Kick and YouTube badge fallbacks without duplicating resolved native artwork', () => {
    const message:ChatMessage={...msg,platform:'kick',badgeRefs:[{provider:'kick',id:'moderator'},{provider:'kick',id:'sub_gifter',version:'25'}],
      cosmeticBadges:[{id:'moderator',provider:'kick',scope:'native',images:[{url:'https://example.com/mod.svg'}],title:'Moderator'}]};
    const props={badgesMap:{},renderConfig:{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig,hideAfter:0,chatMode:'vertical' as const};
    const view=render(<ChatMessageItem message={message} {...props}/>);
    expect(view.getByAltText('Moderator')).not.toBeNull();
    expect(view.queryByText('MOD')).toBeNull();
    expect(view.getByText('GIFT 25')).not.toBeNull();
    view.rerender(<ChatMessageItem message={{...msg,platform:'youtube',badgeRefs:[{provider:'youtube',id:'member'},{provider:'youtube',id:'owner'}]}} {...props}/>);
    expect(view.getByText('MEMBER')).not.toBeNull();
    expect(view.getByText('OWNER')).not.toBeNull();
  });

  it.each([
    ['vertical', 'svg'],
    ['danmaku', 'svg'],
  ] as const)('routes user-colored outlines and full bubble paint to %s renderer', (mode, renderer) => {
    const sevenTVPaint = {layers: [
      {color:'rgba(10, 20, 30, 1)',opacity:1},
      {backgroundImage:'linear-gradient(45deg, red, blue)',opacity:0.6},
    ]};
    const view = render(<ChatMessageItem
      message={{...msg, color:'#ef512a', sevenTVPaint}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS, userColorMessageBoxes:true,
        sevenTVPaintsEnabled:true, animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode={mode}
    />);
    const box = view.container.querySelector<HTMLElement>('[data-box-renderer="'+renderer+'"]')!;
    expect(box.getAttribute('data-box-outline-color')).toMatch(/^#[0-9a-f]{6}$/i);
    expect(box.getAttribute('data-box-outline-color')).toBe('#ef512a');
    expect(box.getAttribute('data-box-paint-layers')).toBe('2');
    view.rerender(<ChatMessageItem
      message={{...msg, color:'#ef512a', sevenTVPaint}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS, userColorMessageBoxes:true,
        sevenTVPaintsEnabled:false, animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode={mode}
    />);
    expect(box.getAttribute('data-box-paint-layers')).toBe('0');
  });

  it('paints the whole bubble with 7TV even when User Colors is disabled', () => {
    const view=render(<ChatMessageItem
      message={{...msg,sevenTVPaint:{layers:[{color:'rgba(50, 20, 100, 1)',opacity:1}]}}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS, userColorMessageBoxes:false,
        sevenTVPaintsEnabled:true, animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical"
    />);
    expect(view.container.querySelector('[data-box-renderer="svg"]')?.getAttribute('data-box-paint-layers')).toBe('1');
  });
  afterEach(()=>{
    cleanup();
    convertedImageFixtures.sources={};
    convertedImageFixtures.options=[];
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('does not replay entry animations when other settings or paint data change', () => {
    const original = gsap.effects.sketchyEntry;
    const entry = vi.fn(() => gsap.timeline({paused: true}));
    gsap.effects.sketchyEntry = entry;
    try {
      const config = {...DEFAULT_SETTINGS, animateScribble: true,
        entryAnimation: 'paper-slide', themeColor: '#6750a4'} as unknown as MessageRenderConfig;
      const props = { message: msg, badgesMap: {}, renderConfig: config,
        hideAfter: 0, chatMode: 'vertical' as const };
      const view = render(<ChatMessageItem {...props} />);
      expect(entry).toHaveBeenCalledTimes(1);
      const updated: MessageRenderConfig = {...config, themeColor: '#9c5620', animationSpeed: 1.4,
        boilIntensity: 3, entryAnimation: 'wobble', animateScribble: false};
      view.rerender(<ChatMessageItem {...props} renderConfig={updated}
        message={{ ...msg, sevenTVPaint: { layers: [
          { color: 'rgba(30, 50, 70, 1)', opacity: 1 },
        ] } }} />);
      expect(entry).toHaveBeenCalledTimes(1);
      view.unmount();
    } finally {
      gsap.effects.sketchyEntry = original;
    }
  });

  it('refreshes live trigger annotations without re-entering the existing message', () => {
    const original = gsap.effects.sketchyEntry;
    const entry = vi.fn(() => gsap.timeline({paused: true}));
    gsap.effects.sketchyEntry = entry;
    const delayed = vi.spyOn(gsap, 'delayedCall');
    try {
      const props = {
        message: msg, badgesMap: {},
        renderConfig: {...DEFAULT_SETTINGS, animateScribble:false} as unknown as MessageRenderConfig,
        hideAfter: 0, chatMode: 'vertical' as const,
      };
      const view = render(<ChatMessageItem {...props} triggerRules={[]} />);
      expect(entry).toHaveBeenCalledOnce();
      const before = delayed.mock.calls.length;
      view.rerender(<ChatMessageItem {...props}
        triggerRules={[{id:'highlight-user',type:'user',pattern:'someone',effect:'underline'}]} />);
      expect(delayed.mock.calls.length).toBeGreaterThan(before);
      expect(entry).toHaveBeenCalledOnce();
      view.unmount();
    } finally {
      delayed.mockRestore();
      gsap.effects.sketchyEntry = original;
    }
  });

  it('starts the selected exit when retained for capacity, then completes exactly once',()=>{
    const kill=vi.fn();
    let complete=()=>{};
    const exit=vi.fn<NonNullable<typeof gsap.effects.sketchyExit>>((_target,vars)=>{
      complete=vars?.onComplete ?? (() => {});
      const timeline = gsap.timeline({paused:true});
      vi.spyOn(timeline, 'kill').mockImplementation(() => { kill(); return timeline; });
      return timeline;
    });
    const original=gsap.effects.sketchyExit;
    gsap.effects.sketchyExit=exit;
    const onExpire=vi.fn();
    try {
      const props={
        message:msg,badgesMap:{},
        renderConfig:{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig,
        onExpire,hideAfter:30000,chatMode:'vertical' as const,
      };
      const view=render(<ChatMessageItem {...props} />);
      expect(exit).not.toHaveBeenCalled();
      view.rerender(<ChatMessageItem {...props} retiring />);
      expect(exit).toHaveBeenCalledTimes(1);
      expect(onExpire).not.toHaveBeenCalled();
      act(()=>{ complete(); });
      expect(onExpire).toHaveBeenCalledWith('message-a');
      view.unmount();
      expect(kill).toHaveBeenCalled();
    } finally {
      gsap.effects.sketchyExit=original;
    }
  });


  it('covers the moderated content immediately with a deletion mask',()=>{
    const view=render(<ChatMessageItem
      message={{...msg,deletionStyle:'scribble'}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0}
      chatMode="vertical"
    />);
    const mask=view.container.querySelector('[data-delete-mask]');
    expect(mask).not.toBeNull();
    expect(mask?.getAttribute('aria-label')).toBe('Message deleted');
    expect(mask?.textContent).toContain('Deleted');
    expect(mask?.querySelectorAll('[data-delete-line]')).toHaveLength(2);
  });

  it('uses readable per-user ink for pale Twitch usernames when User Colors is enabled',()=>{
    const view=render(<ChatMessageItem
      message={{...msg,username:'Ghost',color:'#fdfdfd'}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,userColorMessageBoxes:true,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical"
    />);
    const username=view.getByText('Ghost');
    const content=view.container.querySelector<HTMLElement>('.handwritten-content')!;
    expect(username.style.color).not.toBe('rgb(253, 253, 253)');
    expect(username.style.color).not.toBe('');
    expect(content.style.color).not.toBe('');
    expect(content.style.color).not.toBe(username.style.color);
  });

  it('packs adjacent provider badges closely beside the username', () => {
    const view = render(<ChatMessageItem
      message={{...msg,badges:{subscriber:'1',moderator:'1'}}}
      badgesMap={{subscriber:{'1':'/sub.png'},moderator:{'1':'/mod.png'}}}
      renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical"
    />);
    const row=view.container.querySelector('[data-message-identity]')!;
    const badgeGroup=view.container.querySelector('[data-message-badges]')!;
    expect(row.className).toContain('gap-1');
    expect(badgeGroup.className).toContain('gap-0.5');
    expect(Array.from(badgeGroup.children).every(child => (child as HTMLElement).style.marginLeft === '0px' && (child as HTMLElement).style.marginRight === '0px')).toBe(true);
    expect(row.textContent).toContain('someone');
  });

  it('shows only provider badges and username without injecting a generated avatar',()=>{
    const badgeOne='/subscriber.png';
    const badgeTwo='/moderator.png';
    const view=render(<ChatMessageItem
      message={{...msg,badges:{subscriber:'1',moderator:'1'}}}
      badgesMap={{subscriber:{'1':badgeOne},moderator:{'1':badgeTwo}}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyBadges:true,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0}
      chatMode="vertical"
    />);
    expect(view.getByAltText('subscriber').getAttribute('src')).toBe(badgeOne);
    expect(view.getByAltText('moderator').getAttribute('src')).toBe(badgeTwo);
    expect(view.getByText('someone')).toBeTruthy();
    expect(view.container.querySelector('[data-generated-avatar]')).toBeNull();
  });

  it('keeps default chat line spacing compact while leaving large glyphs room',()=>{
    const messageWithWrap={...msg,content:'line one line two',parsedContent:[{type:'text' as const,content:'line one line two'}]};
    const props={
      message:messageWithWrap,
      badgesMap:{},
      hideAfter:0,
      chatMode:'vertical' as const,
    };
    const view=render(<ChatMessageItem {...props}
      renderConfig={{...DEFAULT_SETTINGS,textSizeMultiplier:1,animateScribble:false} as unknown as MessageRenderConfig}
    />);
    const content=view.container.querySelector<HTMLElement>('.handwritten-content')!;
    expect(parseFloat(content.style.lineHeight)).toBeCloseTo(16.8, 1);
    view.rerender(<ChatMessageItem {...props}
      renderConfig={{...DEFAULT_SETTINGS,textSizeMultiplier:2,animateScribble:false} as unknown as MessageRenderConfig}
    />);
    expect(parseFloat(content.style.lineHeight)).toBeCloseTo(30.8, 1);
  });

  it('uses ordinary breakable spaces between words and long links, without invisible spacer lines',()=>{
    const words:ChatMessage={
      ...msg,
      content:'some words https://www.twitch.tv/sentry/clip/AnExtremelyLongClipIdentifier and more',
      parsedContent:[
        {type:'text',content:'some'}, {type:'space',count:1},
        {type:'text',content:'words'}, {type:'space',count:1},
        {type:'link',href:'https://www.twitch.tv/sentry/clip/AnExtremelyLongClipIdentifier',content:'https://www.twitch.tv/sentry/clip/AnExtremelyLongClipIdentifier'},
        {type:'space',count:1}, {type:'text',content:'and'}, {type:'space',count:1}, {type:'text',content:'more'},
      ],
    };
    const view=render(<ChatMessageItem
      message={words} badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical"
    />);
    const content=view.container.querySelector<HTMLElement>('.handwritten-content')!;
    expect(content.textContent).toContain('some words https://www.twitch.tv/sentry/clip/AnExtremelyLongClipIdentifier and more');
    expect(content.textContent).not.toContain('\\u00a0');
    expect(content.querySelectorAll('[style*="white-space: pre"]')).toHaveLength(0);
  });

  it('shows a scribble immediately while sketch conversion is pending, without changing badge behavior',()=>{
    const emoteUrl='https://cdn.frankerfacez.com/emote/pending/2';
    const badgeUrl='https://static-cdn.jtvnw.net/badges/v1/pending/2';
    const withArt:ChatMessage={
      ...msg,
      parsedContent:[{type:'emote',src:emoteUrl,alt:'pending emote'}],
      badges:{subscriber:'1'},
    };
    const view=render(<ChatMessageItem
      message={withArt}
      badgesMap={{subscriber:{'1':badgeUrl}}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={30000}
      chatMode="vertical"
    />);
    expect(view.queryByAltText('pending emote')).toBeNull();
    expect(view.container.querySelector('[data-emote-conversion-scribble="pending emote"]')?.getAttribute('data-source')).toBe(emoteUrl);
    expect(view.getByAltText('subscriber').getAttribute('src')).toBe(badgeUrl);
  });

  it('renders the original immediately when sketchy emotes are disabled',()=>{
    const url='/ordinary.png';
    const view=render(<ChatMessageItem
      message={{...msg,parsedContent:[{type:'emote',src:url,alt:'ordinary emote'}]}}
      badgesMap={{}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:false,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0}
      chatMode="vertical"
    />);
    expect(view.getByAltText('ordinary emote').getAttribute('src')).toBe(url);
    expect(view.container.querySelector('[data-emote-conversion-scribble]')).toBeNull();
  });

  it('passes atlas timelines to normal and underlined emotes and animated badges',()=>{
    const url='/atlas.gif', badge='/badge-atlas.gif';
    const atlas={pages:[{dataUrl:'data:image/png;base64,shared',width:100,height:50}],
      frames:[{page:0,x:2,y:2,width:40,height:40},{page:0,x:48,y:2,width:40,height:40}]};
    const result={dataUrl:atlas.pages[0].dataUrl,atlas,frameDurations:[20,30],width:20,height:20};
    convertedImageFixtures.sources[url]=result;
    convertedImageFixtures.sources[badge]=result;
    try{
      const view=render(<ChatMessageItem message={{...msg,badges:{subscriber:'1'},parsedContent:[
        {type:'emote',src:url,alt:'Normal atlas'},
        {type:'emote',src:url,alt:'Underlined atlas',annotation:'custom-underline'},
      ]}} badgesMap={{subscriber:{'1':badge}}}
        renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true,animateScribble:false} as unknown as MessageRenderConfig}
        hideAfter={0} chatMode="vertical"/>);
      for(const label of ['Normal atlas','Underlined atlas','subscriber'])
        expect(view.getByAltText(label).getAttribute('data-atlas-count')).toBe('2');
    }finally{
      Reflect.deleteProperty(convertedImageFixtures.sources,url);
      Reflect.deleteProperty(convertedImageFixtures.sources,badge);
    }
  });

  it('uses a separate emote roughness setting and suppresses badge silhouette tracing',()=>{
    const badgeUrl='/badge.png';
    const emoteUrl='/emote.png';
    const sample={...msg,badges:{subscriber:'1'},parsedContent:[{type:'emote' as const,src:emoteUrl,alt:'emote'}]};
    const props={message:sample,badgesMap:{subscriber:{'1':badgeUrl}},hideAfter:0,chatMode:'vertical' as const};
    const view=render(<ChatMessageItem {...props}
      renderConfig={{...DEFAULT_SETTINGS,roughness:0.5,emoteRoughness:3.7,sketchyEmotes:true,sketchyBadges:true} as unknown as MessageRenderConfig}/>);
    expect(convertedImageFixtures.options.find(x=>x.urls.includes(emoteUrl))?.roughness).toBe(3.7);
    expect(convertedImageFixtures.options.find(x=>x.urls.includes(badgeUrl))?.outlineRegions).toBe(false);
    convertedImageFixtures.options=[];
    view.rerender(<ChatMessageItem {...props}
      renderConfig={{...DEFAULT_SETTINGS,roughness:4,emoteRoughness:0.8,sketchyEmotes:true,sketchyBadges:true} as unknown as MessageRenderConfig}/>);
    expect(convertedImageFixtures.options.find(x=>x.urls.includes(emoteUrl))?.roughness).toBe(0.8);
  });

  it('keeps rough-converted animated emotes on the SketchyEmote playback path when custom-underlined', () => {
    const url='/animated-underline.gif';
    const frames=['data:image/svg+xml,animated-frame-0','data:image/svg+xml,animated-frame-1'];
    convertedImageFixtures.sources={[url]:{dataUrl:frames[0],frames,frameDurations:[90,180],width:32,height:32}};
    const view=render(<ChatMessageItem message={{...msg,
      parsedContent:[{type:'emote',src:url,alt:'underlined animated',annotation:'custom-underline'}]}}
      badgesMap={{}} renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical" />);
    const img=view.getByAltText('underlined animated') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(frames[0]);
    expect(img.dataset.sketchFrame).toBe('false');
  });

  it('does not place a decorative shape over converted emote artwork',()=>{
    const emoteUrl='/sketched-static.png';
    const badgeUrl='/sketched-badge.png';
    const converted='data:image/svg+xml;base64,c2tldGNo';
    convertedImageFixtures.sources={
      [emoteUrl]:{dataUrl:converted,width:32,height:32},
      [badgeUrl]:{dataUrl:converted,width:18,height:18},
    };
    const view=render(<ChatMessageItem
      message={{...msg,parsedContent:[{type:'emote',src:emoteUrl,alt:'sketched emote'}],badges:{subscriber:'1'}}}
      badgesMap={{subscriber:{'1':badgeUrl}}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true,animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0}
      chatMode="vertical"
    />);
    const emote=view.getByAltText('sketched emote') as HTMLImageElement;
    const badge=view.getByAltText('subscriber') as HTMLImageElement;
    expect(emote.src).toContain('data:image/svg+xml');
    expect(emote.dataset.sketchFrame).toBe('false');
    expect(badge.dataset.sketchFrame).toBe('false');
  });

  it('requests intrinsic fitting for dimensionless overflow emotes and badges', () => {
    const url='/overflow.gif', badge='/overflow-badge.png';
    convertedImageFixtures.sources={[url]:{dataUrl:url,liveSketch:true},[badge]:{dataUrl:badge,liveSketch:true}};
    const view=render(<ChatMessageItem message={{...msg,badges:{subscriber:'1'},parsedContent:[
      {type:'emote',src:url,alt:'overflow'},
      {type:'emote',src:url,alt:'underlined overflow',annotation:'custom-underline',ffzEffects:8}
    ]}} badgesMap={{subscriber:{'1':badge}}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical" />);
    for(const alt of ['overflow','underlined overflow','subscriber']){
      expect((view.getByAltText(alt) as HTMLImageElement).dataset.fitSource).toBe('true');
    }
  });

  it('keeps wide animated emotes and badges proportional, with their live sketch styling enabled',()=>{
    const emoteUrl='/wide.gif', badgeUrl='/wide.webp';
    convertedImageFixtures.sources={
      [emoteUrl]:{dataUrl:emoteUrl,width:36,height:12,liveSketch:true},
      [badgeUrl]:{dataUrl:badgeUrl,width:90,height:30,liveSketch:true},
    };
    const withArt:ChatMessage={
      ...msg,
      parsedContent:[{type:'emote',src:emoteUrl,alt:'wide animated emote'}],
      badges:{subscriber:'1'},
    };
    const view=render(<ChatMessageItem message={withArt}
      badgesMap={{subscriber:{'1':badgeUrl}}}
      renderConfig={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true,
        animateScribble:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical"/>);
    const emote=view.getByAltText('wide animated emote') as HTMLImageElement;
    const badge=view.getByAltText('subscriber') as HTMLImageElement;
    expect([emote.width,emote.height]).toEqual([36,12]);
    expect([badge.width,badge.height]).toEqual([18,6]);
    expect(emote.dataset).toMatchObject({liveSketch:'true',sketchFrame:'false'});
    expect(badge.dataset).toMatchObject({liveSketch:'true',sketchFrame:'false'});
  });

  it('does not apply an infinite message bounce to emote-only posts, even with legacy saved settings', () => {
    const withEmotes: ChatMessage = {
      ...msg,
      isEmoteOnly: true,
      parsedContent: [{ type: 'emote', src: 'https://example.com/emote.webp', alt: 'emote' }],
    };
    const view = render(<ChatMessageItem
      message={withEmotes}
      badgesMap={{}}
      renderConfig={{
        ...DEFAULT_SETTINGS,
        animateScribble: true,
        boilIntensity: 0,
        entryAnimation: 'none',
        emoteOnlyBounce: true, // obsolete flag from users' saved settings
      } as unknown as MessageRenderConfig}
      hideAfter={0}
      chatMode="vertical"
    />);
    const element = view.container.querySelector('.chat-message');
    expect(element).not.toBeNull();
    const loopingScale = gsap.getTweensOf(element).filter(
      tween => tween.vars.repeat === -1 && tween.vars.scale != null
    );
    expect(loopingScale).toHaveLength(0);
  });

  it('renders Unicode emoji through the same emote conversion and respects the emote toggle', () => {
    const parsed = parseMessage('hello 😀❤️ 🇺🇸', null, {}, 'channel', []);
    const emoji = parsed.filter((node): node is Extract<ParsedMessageNode, {type:'emote'}> =>
      node.type === 'emote' && node.isUnicodeEmoji === true);
    expect(emoji).toHaveLength(3);
    for (const node of emoji) {
      convertedImageFixtures.sources[node.src] = {
        dataUrl: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V10Z"/></svg>'),
        width: 36, height: 36, liveSketch: false,
      };
    }
    const content: ChatMessage = {...msg, content:'hello 😀❤️ 🇺🇸', parsedContent:parsed};
    const enabled = {...DEFAULT_SETTINGS, sketchyEmotes:true, emoteRoughness:2.3, badgeRoughness:0.4};
    const view = render(<ChatMessageItem
      message={content} badgesMap={{}}
      renderConfig={enabled as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical" />);
    expect(view.getByAltText('😀').getAttribute('src')).toContain('data:image/svg+xml,');
    expect(view.getByAltText('❤️').getAttribute('src')).toContain('data:image/svg+xml,');
    expect(view.getByAltText('🇺🇸').getAttribute('src')).toContain('data:image/svg+xml,');
    const routed = convertedImageFixtures.options.find(option => emoji.every(node=>option.urls.includes(node.src)));
    expect(routed?.roughness).toBe(2.3);

    // No extra emoji setting; switching off emote sketching retains Unicode.
    view.rerender(<ChatMessageItem message={content} badgesMap={{}}
      renderConfig={{...enabled,sketchyEmotes:false} as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical" />);
    expect(view.queryByAltText('😀')).toBeNull();
    expect(view.queryByAltText('🇺🇸')).toBeNull();
    expect(view.container.textContent).toContain('😀');
    expect(view.container.textContent).toContain('🇺🇸');

    // An uncached SVG that cannot be read offline must not disappear as a
    // broken <img>; the original Unicode character is still visible.
    convertedImageFixtures.sources[emoji[0].src] = {
      dataUrl: emoji[0].src, width: 36, height: 36, liveSketch: true,
    };
    view.rerender(<ChatMessageItem message={content} badgesMap={{}}
      renderConfig={enabled as unknown as MessageRenderConfig}
      hideAfter={0} chatMode="vertical" />);
    expect(view.queryByAltText('😀')).toBeNull();
    expect(view.container.textContent).toContain('😀');
  });

  it('completes a forced retirement immediately with reduced motion, independent of the GSAP clock',()=>{
    vi.stubGlobal('matchMedia', () => ({matches:true,addListener:vi.fn(),removeListener:vi.fn()}));
    const exit=vi.fn(() => gsap.timeline({paused:true}));
    const previous=gsap.effects.sketchyExit;
    gsap.effects.sketchyExit=exit;
    const onExpire=vi.fn();
    try{
      render(<ChatMessageItem
        message={msg}
        badgesMap={{}}
        renderConfig={{...DEFAULT_SETTINGS,animateScribble:false} as unknown as MessageRenderConfig}
        onExpire={onExpire}
        retiring
        hideAfter={30000}
        chatMode="vertical"
      />);
      expect(onExpire).toHaveBeenCalledWith('message-a');
      expect(exit).not.toHaveBeenCalled();
    }finally{
      gsap.effects.sketchyExit=previous;
    }
  });

});