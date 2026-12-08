import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Structural guard for an OBS-specific invariant, also checked in Chromium:
// chat is a non-scrollable canvas; settings remain independently scrollable.
describe('OBS overlay viewport', () => {
  const html = readFileSync('index.html', 'utf8');
  const styles = readFileSync('src/styles.css', 'utf8');
  const app = readFileSync('App.tsx', 'utf8');
  it('clips every live mode while anchoring newest bubbles to the bottom', () => {
    const live = html.match(/\.chat-board\.chat-board-live\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(live).toMatch(/overflow:\s*hidden/);
    expect(live).toMatch(/justify-content:\s*flex-end/);
    const horizontal = html.match(/\.chat-board\.chat-board-live\.chat-board-horizontal\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(horizontal).toMatch(/overflow:\s*hidden/);
    expect(app).not.toContain('scrollChatBoardToBottom');
    expect(app).not.toContain('Jump to latest chat message');
  });
  it('keeps the settings independently scrollable while the preview clips overflow', () => {
    expect(styles).toMatch(/\.chat-screen-editing \.chat-board\.chat-preview\s*\{[^}]*overflow-y:\s*hidden/s);
    expect(app).toContain('sketchy-settings-sidebar');
    expect(app).toContain('message-stack');
  });
});
