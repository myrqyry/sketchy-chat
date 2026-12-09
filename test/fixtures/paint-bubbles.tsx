import '../../src/styles.css';
import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import ChatMessageItem from '../../components/ChatMessageItem';
import {DEFAULT_SETTINGS} from '../../components/SettingsPanel/constants';
import type {ChatMessage,SevenTVPaint} from '../../types';

const paint:SevenTVPaint={layers:[
  {color:'#ff0055',opacity:1},
  {backgroundImage:'linear-gradient(90deg, #ff0055 0%, #ff0055 25%, #00ccff 75%, #00ccff 100%)',opacity:1},
]};
const replacement:SevenTVPaint={layers:[{color:'#00dd66',opacity:1}]};
const config={...DEFAULT_SETTINGS,userColorMessageBoxes:true,sevenTVPaintsEnabled:true,
  animateScribble:false,fillStyle:'solid' as const,strokeLineDash:[],strokeWidth:3,
  entryAnimation:'none' as const,exitAnimation:'none' as const,
  messageShape:'rounded' as const,shadowEnabled:false,doodleEnabled:false,
  messageTailEnabled:false,maxWidth:320,sketchyEmotes:false,sketchyBadges:false};
function Fixture(){
  const [updated,setUpdated]=useState(false);
  const [paints,setPaints]=useState(true);
  return <main style={{background:'#eeeeee',color:'#111',padding:24,display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:24}}>
    <div style={{gridColumn:'1 / -1'}}><button onClick={()=>{setUpdated(true);}}>Replace paint</button> · <button onClick={()=>{setPaints(false);}}>Disable paint</button></div>
    {(['vertical','danmaku'] as const).flatMap(mode=>[true,false].map(painted=>{
      const label=mode+(painted?' painted':' user color');
      const message:ChatMessage={id:label,username:'Ink Tester',color:'#ef512a',content:'A little hand-drawn color.',message:'A little hand-drawn color.',
        parsedContent:[{type:'text',content:'A little hand-drawn color.'}],badges:null,timestamp:0,
        sevenTVPaint:painted?(updated?replacement:paint):undefined};
      return <section key={label} data-proof={label} style={{minHeight:150,position:'relative',padding:12,background:'#eeeeee'}}>
        <p style={{marginBottom:12}}>{label}</p>
        <ChatMessageItem message={message} badgesMap={{}} renderConfig={{...config,sevenTVPaintsEnabled:paints}}
          hideAfter={0} chatMode={mode} preview/>
      </section>;
    }))}
  </main>;
}
const root=document.getElementById('root');
if(root===null)throw new Error('Missing root');
createRoot(root).render(<Fixture/>);
