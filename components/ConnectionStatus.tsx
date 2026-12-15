import React, { useState, useEffect, useRef, memo } from 'react';
import rough from 'roughjs';

const CONNECTION_STATUS_HIDE_DELAY_MS = 3000;

const LATENCY_THRESHOLDS = {
  good: 100,
  moderate: 300
} as const;

const stateColors: Record<string, string> = {
  connected: 'bg-[#173d2d] text-white',
  connecting: 'bg-[#473713] text-white',
  disconnected: 'bg-[#492b18] text-white',
  error: 'bg-[#521f26] text-white',
  idle: 'bg-[#29313c] text-white',
};

const stateLabels: Record<string, string> = {
  connected: '✓ Connected',
  connecting: '⟳ Connecting…',
  disconnected: '⚡ Disconnected — reconnecting',
  error: '✗ Connection error',
  idle: '○ Idle',
};

export const ConnectionStatus = memo<{
  connected: boolean;
  channel: string;
  platform?: 'twitch'|'kick'|'youtube'|'tiktok';
  messageCount: number;
  connectionState?: string;
  latency?: number;
}>(({ connected, channel, platform='twitch', messageCount, connectionState, latency }) => {
  const [visible, setVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);

  useEffect(() => {
    if (connected) {
      const timer = setTimeout(() => { setVisible(false); }, CONNECTION_STATUS_HIDE_DELAY_MS);
      return () => { clearTimeout(timer); };
    } else {
      setVisible(true);
    }
  }, [connected]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;
    const svg = svgRef.current;
    const { width, height } = containerRef.current.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
    svg.innerHTML = '';
    const rc = rough.svg(svg);
    const stroke = connected
      ? '#4ade80'
      : connectionState === 'error'
        ? '#f87171'
        : '#facc15';
    const border = rc.rectangle(2, 2, width - 4, height - 4, {
      roughness: connected ? 1.3 : 2,
      stroke,
      strokeWidth: 2,
      fill: 'transparent',
      fillStyle: 'hachure',
      seed,
    });
    svg.appendChild(border);
  }, [connected, connectionState, seed]);

  if (!visible) return null;

  const color = connected ? stateColors.connected : stateColors[connectionState || 'idle'] || 'bg-[#473713] text-white';
  const label = connected ? stateLabels.connected : stateLabels[connectionState || 'idle'] || '⚠️ Not Connected';

  const latencyColor = latency !== undefined 
    ? latency < LATENCY_THRESHOLDS.good ? '#4ade80' : latency < LATENCY_THRESHOLDS.moderate ? '#facc15' : '#f87171'
    : undefined;

  return (
    <div ref={containerRef} data-connection-status className={`absolute top-4 left-4 z-50 max-w-[calc(100%-2rem)] px-3 py-2 font-bold text-sm sm:text-base break-words rounded-md transition-opacity transition-colors ${color}`}>
      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <div className="relative z-10">
        <span>{label} {platform === 'youtube' ? `YouTube ${channel}` : platform === 'tiktok' ? `TikTok @${channel}` : `${platform === 'kick' ? 'Kick ' : ''}#${channel}`}</span>
        {connected && (
          <>
            <span className="ml-2">({messageCount})</span>
            {latency !== undefined && (
              <span className="ml-2" style={{ color: latencyColor }}>
                {latency < LATENCY_THRESHOLDS.good ? '●' : latency < LATENCY_THRESHOLDS.moderate ? '◐' : '○'} {Math.round(latency)}ms
              </span>
            )}
            <div className="mt-1 text-xs font-semibold leading-snug">
              Ctrl+Shift+S: Disconnect • Ctrl+K: Clear
            </div>
          </>
        )}
      </div>
    </div>
  );
});
