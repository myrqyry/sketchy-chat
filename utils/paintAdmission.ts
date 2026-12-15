import type {ChatMessage,SevenTVPaint} from '../types';

export const PAINT_ADMISSION_MS = 750;
const MAX_PENDING = 256;
interface Pending {
  message: ChatMessage;
  ready: boolean;
  timer?: ReturnType<typeof setTimeout>;
  publish: (message: ChatMessage) => void;
}

/** Preserve arrival order without allowing slow cosmetic services to block chat.
 * A late result is useful to the provider cache, never to an admitted row. */
export function createPaintAdmissionQueue() {
  const pending = new Map<string,Pending>();
  const stop = (entry:Pending) => {
    if(entry.timer !== undefined) clearTimeout(entry.timer);
    entry.timer = undefined;
  };
  const drain = () => {
    for(const [id,entry] of pending) {
      if(!entry.ready) break;
      pending.delete(id);
      stop(entry);
      entry.publish(entry.message);
    }
  };
  const cancelWhere = (matches:(message:ChatMessage)=>boolean) => {
    for(const [id,entry] of pending) {
      if(!matches(entry.message)) continue;
      stop(entry);
      pending.delete(id);
    }
    drain();
  };
  return {
    enqueue(message:ChatMessage,lookup:(()=>Promise<SevenTVPaint|null>)|undefined,publish:Pending['publish']) {
      if(pending.has(message.id))return;
      if(pending.size>=MAX_PENDING) {
        const oldest=pending.values().next().value as Pending|undefined;
        if(oldest){oldest.ready=true;drain();}
      }
      const entry:Pending={message,ready:lookup===undefined,publish};
      pending.set(message.id,entry);
      if(lookup){
        const finish=(paint:SevenTVPaint|null)=>{
          if(pending.get(message.id)!==entry||entry.ready)return;
          stop(entry);
          if(paint)entry.message={...message,sevenTVPaint:paint};
          entry.ready=true;
          drain();
        };
        entry.timer=setTimeout(()=>finish(null),PAINT_ADMISSION_MS);
        try{void lookup().then(finish,()=>finish(null));}catch{finish(null);}
      }
      drain();
    },
    cancelWhere,
    clear(){for(const entry of pending.values())stop(entry);pending.clear();},
  };
}
