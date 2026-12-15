import {describe,it,expect,afterEach} from 'vitest';
import {applyUrlOverrides,parseUrlParameters} from './urlParameters';
import {DEFAULT_SETTINGS} from '../components/SettingsPanel/constants';
describe('platform URL sources',()=>{
 afterEach(()=>{ history.replaceState({},'',location.pathname); });
 it('preserves TikTok channel dots in portable source URLs',()=>{
  history.replaceState({},'','/?platform=tiktok&channel=Ink.Paper');
  expect(parseUrlParameters()).toMatchObject({platform:'tiktok',channel:'ink.paper'});
  expect(applyUrlOverrides(DEFAULT_SETTINGS,parseUrlParameters())).toMatchObject({platform:'tiktok',channel:'ink.paper'});
 });
 it('parses Kick channel sources',()=>{
  history.replaceState({},'','/?platform=kick&channel=Some_Channel');
  expect(parseUrlParameters()).toMatchObject({platform:'kick',channel:'some_channel'});
 });
 it('parses YouTube video sources without putting credentials in the URL',()=>{
  history.replaceState({},'','/?platform=youtube&video=abc123XYZ_0');
  const params=parseUrlParameters();
  expect(params).toMatchObject({platform:'youtube',video:'abc123XYZ_0'});
  expect(applyUrlOverrides(DEFAULT_SETTINGS,params)).toMatchObject({platform:'youtube',youtubeVideoId:'abc123XYZ_0'});
 });
 it('keeps legacy channel-only OBS URLs on Twitch',()=>{
  history.replaceState({},'','/?channel=OldChannel');
  const applied=applyUrlOverrides({...DEFAULT_SETTINGS,platform:'kick'},parseUrlParameters());
  expect(applied).toMatchObject({platform:'twitch',channel:'oldchannel'});
 });

});
