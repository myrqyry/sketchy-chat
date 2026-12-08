// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {isLoopbackHost,safeReturnTo} from './oauth-vite';
describe('local OAuth route boundaries',()=>{
 it('only accepts loopback hosts',()=>{
  expect(isLoopbackHost('127.0.0.1:3000')).toBe(true);
  expect(isLoopbackHost('localhost:3000')).toBe(true);
  expect(isLoopbackHost('[::1]:3000')).toBe(true);
  expect(isLoopbackHost('sketchy.example.com')).toBe(false);
 });
 it('keeps OAuth return targets same-origin and relative',()=>{
  expect(safeReturnTo('/?platform=youtube&video=abc')).toContain('platform=youtube');
  expect(safeReturnTo('https://evil.example/')).toBe('/?settings=true');
  expect(safeReturnTo('//evil.example/')).toBe('/?settings=true');
 });
});
