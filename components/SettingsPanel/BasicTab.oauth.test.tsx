import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';

const getYouTubeLocalOAuthStatus=vi.hoisted(()=>vi.fn());
const beginYouTubeLocalOAuth=vi.hoisted(()=>vi.fn());
const disconnectYouTubeLocalOAuth=vi.hoisted(()=>vi.fn());
vi.mock('../../utils/localOAuth',()=>({
 getYouTubeLocalOAuthStatus,beginYouTubeLocalOAuth,disconnectYouTubeLocalOAuth,
}));

import {BasicTab} from './BasicTab';
import {DEFAULT_SETTINGS} from './constants';

describe('YouTube local OAuth controls',()=>{
 beforeEach(()=>{
  vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
  beginYouTubeLocalOAuth.mockResolvedValue(undefined);
  disconnectYouTubeLocalOAuth.mockResolvedValue(undefined);
 });
 afterEach(()=>{vi.clearAllMocks();vi.unstubAllGlobals();});
 it('offers Chatbus OAuth sign-in when the loopback host is configured',async()=>{
  getYouTubeLocalOAuthStatus.mockResolvedValue({available:true,configured:true,connected:false});
  render(<BasicTab settings={{...DEFAULT_SETTINGS,platform:'youtube',youtubeVideoId:'abc123XYZ_0'}} setSettings={vi.fn()} connected={false}/>);
  const button=await screen.findByRole('button',{name:/sign in to youtube/i});
  fireEvent.click(button);
  await waitFor(()=>{ expect(beginYouTubeLocalOAuth).toHaveBeenCalledWith(expect.stringContaining('platform=youtube')); });
  expect(beginYouTubeLocalOAuth.mock.calls[0][0]).toContain('video=abc123XYZ_0');
 });
 it('offers sign-out for an existing local OAuth account',async()=>{
  getYouTubeLocalOAuthStatus
   .mockResolvedValueOnce({available:true,configured:true,connected:true})
   .mockResolvedValue({available:true,configured:true,connected:false});
  const onDisconnect=vi.fn().mockResolvedValue(undefined);
  render(<BasicTab settings={{...DEFAULT_SETTINGS,platform:'youtube',youtubeVideoId:'abc123XYZ_0'}} setSettings={vi.fn()} connected={true} onDisconnect={onDisconnect}/>);
  const button=await screen.findByRole('button',{name:/sign out youtube/i});
  fireEvent.click(button);
  await waitFor(()=>{ expect(disconnectYouTubeLocalOAuth).toHaveBeenCalledTimes(1); });
  expect(onDisconnect).toHaveBeenCalledTimes(1);
 });
});
