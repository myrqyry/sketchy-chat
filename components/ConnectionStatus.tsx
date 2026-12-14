import React, { useState, useEffect, useRef, memo } from 'react';
import rough from 'roughjs';

const CONNECTION_STATUS_HIDE_DELAY_MS = 3000;

const LATENCY_THRESHOLDS = {
  good: 100,
  moderate: 300
} as const;

const stateColors: Record<string, string> = {
  connected: 'bg-green-500 text-white',
  connecting: 'bg-yellow-500 text-black',
  disconnected: 'bg-orange-500 text-white',
  error: 'bg-red-500 text-white',
  idle: 'bg-gray-500 text-white',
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
  platform?: 'twitch'|'kick'|'youtube';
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
      fill: 'rgba(0,0,0,0.7)',
      fillStyle: 'hachure',
      seed,
    });
    svg.appendChild(border);
  }, [connected, connectionState, seed]);

  if (!visible) return null;

  const color = connected ? stateColors.connected : stateColors[connectionState || 'idle'] || 'bg-yellow-500 text-black';
  const label = connected ? stateLabels.connected : stateLabels[connectionState || 'idle'] || '⚠️ Not Connected';

  const latencyColor = latency !== undefined 
    ? latency < LATENCY_THRESHOLDS.good ? '#4ade80' : latency < LATENCY_THRESHOLDS.moderate ? '#facc15' : '#f87171'
    : undefined;

  return (
    <div ref={containerRef} data-connection-status className={`absolute top-4 left-4 z-50 max-w-[calc(100%-2rem)] px-4 py-2 font-bold text-xl transition-opacity transition-colors ${color}`}>
      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <div className="relative z-10">
        <span>{label} {platform === 'youtube' ? `YouTube ${channel}` : `${platform === 'kick' ? 'Kick ' : ''}#${channel}`}</span>
        {connected && (
          <>
            <span className="ml-2 opacity-70">({messageCount})</span>
            {latency !== undefined && (
              <span className="ml-2 opacity-70" style={{ color: latencyColor }}>
                {latency < LATENCY_THRESHOLDS.good ? '●' : latency < LATENCY_THRESHOLDS.moderate ? '◐' : '○'} {Math.round(latency)}ms
              </span>
            )}
            <div className="mt-1 text-xs font-black italic tracking-widest opacity-50">
              Ctrl+Shift+S: Disconnect • Ctrl+K: Clear
            </div>
          </>
        )}
      </div>
    </div>
  );
});
