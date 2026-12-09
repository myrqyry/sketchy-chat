import {getLocalChatbusRelayStatus as probe} from '@myrqyry/chatbus/relay';
import type {LocalChatbusRelayStatus} from '@myrqyry/chatbus/relay';

export function getLocalChatbusRelayStatus(fetcher?:typeof fetch,signal?:AbortSignal):Promise<LocalChatbusRelayStatus>{
  if(import.meta.env.MODE==='pages'){
    if(signal?.aborted)return Promise.reject(new DOMException('The operation was aborted.','AbortError'));
    return Promise.resolve({available:false,protocol:1,platforms:[]});
  }
  return probe(fetcher,signal);
}
export type {LocalChatbusRelayStatus} from '@myrqyry/chatbus/relay';
