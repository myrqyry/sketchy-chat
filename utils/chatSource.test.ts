import {describe,it,expect} from 'vitest';
import {normalizeYouTubeVideoId,sourceTarget} from './chatSource';
describe('chat source targets',()=>{
 it('accepts YouTube ids and common live/watch URLs',()=>{
  expect(normalizeYouTubeVideoId('abc123XYZ_0')).toBe('abc123XYZ_0');
  expect(normalizeYouTubeVideoId('https://www.youtube.com/watch?v=abc123XYZ_0')).toBe('abc123XYZ_0');
  expect(normalizeYouTubeVideoId('https://youtube.com/live/abc123XYZ_0?si=x')).toBe('abc123XYZ_0');
  expect(normalizeYouTubeVideoId('https://youtu.be/abc123XYZ_0')).toBe('abc123XYZ_0');
 });
 it('preserves dotted TikTok names and accepts native LIVE URLs',()=>{
  expect(sourceTarget('tiktok','@Ink.Paper','')).toBe('ink.paper');
  expect(sourceTarget('tiktok','https://www.tiktok.com/@Ink.Paper/live','')).toBe('ink.paper');
  expect(sourceTarget('tiktok','https://evil.example/@ink/live','')).toBe('');
 });
 it('keeps Twitch/Kick names separate from YouTube targets',()=>{
  expect(sourceTarget('kick',' MyChannel ','')).toBe('mychannel');
  expect(sourceTarget('youtube','ignored','abc123XYZ_0')).toBe('abc123XYZ_0');
 });
});
