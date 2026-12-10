export interface VerticalBand {top:number;height:number}

/** First fitting band; occupants need not have equal heights. */
export function findDanmakuLane(height:number,messageHeight:number,gap:number,occupied:readonly VerticalBand[]):number|null{
  if(messageHeight<=0||messageHeight>height)return null;
  let top=0;
  for(const band of [...occupied].sort((a,b)=>a.top-b.top)){
    if(top+messageHeight+gap<=band.top)return top;
    top=Math.max(top,band.top+band.height+gap);
  }
  return top+messageHeight<=height?top:null;
}

interface Flight {
  node:HTMLElement;
  done:()=>void;
  x:number;
  y:number;
  started:number|null;
  entered:boolean;
  exiting:boolean;
  effects:FlightEffects;
}
interface FlightEffects {onEnter?:()=>void;onExit?:()=>void}
interface Board {
  flights:Set<Flight>;
  frame:number|null;
  last:number|null;
  speed:number;
}
const boards=new WeakMap<HTMLElement,Board>();
const GAP=12;
const EDGE=4;

function position(flight:Flight){
  flight.node.style.setProperty('--danmaku-x',String(flight.x)+'px');
  flight.node.style.setProperty('--danmaku-y',String(flight.y)+'px');
  flight.node.style.setProperty('--danmaku-visibility','visible');
  flight.node.dataset.danmakuState='flying';
}

/** A single clock per actual chat viewport. All moving messages share a
 * velocity, so a following message cannot catch the one ahead of it.
 * Wait offscreen for enough measured vertical space at the entrance. */
export function startDanmaku(node:HTMLElement,speed:number,done:()=>void,effects:FlightEffects={}):()=>void{
  const parent=node.closest<HTMLElement>('.chat-message-viewport');
  if(parent===null)return ()=>{ /* Standalone artwork has no flight viewport. */ };
  const viewport:HTMLElement=parent;
  let board=boards.get(viewport);
  if(board===undefined){
    board={flights:new Set(),frame:null,last:null,speed:1};
    boards.set(viewport,board);
  }
  const state=board;
  state.speed=Number.isFinite(speed)?Math.max(.1,speed):1;
  const reduced=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flight:Flight={node,done,x:0,y:0,started:null,entered:false,exiting:false,effects};
  state.flights.add(flight);
  node.style.setProperty('--danmaku-visibility','hidden');
  node.dataset.danmakuState='waiting';
  function schedule(){
    if(state.frame===null&&state.flights.size>0)state.frame=requestAnimationFrame(tick);
  }
  function tick(now:number){
    state.frame=null;
    const dt=state.last===null?0:Math.max(0,(now-state.last)/1000);
    state.last=now;
    const width=viewport.clientWidth,height=viewport.clientHeight;
    if(width<=0||height<=0){schedule();return;}
    // Measure before writing any positions, including late-loading emotes.
    const measured=[...state.flights].map(item=>({item,w:item.node.offsetWidth,h:item.node.offsetHeight}));
    for(const {item,h} of measured)item.node.toggleAttribute('data-danmaku-clipped',h>=height-2*EDGE-1&&item.node.scrollHeight>h+2);
    const active:typeof measured=[];
    const completed:Flight[]=[];
    const velocity=Math.max(60,width/9)*state.speed;
    for(const entry of measured){
      const {item,w,h}=entry;
      if(item.started===null)continue;
      if(reduced){
        if(now-item.started>=9000/state.speed){completed.push(item);continue;}
        item.x=Math.max(EDGE,width-w-EDGE);
      }else item.x-=velocity*dt;
      if(item.x+w< -EDGE){completed.push(item);continue;}
      // Refit changed geometry without crossing another visible band.
      const blockers=active.filter(a=>a.item.x+a.w+GAP>item.x&&item.x+w+GAP>a.item.x)
        .map(a=>({top:a.item.y-EDGE,height:a.h}));
      const fits=item.y>=EDGE&&item.y+h<=height-EDGE&&blockers.every(b=>
        item.y-EDGE+h+GAP<=b.top||b.top+b.height+GAP<=item.y-EDGE);
      if(!fits){
        const y=findDanmakuLane(height-2*EDGE,h,GAP,blockers);
        if(y===null){item.started=null;item.node.style.setProperty('--danmaku-visibility','hidden');item.node.dataset.danmakuState='waiting';continue;}
        item.y=y+EDGE;
      }
      active.push(entry);
    }
    for(const item of completed)state.flights.delete(item);
    for(const entry of measured){
      const {item,w,h}=entry;
      if(item.started!==null||!state.flights.has(item)||w<=0||h<=0)continue;
      const blockers=active.filter(a=>reduced||a.item.x+a.w+GAP>width)
        .map(a=>({top:a.item.y-EDGE,height:a.h}));
      const y=findDanmakuLane(height-2*EDGE,h,GAP,blockers);
      if(y===null)continue;
      item.x=reduced?Math.max(EDGE,width-w-EDGE):width;
      item.y=y+EDGE;item.started=now;
      active.push(entry);
    }
    for(const {item,w} of active){
      position(item);
      if(!item.entered&&(reduced||item.x<width)){
        item.entered=true;item.effects.onEnter?.();
      }
      if(!reduced&&item.entered&&!item.exiting&&item.x<=0&&item.x+w>0){
        item.exiting=true;item.effects.onExit?.();
      }
    }
    for(const item of completed)item.done();
    if(state.flights.size===0)state.last=null;
    schedule();
  }
  schedule();
  return ()=>{
    state.flights.delete(flight);
    if(state.flights.size===0){
      if(state.frame!==null)cancelAnimationFrame(state.frame);
      state.frame=null;state.last=null;
      if(boards.get(viewport)===state)boards.delete(viewport);
    }
  };
}
