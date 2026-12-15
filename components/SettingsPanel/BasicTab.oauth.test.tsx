import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';

const getLocalChatbusRelayStatus=vi.hoisted(()=>vi.fn());
vi.mock('../../utils/chatbusRelay',()=>({getLocalChatbusRelayStatus}));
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
  vi.stubEnv('VITE_YOUTUBE_API_KEY','');
  getLocalChatbusRelayStatus.mockResolvedValue({available:false,platforms:[],protocol:1});
  beginYouTubeLocalOAuth.mockResolvedValue(undefined);
  disconnectYouTubeLocalOAuth.mockResolvedValue(undefined);
 });
 afterEach(()=>{vi.clearAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();});
 it('offers Chatbus OAuth sign-in when the loopback host is configured',async()=>{
  getYouTubeLocalOAuthStatus.mockResolvedValue({available:true,configured:true,connected:false});
  render(<BasicTab settings={{...DEFAULT_SETTINGS,platform:'youtube',youtubeVideoId:'abc123XYZ_0'}} setSettings={vi.fn()} connected={false}/>);
  const button=await screen.findByRole('button',{name:/sign in to youtube/i});
  fireEvent.click(button);
  await waitFor(()=>{ expect(beginYouTubeLocalOAuth).toHaveBeenCalledWith(expect.stringContaining('platform=youtube')); });
  expect(beginYouTubeLocalOAuth.mock.calls[0][0]).toContain('video=abc123XYZ_0');
 });
 it('hides OAuth entirely in Chatterino-only mode and restores the existing account on switching back',async()=>{
  getYouTubeLocalOAuthStatus.mockResolvedValue({available:true,configured:true,connected:true});
  const settings={...DEFAULT_SETTINGS,platform:'youtube' as const,youtubeVideoId:'abc123XYZ_0',chatProvider:'chatterino' as const};
  const setSettings=vi.fn();
  const view=render(<BasicTab settings={settings} setSettings={setSettings} connected={false}/>);
  await waitFor(()=>expect(screen.getByText(/Native sharing is available|Native chat requires/)).not.toBeNull());
  expect(screen.queryByRole('button',{name:/sign (in to|out) youtube/i})).toBeNull();
  expect(getYouTubeLocalOAuthStatus).not.toHaveBeenCalled();
  view.rerender(<BasicTab settings={{...settings,chatProvider:'chatbus'}} setSettings={setSettings} connected={false}/>);
  expect(await screen.findByRole('button',{name:/sign out youtube/i})).not.toBeNull();
  expect(screen.queryByText(/Native sharing is available|Native chat requires/)).toBeNull();
  view.rerender(<BasicTab settings={settings} setSettings={setSettings} connected={false}/>);
  expect(screen.queryByRole('button',{name:/sign out youtube/i})).toBeNull();
  expect(disconnectYouTubeLocalOAuth).not.toHaveBeenCalled();
  expect(setSettings).not.toHaveBeenCalled();
 });
 it('suppresses local OAuth when an official API key is already selected by the actual transport',async()=>{
  vi.stubEnv('VITE_YOUTUBE_API_KEY','fixture-key');
  getYouTubeLocalOAuthStatus.mockResolvedValue({available:true,configured:true,connected:true});
  render(<BasicTab settings={{...DEFAULT_SETTINGS,platform:'youtube',youtubeVideoId:'abc123XYZ_0',chatProvider:'chatbus'}} setSettings={vi.fn()} connected={false}/>);
  expect(await screen.findByText(/configured YouTube API key/i)).not.toBeNull();
  expect(screen.queryByRole('button',{name:/sign out youtube/i})).toBeNull();
  expect(getYouTubeLocalOAuthStatus).not.toHaveBeenCalled();
 });
 it('shows only the exact configured Streamer.bot route, and hides it in native-only mode',async()=>{
  getLocalChatbusRelayStatus.mockResolvedValue({available:true,platforms:['youtube','tiktok'],protocol:1,streamerbotRoom:{platform:'youtube',target:'abc123XYZ_0'}});
  getYouTubeLocalOAuthStatus.mockResolvedValue({available:true,configured:true,connected:false});
  const settings={...DEFAULT_SETTINGS,platform:'youtube' as const,youtubeVideoId:'abc123XYZ_0',chatProvider:'auto' as const};
  const props={setSettings:vi.fn(),connected:false};
  const view=render(<BasicTab settings={settings} {...props}/>);
  expect(await screen.findByText(/Local Streamer.bot feed configured/)).not.toBeNull();
  expect(getYouTubeLocalOAuthStatus).not.toHaveBeenCalled();
  expect(screen.queryByText(/Native sharing is available|Native chat requires/)).toBeNull();
  view.rerender(<BasicTab settings={{...settings,chatProvider:'chatterino'}} {...props}/>);
  expect(screen.queryByText(/Local Streamer.bot feed configured/)).toBeNull();
  expect(screen.queryByRole('button',{name:/sign in to youtube/i})).toBeNull();
  view.rerender(<BasicTab settings={{...settings,youtubeVideoId:'different01'}} {...props}/>);
  expect(await screen.findByRole('button',{name:/sign in to youtube/i})).not.toBeNull();
 });
 it('hides TikTok direct-host guidance for native-only and retains rendering controls',async()=>{
  getLocalChatbusRelayStatus.mockResolvedValue({available:true,platforms:['tiktok'],protocol:1});
  const settings={...DEFAULT_SETTINGS,platform:'tiktok' as const,channel:'ink.paper',chatProvider:'chatbus' as const};
  const props={setSettings:vi.fn(),connected:false};
  const view=render(<BasicTab settings={settings} {...props}/>);
  expect(await screen.findByText(/TikTok LIVE uses the local Chatbus host/)).not.toBeNull();
  view.rerender(<BasicTab settings={{...settings,chatProvider:'chatterino'}} {...props}/>);
  expect(screen.queryByText(/TikTok LIVE uses the local Chatbus host|TikTok LIVE requires the local Sketchy Chat host/)).toBeNull();
  expect(screen.getByText('Sketchy Emotes')).not.toBeNull();
  expect(screen.getByText('7TV Paints')).not.toBeNull();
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
