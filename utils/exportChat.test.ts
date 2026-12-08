import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../types';
import { exportChatHistory } from './exportChat';

const exportCsv = async (username: string, content: string): Promise<string> => {
  let savedBlob: Blob | undefined;
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn((blob: Blob) => {
      savedBlob = blob;
      return 'blob:sketchy-chat-test';
    }),
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  exportChatHistory([{
    username,
    content,
    timestamp: 0,
  } as ChatMessage], 'csv');

  expect(savedBlob).toBeDefined();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Expected a text export'));
    };
    reader.onerror = () => { reject(reader.error ?? new Error('Failed to read export')); };
    reader.readAsText(savedBlob!);
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CSV chat export', () => {
  it.each([
    ['=1+2', "'=1+2"],
    ['  =1+2', "'  =1+2"],
    ['\t@SUM(1,2)', "'\t@SUM(1,2)"],
    ['\r\n+1+2', "'\r\n+1+2"],
    ['\uFEFF-HYPERLINK(1)', "'\uFEFF-HYPERLINK(1)"],
  ])('neutralizes formula-like chat cells (%j)', async (payload, safe) => {
    const csv = await exportCsv(payload, payload);
    expect(csv).toContain(`"${safe}","${safe}"`);
  });

  it('preserves ordinary whitespace and quote escaping', async () => {
    const csv = await exportCsv('  ordinary', 'hi, "chat" + you');
    expect(csv).toContain('"  ordinary","hi, ""chat"" + you"');
  });
});
