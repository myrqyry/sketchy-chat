import React, { useRef, type CSSProperties } from 'react';
import { useEventInk } from '../hooks/useEventInk';
import type { AppSettings, SystemEvent } from '../types';

export function hasEventArtwork(type: SystemEvent['type']): boolean {
  return type === 'sub' || type === 'resub' || type === 'raid' || type === 'subgift' || type === 'submysterygift';
}
const positiveCount = (value: number | undefined) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;

/** Irregular ink borders, hatching and drawn rules aligned to the paper.
 * These SVG layers sit behind the readable content, on the existing paper. */
function SurfaceInk({kind}: {kind:'ticket'|'gazette'|'envelope'|'letter'|'count'|'back-paper'|'flap'}) {
  const ink = kind === 'envelope' ? '#624630' : kind === 'count' || kind === 'back-paper' ? '#f8ecd2' : '#594737';
  return <svg data-event-ink={ink} className={'event-surface-ink event-surface-' + kind} viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
    <g data-event-ink-source style={{display:'none'}}>
      {kind === 'ticket' && <>
        <path d="M7 7 L390 5 L391 70 L382 86 L392 98 L390 173 L8 175 L9 99 L18 87 L8 73 Z" fill="none" stroke={ink} strokeWidth="1.9"/>
        <path d="M14 12 L385 11 L384 167 L15 170 Z" fill="none" stroke={ink} strokeWidth="1"/>
        <path d="M20 3L135 3L121 9L20 9Z M270 171L380 171L380 177L255 177Z" data-ink-hatch="true" fill={ink} stroke="none" opacity=".35"/>
      </>}
      {kind === 'gazette' && <>
        <path d="M4 6L393 3L395 171L356 175L323 171L278 177L239 173L195 176L145 172L103 176L60 173L5 177Z" fill="none" stroke={ink} strokeWidth="2"/>
        <path d="M8 3L108 3L84 9L8 9Z M310 173L390 167L390 177L314 178Z" data-ink-hatch="true" fill="#235c54" stroke="none" opacity=".45"/>
        <path d="M17 12L386 10 M18 166L384 168" fill="none" stroke={ink} strokeWidth="1"/>
      </>}
      {kind === 'envelope' && <>
        <path d="M4 4L396 4L396 175L4 175Z M4 49L200 119L396 49 M4 175L153 102 M396 175L247 102" fill="none" stroke={ink} strokeWidth="1.8"/>
        <path d="M8 72L31 82L8 116Z M374 83L394 68L394 119Z" data-ink-hatch="true" fill={ink} stroke="none" opacity=".35"/>
      </>}
      {kind === 'back-paper' && <>
        <path d="M5 4L395 6L394 176L4 175Z" fill="none" stroke={ink} strokeWidth="2.1" opacity=".65"/>
        <path d="M9 12L72 8L9 38Z M327 169L390 142L390 174Z" data-ink-hatch="true" fill={ink} stroke="none" opacity=".45"/>
      </>}
      {kind === 'flap' && <>
        <path d="M5 4L395 4L200 174Z" fill="none" stroke={ink} strokeWidth="2.4"/>
        <path d="M13 9L108 9L60 44Z M292 9L387 9L340 44Z" data-ink-hatch="true" fill={ink} stroke="none" opacity=".38"/>
      </>}
      {kind === 'letter' && <>
        <path d="M4 4L395 5L395 175L4 176Z" fill="none" stroke={ink} strokeWidth="1.4"/>
        <path d="M10 43L390 43 M10 68L390 68 M10 93L390 93 M10 118L390 118 M10 143L390 143" stroke="#6d9a83" strokeWidth=".7" opacity=".28" fill="none"/>
        <path d="M10 8L89 8L74 16L10 16Z" data-ink-hatch="true" fill="#b14e49" stroke="none" opacity=".35"/>
      </>}
      {kind === 'count' && <>
        <path d="M5 6L394 5L396 175L4 176Z" fill="none" stroke={ink} strokeWidth="2.8"/>
        <path d="M12 16L68 16L12 56Z M330 163L388 128L388 164Z" data-ink-hatch="true" fill={ink} stroke="none" opacity=".35"/>
      </>}
    </g><g data-event-ink-output/>
  </svg>;
}

function InkDoodle({kind}: {kind:'star'|'heart'}) {
  return <svg data-event-ink="#a73c30" className="event-ink-doodle" viewBox="0 0 44 26" aria-hidden="true">
    <g data-event-ink-source style={{display:'none'}}>
      {kind === 'star' ? <>
        <path d="M22 3L25 10L34 10L27 15L29 23L22 18L15 23L17 15L10 10L19 10Z" fill="none" stroke="#a73c30" strokeWidth="1.8"/>
        <path d="M4 5L8 7 M36 6L40 3 M35 19L40 22" fill="none" stroke="#a73c30" strokeWidth="1.5"/>
      </> : <>
        <path d="M22 22C16 17 8 12 9 7C11 1 18 3 22 9C26 2 34 2 35 8C36 13 28 19 22 22Z" fill="#b14e49" data-ink-hatch="true" stroke="#b14e49" strokeWidth="1.6"/>
        <path d="M4 9L1 6 M40 8L43 5 M36 20L41 23" fill="none" stroke="#b14e49" strokeWidth="1.5"/>
      </>}
    </g><g data-event-ink-output/>
  </svg>;
}

/** A hand-cut letterpress membership ticket. The seal is a separate ink
 * impression, not an animation or filter on the subscriber's name. */
function MembershipTicket({event}: {event: SystemEvent}) {
  const renewal = event.type === 'resub';
  const months = renewal ? positiveCount(event.streakMonths) ?? positiveCount(event.count) : undefined;
  return <div className="membership-ticket">
    <div className="membership-stock" aria-hidden="true"/><SurfaceInk kind="ticket"/>
    <div className="membership-inner">
      <div className="membership-masthead">
        <span>SKETCHY CHAT / MEMBERSHIP</span><span>{renewal ? 'RENEWAL' : 'NEW ISSUE'}</span>
      </div>
      <div className="membership-body">
        <div className="membership-copy">
          <span className="membership-kicker">{renewal ? 'Welcome back' : 'You’re in the club'}</span>
          <h2 className="event-person">{event.user}</h2>
          <p className="event-message">{event.message}</p>
          {months !== undefined && <span className="membership-months">{months} {months === 1 ? 'month' : 'months'}</span>}
        </div>
        <div className="membership-ticket-tab" data-ticket-perforation>
          <svg data-event-ink="#a73c30" data-membership-seal className="membership-seal" viewBox="0 0 108 108" aria-hidden="true"><g data-event-ink-source style={{display:"none"}}>
            <path d="M54 4 61 9 70 7 75 14 84 15 87 24 95 28 94 38 101 45 98 54 101 63 94 70 95 80 87 84 84 93 75 94 70 101 61 99 54 104 46 99 37 101 32 94 23 93 20 84 12 80 13 70 6 63 9 54 6 45 13 38 12 28 20 24 23 15 32 14 37 7 46 9Z" fill="#a73c30"/>
            <circle cx="54" cy="54" r="42" fill="none" stroke="#f6e9cf" strokeWidth="1.3" strokeDasharray="2 2.3"/>
            <circle cx="54" cy="54" r="31" fill="none" stroke="#f6e9cf" strokeWidth="1.5"/>
            <path d="M35 55 47 67 73 39 M31 38l4-4 M73 74l4-4" fill="none" stroke="#f6e9cf" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M50 17h8 M50 91h8 M17 50v8 M91 50v8" stroke="#f6e9cf" strokeWidth="2"/>
          </g><g data-event-ink-output/></svg>
          <span className="membership-ticket-tab-text">{renewal ? 'RENEWED' : 'ADMITTED'}</span>
          <svg data-event-ink="#5c4630" className="membership-registration" viewBox="0 0 74 12" aria-hidden="true"><g data-event-ink-source style={{display:"none"}}>
            <path d="M2 0v12 M5 0v12 M10 0v12 M12 0v12 M18 0v12 M23 0v12 M28 0v12 M30 0v12 M38 0v12 M43 0v12 M47 0v12 M54 0v12 M57 0v12 M64 0v12 M70 0v12" stroke="currentColor" strokeWidth="1.5"/>
          </g><g data-event-ink-output/></svg>
        </div>
      </div>
      <div className="membership-footer"><span>GOOD FOR ONE VERY GOOD COMMUNITY</span><InkDoodle kind="star"/></div>
    </div>
  </div>;
}

/** Raid arrival as an editorial cut-paper welcome poster, with the
 * arriving channel and the supplied audience count as the headline. */
function ArrivalPoster({event}: {event: SystemEvent}) {
  const count = positiveCount(event.count);
  return <div className="arrival-poster">
    <div className="arrival-paper arrival-paper-back" data-arrival-paper aria-hidden="true"><SurfaceInk kind="back-paper"/></div>
    <div className="arrival-paper arrival-paper-mid" data-arrival-paper aria-hidden="true"><SurfaceInk kind="back-paper"/></div>
    <div className="arrival-front"><SurfaceInk kind="gazette"/>
      <div className="arrival-masthead"><span>THE CHAT GAZETTE</span><span>EXTRA! EXTRA!</span></div>
      <svg data-event-ink="#302c27" className="arrival-pennants" data-arrival-pennants viewBox="0 0 260 32" aria-hidden="true"><g data-event-ink-source style={{display:"none"}}>
        <path d="M0 2Q130 37 260 2" fill="none" stroke="#302c27" strokeWidth="1.4"/>
        <path d="M12 5 28 9 17 24Z M70 17 86 19 76 32Z M128 21 145 20 136 32Z M187 16 202 13 199 28Z M235 8 250 4 248 22Z" fill="#d16c4e"/>
        <path d="M41 12 56 15 46 29Z M99 20 115 21 106 32Z M157 20 173 18 169 32Z M216 11 230 9 226 25Z" fill="#235c54"/>
      </g><g data-event-ink-output/></svg>
      <div className="arrival-body">
        <div className="arrival-copy">
          <span className="arrival-kicker">A raid rolls into town</span>
          <h2 className="event-person">{event.user}</h2>
          <p className="event-message">{event.message}</p>
        </div>
        {count !== undefined && <div className="arrival-count"><SurfaceInk kind="count"/>
          <span className="arrival-count-number">{count.toLocaleString('en-US')}</span>
          <span>{count === 1 ? 'viewer' : 'viewers'}</span>
          <svg data-event-ink="#f8ecd2" viewBox="0 0 96 30" aria-hidden="true"><g data-event-ink-source style={{display:"none"}}>
            <path d="M4 19Q36 10 87 14M6 25Q42 18 90 21M75 6l16 8-15 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </g><g data-event-ink-output/></svg>
        </div>}
      </div>
      <div className="arrival-footer"><span>MAKE SOME ROOM</span><span>WELCOME TO THE CHAT!</span></div>
    </div>
  </div>;
}

/** Postal stationery: the envelope opens, then a separate addressed
 * letter slides out. The sender is never inferred from the recipient. */
function GiftPost({event}: {event: SystemEvent}) {
  const community = event.type === 'submysterygift';
  const sender = community ? event.user : event.gifter;
  const recipient = community ? 'The community' : event.recipient ?? event.user;
  const count = positiveCount(event.count);
  return <div className="gift-post">
    <div className="gift-envelope" data-gift-envelope aria-hidden="true">
      <div className="gift-flap" data-gift-flap><SurfaceInk kind="flap"/></div>
      <div className="gift-envelope-pocket"/><SurfaceInk kind="envelope"/>
      <svg data-event-ink="#5d493d" className="gift-postmark" viewBox="0 0 150 50"><g data-event-ink-source style={{display:"none"}}>
        <circle cx="26" cy="25" r="21" fill="none" stroke="currentColor" strokeWidth="1.5"/>
        <circle cx="26" cy="25" r="17" fill="none" stroke="currentColor" strokeDasharray="2 2"/>
        <path d="M15 25l7 7 15-16 M48 13Q60 5 72 13T96 13T120 13T144 13 M48 23Q60 15 72 23T96 23T120 23T144 23 M48 33Q60 25 72 33T96 33T120 33T144 33" fill="none" stroke="currentColor" strokeWidth="1.6"/>
      </g><g data-event-ink-output/></svg>
      <span className="gift-envelope-label">SPECIAL DELIVERY / BY HAND</span>
    </div>
    <div className="gift-letter" data-gift-letter><SurfaceInk kind="letter"/>
      <div className="gift-letter-top">
        <span className="gift-letter-title">A little kindness</span>
        <svg data-event-ink="#3e504a" className="gift-stamp" viewBox="0 0 60 66" aria-hidden="true"><g data-event-ink-source style={{display:"none"}}>
          <path d="M4 2H56V64H4Z" fill="#f3ead8" stroke="#ad735b" strokeDasharray="1.4 3" strokeWidth="3"/>
          <rect x="9" y="8" width="42" height="50" fill="#b14e49"/>
          <path d="M17 32C9 22 23 16 30 27 37 16 51 22 43 32L30 45Z" fill="#f5d6ad"/>
          <path d="M14 13H46M14 51H46" stroke="#f5d6ad" strokeWidth="1"/>
          <path d="M6 49Q29 21 58 39M5 55Q30 27 58 45" stroke="#3e504a" opacity=".6" fill="none"/>
        </g><g data-event-ink-output/></svg>
      </div>
      <div className="gift-address">
        {(sender ?? "") !== "" && <div><span>FROM</span><strong>{sender}</strong></div>}
        <div><span>TO</span><h2 className="event-person">{recipient}</h2></div>
      </div>
      <p className="event-message">{event.message}</p>
      <div className="gift-letter-footer"><span>{count !== undefined ? count.toLocaleString('en-US') + (count === 1 ? ' gifted sub' : ' gifted subs') : 'A gifted membership'}</span><InkDoodle kind="heart"/></div>
    </div>
  </div>;
}

export function EventArtwork({event, settings}: {event: SystemEvent; settings: AppSettings}) {
  const root = useRef<HTMLDivElement>(null);
  useEventInk(root, event.id + ":" + event.type + ":" + String(positiveCount(event.count) ?? ""), settings);
  if (!hasEventArtwork(event.type)) return null;
  const speed = Number.isFinite(settings.animationSpeed) ? Math.max(.5, Math.min(2, settings.animationSpeed)) : 1;
  const style = {'--event-entry': String(Math.min(.85, .6 / speed)) + 's'} as CSSProperties;
  const raid = event.type === 'raid';
  const gift = event.type === 'subgift' || event.type === 'submysterygift';
  return <div ref={root} data-event-artwork={raid ? 'arrival' : gift ? 'gift-post' : 'membership'} data-event-motion={settings.animateScribble ? 'on' : 'off'}
    data-event-id={event.id} className="event-artwork" style={style} role="status">
    {raid ? <ArrivalPoster event={event}/> : gift ? <GiftPost event={event}/> : <MembershipTicket event={event}/>}
  </div>;
}
