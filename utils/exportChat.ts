import { ChatMessage } from '../types';

export const exportChatHistory = (messages: ChatMessage[], format: 'json' | 'txt' | 'csv') => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `sketchy-chat-${timestamp}.${format}`;

  let content: string;
  let mimeType: string;

  const escapeCsv = (value: string): string => {
    // Spreadsheet importers may ignore leading whitespace or a BOM before a formula.
    if (/^[\s\u200B]*[=+\-@]/u.test(value)) {
      value = `'${value}`;
    }
    // Escape double quotes and wrap in quotes
    return `"${value.replace(/"/g, '""')}"`;
  };

  switch (format) {
    case 'json':
      content = JSON.stringify(messages, null, 2);
      mimeType = 'application/json';
      break;
    case 'csv':
      content = [
        'Username,Message,Timestamp',
        ...messages.map(m =>
          `${escapeCsv(m.username)},${escapeCsv(m.content)},"${new Date(m.timestamp).toISOString()}"`
        )
      ].join('\n');
      mimeType = 'text/csv';
      break;
    case 'txt':
    default:
      content = messages.map(m =>
        `[${new Date(m.timestamp).toLocaleTimeString()}] ${m.username}: ${m.content}`
      ).join('\n');
      mimeType = 'text/plain';
      break;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => { URL.revokeObjectURL(url); }, 100);
};
