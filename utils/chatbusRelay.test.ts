import {describe,it,expect,vi} from 'vitest';
import {getLocalChatbusRelayStatus} from './chatbusRelay';

describe('local Chatbus relay capability',()=>{
  it('skips same-origin relay probes on static Pages',async()=>{
    vi.stubEnv('MODE','pages');
    try{
      const fetcher=vi.fn();
      await expect(getLocalChatbusRelayStatus(fetcher)).resolves.toEqual({available:false,protocol:1,platforms:[]});
      expect(fetcher).not.toHaveBeenCalled();
    }finally{vi.unstubAllEnvs();}
  });

  it('accepts the bounded same-origin status payload',async()=>{
    const fetcher=vi.fn(()=>Promise.resolve(new Response(JSON.stringify({available:true,protocol:1,platforms:['kick']}),{status:200})));
    await expect(getLocalChatbusRelayStatus(fetcher)).resolves.toEqual({available:true,protocol:1,platforms:['kick']});
    expect(fetcher).toHaveBeenCalledWith('/api/chatbus/status',expect.objectContaining({cache:'no-store'}));
  });

  it('fails closed when the local route is unavailable or malformed',async()=>{
    await expect(getLocalChatbusRelayStatus(()=>Promise.resolve(new Response('no',{status:404})))).resolves.toEqual({available:false,protocol:1,platforms:[]});
    await expect(getLocalChatbusRelayStatus(()=>Promise.resolve(new Response('{',{status:200})))).resolves.toEqual({available:false,protocol:1,platforms:[]});
  });
});
