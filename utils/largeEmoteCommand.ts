import type {ChatMessage,ParsedMessageNode} from '../types';
export type LargeEmoteNode=Extract<ParsedMessageNode,{type:'emote'}>;
export const LARGE_EMOTE_DURATION=6000;
export const LARGE_EMOTE_COOLDOWN=8000;
export interface LargeEmoteRequest {message:ChatMessage;emote:LargeEmoteNode}
export function readLargeEmoteCommand(message:ChatMessage):LargeEmoteNode|null {
  if(!/^\s*!bigemote\s+\S/i.test(message.content))return null;
  let prefix='',suffix='',emote:LargeEmoteNode|null=null;
  for(const node of message.parsedContent){
    if(node.type==='emote'){
      if(emote)return null;
      emote=node;
    }else if(node.type==='space'||node.type==='text'){
      const text=node.type==='space'?' ':node.content;
      if(emote)suffix+=text;else prefix+=text;
    }else return null;
  }
  return emote&&/^\s*!bigemote\s*$/i.test(prefix)&&!suffix.trim()?emote:null;
}
