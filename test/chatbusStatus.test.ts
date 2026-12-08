import {describe,it,expect} from 'vitest';
import status from '../api/chatbus/status';
describe('hosted relay status',()=>{
  it('advertises no persistent websocket relay',async()=>{
    const response=status.fetch(new Request('https://sketchy-chat.vercel.app/api/chatbus/status'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({available:false,protocol:1,platforms:[]});
  });
});
