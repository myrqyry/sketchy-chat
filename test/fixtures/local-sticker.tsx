import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LocalStickerPanel } from '../../components/SettingsPanel/LocalStickerPanel';
import { DEFAULT_SETTINGS } from '../../components/SettingsPanel/constants';
import { buildChatMessage } from '../../utils/buildChatMessage';
import { loadSettings, saveSettings } from '../../utils/settingsStorage';
import ChatMessageItem from '../../components/ChatMessageItem';
import type { MessageRenderConfig } from '../../types';

function Fixture(){
  const [settings,setSettings]=useState(()=>loadSettings(DEFAULT_SETTINGS));
  const [message,setMessage]=useState(()=>buildChatMessage({username:'viewer'},'hello :ink: there',settings,{}));
  return <>
    <LocalStickerPanel settings={settings} setSettings={setSettings}/>
    <button onClick={()=>{saveSettings(settings);setMessage(buildChatMessage({username:'viewer'},'hello :ink: there',settings,{}));}}>Apply fixture</button>
    <div id="message"><ChatMessageItem message={message} badgesMap={{}} hideAfter={0} renderConfig={{...settings,sketchyEmotes:true,animateScribble:false} as unknown as MessageRenderConfig}/></div>
  </>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
