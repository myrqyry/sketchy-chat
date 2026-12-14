import { render, cleanup, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './SettingsPanel/constants';
import { EventArtwork } from './EventArtwork';
import type { SystemEvent } from '../types';

const subscription: SystemEvent = {id:'sub-1', type:'sub', user:'PaperMoon', message:'First subscription!'};
const raid: SystemEvent = {id:'raid-1', type:'raid', user:'Inkling', message:'Bringing the crew', count:24};
afterEach(cleanup);

describe('bespoke event artwork', () => {
  it('gives a new subscription a membership ticket and an actual ink seal', () => {
    const view = render(<EventArtwork event={subscription} settings={DEFAULT_SETTINGS}/>);
    const card = view.container.querySelector('[data-event-artwork="membership"]');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText('PaperMoon')).toBeTruthy();
    expect(within(card as HTMLElement).getByText('First subscription!')).toBeTruthy();
    expect(card?.querySelector('[data-membership-seal] path')).not.toBeNull();
    expect(card?.querySelector('[data-ticket-perforation]')).not.toBeNull();
    expect(card?.textContent).not.toContain('month');
  });

  it('prints only supplied renewal months on the ticket', () => {
    const view = render(<EventArtwork event={{...subscription, type:'resub', streakMonths:12}} settings={DEFAULT_SETTINGS}/>);
    expect(view.getByText('12 months')).toBeTruthy();
    view.rerender(<EventArtwork event={{...subscription, type:'resub'}} settings={DEFAULT_SETTINGS}/>);
    expect(view.queryByText('12 months')).toBeNull();
  });

  it('uses a completely different layered arrival poster for raids with actual viewer count', () => {
    const view = render(<EventArtwork event={raid} settings={DEFAULT_SETTINGS}/>);
    const card = view.container.querySelector('[data-event-artwork="arrival"]');
    expect(card?.querySelectorAll('[data-arrival-paper]').length).toBe(2);
    expect(card?.querySelector('[data-arrival-pennants] path')).not.toBeNull();
    expect(view.getByText('24')).toBeTruthy();
    expect(view.getByText('viewers')).toBeTruthy();
    expect(view.getByText('Inkling')).toBeTruthy();
    view.rerender(<EventArtwork event={{...raid, count:undefined}} settings={DEFAULT_SETTINGS}/>);
    expect(view.queryByText('24')).toBeNull();
    expect(view.queryByText('viewers')).toBeNull();
    expect(view.container.querySelector('[data-membership-seal]')).toBeNull();
  });

  it('addresses a gift letter to the recipient and credits the actual giver', () => {
    const gift: SystemEvent = {id:'gift-1', type:'subgift', user:'Recipient', recipient:'Recipient', gifter:'Inkling', message:'A gift for you!', count:1};
    const view = render(<EventArtwork event={gift} settings={DEFAULT_SETTINGS}/>);
    const card = view.container.querySelector('[data-event-artwork="gift-post"]');
    expect(card?.querySelector('[data-gift-envelope]')).not.toBeNull();
    expect(card?.querySelector('[data-gift-flap]')).not.toBeNull();
    expect(view.getByText('Inkling')).toBeTruthy();
    expect(view.getByText('Recipient')).toBeTruthy();
    expect(view.getByText('A gift for you!')).toBeTruthy();
    view.rerender(<EventArtwork event={{...gift,gifter:undefined}} settings={DEFAULT_SETTINGS}/>);
    expect(view.queryByText('Inkling')).toBeNull();
    expect(view.getByText('Recipient')).toBeTruthy();
  });

  it('addresses community gifts collectively, using the actual total instead of fabricated recipients', () => {
    const gift: SystemEvent = {id:'gift-2', type:'submysterygift', user:'Inkling', message:'For the community!', count:25};
    const view = render(<EventArtwork event={gift} settings={DEFAULT_SETTINGS}/>);
    expect(view.getByText('Inkling')).toBeTruthy();
    expect(view.getByText('The community')).toBeTruthy();
    expect(view.getByText('25 gifted subs')).toBeTruthy();
    view.rerender(<EventArtwork event={{...gift,count:undefined}} settings={DEFAULT_SETTINGS}/>);
    expect(view.queryByText('25 gifted subs')).toBeNull();
  });

  it('does not claim to have bespoke artwork for unfinished event types', () => {
    const view = render(<EventArtwork event={{...raid,type:'bits'}} settings={DEFAULT_SETTINGS}/>);
    expect(view.container.childElementCount).toBe(0);
  });

  it('honors disabled animation without removing artwork', () => {
    const view = render(<EventArtwork event={subscription} settings={{...DEFAULT_SETTINGS,animateScribble:false}}/>);
    expect(view.container.querySelector('[data-event-artwork][data-event-motion="off"]')).not.toBeNull();
  });
});
