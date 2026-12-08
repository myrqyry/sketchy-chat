import {beforeEach,describe,it,expect} from 'vitest';
import {DEFAULT_SETTINGS} from '../components/SettingsPanel/constants';
import {loadSettings} from './settingsStorage';

const save=(entryAnimation:string,exitAnimation:string)=>{ localStorage.setItem('scribble-settings-v2',JSON.stringify({version:2,entryAnimation,exitAnimation})); };

describe('legacy animation preset migration',()=>{
  beforeEach(()=>{ localStorage.clear(); });

  it.each([
    ['bouncy','paper-slide'],['smooth','paper-slide'],['chaotic','wobble'],['wave','wobble'],
    ['glitch','paper-slide'],['pop','stamp'],['morph','stamp'],['pulse','stamp'],
    ['swing','wobble'],['flip','fold'],['zoom','stamp'],
  ])('migrates removed entry %s to %s',(legacy,expected)=>{
    save(legacy,'fade');expect(loadSettings(DEFAULT_SETTINGS).entryAnimation).toBe(expected);
  });

  it.each([
    ['burn','wipe'],['explode','crumple'],['dissolve','fade'],['shrink','crumple'],
    ['swirl','float'],['implosion','crumple'],
  ])('migrates removed exit %s to %s',(legacy,expected)=>{
    save('handwritten',legacy);expect(loadSettings(DEFAULT_SETTINGS).exitAnimation).toBe(expected);
  });
});
