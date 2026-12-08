/**
 * Performance Stats Overlay
 * FPS counter, render time metrics, memory usage
 * Based on moonscreens/intro-example frame budgeting system
 */

import React, { useState, useEffect, useRef, useMemo, memo } from 'react';
import gsap from 'gsap';
import rough from 'roughjs';

export interface PerformanceMetrics {
  fps: number;
  renderTime: number;
  memoryUsed: number;
  memoryTotal: number;
  frameBudget: number;
  droppedFrames: number;
}

interface Props {
  enabled?: boolean;
  className?: string;
}

export const PerformanceStats: React.FC<Props> = memo(({ enabled = true, className = '' }) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    fps: 0,
    renderTime: 0,
    memoryUsed: 0,
    memoryTotal: 0,
    frameBudget: 16.67,
    droppedFrames: 0,
  });
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);

  const frameCountRef = useRef(0);
  const lastUpdateRef = useRef(0);
  const frameTimingsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!enabled) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let lastFrameTime = performance.now();

    const measureFrame = (timestamp: number) => {
      frameCountRef.current += 1;

      // Calculate individual frame time
      const frameTime = timestamp - lastFrameTime;
      lastFrameTime = timestamp;

      frameTimingsRef.current.push(frameTime);
      if (frameTimingsRef.current.length > 60) {
        frameTimingsRef.current.shift();
      }

      // Update every second
      if (timestamp - lastUpdateRef.current >= 1000) {
        const elapsed = timestamp - lastUpdateRef.current;
        const fps = Math.round((frameCountRef.current * 1000) / elapsed);

        const avgFrameTime = frameTimingsRef.current.reduce((a, b) => a + b, 0) / frameTimingsRef.current.length;
        const droppedFrames = frameTimingsRef.current.filter(t => t > 16.67 * 1.5).length;

        let memoryUsed = 0;
        let memoryTotal = 0;

        // Chrome memory API
        const memory: unknown = 'memory' in performance ? performance.memory : undefined;
        if (typeof memory === 'object' && memory !== null
          && 'usedJSHeapSize' in memory && typeof memory.usedJSHeapSize === 'number'
          && 'totalJSHeapSize' in memory && typeof memory.totalJSHeapSize === 'number') {
          memoryUsed = Math.round(memory.usedJSHeapSize / 1024 / 1024);
          memoryTotal = Math.round(memory.totalJSHeapSize / 1024 / 1024);
        }

        setMetrics({
          fps,
          renderTime: Math.round(avgFrameTime * 100) / 100,
          memoryUsed,
          memoryTotal,
          frameBudget: 16.67,
          droppedFrames,
        });

        frameCountRef.current = 0;
        lastUpdateRef.current = timestamp;
      }

      rafRef.current = requestAnimationFrame(measureFrame);
    };

    rafRef.current = requestAnimationFrame(measureFrame);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled]);

  const fpsColor = useMemo(() => {
    if (metrics.fps >= 55) return 'text-green-400';
    if (metrics.fps >= 45) return 'text-yellow-400';
    return 'text-red-400';
  }, [metrics.fps]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;
    const svg = svgRef.current;
    const { width, height } = containerRef.current.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
    svg.innerHTML = '';
    const rc = rough.svg(svg);
    const stroke = metrics.fps >= 55 ? '#4ade80' : metrics.fps >= 45 ? '#facc15' : '#f87171';
    const border = rc.rectangle(2, 2, width - 4, height - 4, {
      roughness: 1.5,
      stroke,
      strokeWidth: 1.4,
      fill: 'rgba(0,0,0,0.7)',
      fillStyle: 'hachure',
      seed,
    });
    svg.appendChild(border);
  }, [metrics.fps, seed]);

  if (!enabled) return null;

  return (
    <div ref={containerRef} className={`fixed top-4 left-4 z-50 font-mono text-[10px] p-2 text-white relative ${className}`}>
      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <div className="relative z-10 flex flex-col gap-1">
        <div className="flex justify-between gap-4">
          <span className="opacity-70">FPS:</span>
          <span className={`${fpsColor} font-bold min-w-[40px] text-right`}>{metrics.fps}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="opacity-70">Frame:</span>
          <span className="text-blue-300 min-w-[40px] text-right">{metrics.renderTime}ms</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="opacity-70">Dropped:</span>
          <span className={metrics.droppedFrames > 0 ? 'text-orange-400' : 'text-white/70'}>{metrics.droppedFrames}/s</span>
        </div>
        {metrics.memoryUsed > 0 && (
          <div className="flex justify-between gap-4">
            <span className="opacity-70">Memory:</span>
            <span className="text-purple-300 min-w-[40px] text-right">{metrics.memoryUsed}MB</span>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="opacity-70">GSAP:</span>
          <span className="text-cyan-300 min-w-[40px] text-right">{gsap.ticker.frame}</span>
        </div>
      </div>
    </div>
  );
});

/**
 * Frame budgeting system with separate update/render passes
 * Ensures consistent timing even with variable frame rates
 */
class FrameBudgetScheduler {
  private rafId: number | null = null;
  private lastTime = 0;
  private callbacks: Map<string, { update: (dt: number) => void; render: () => void; priority: number }>;
  private running = false;

  constructor() {
    this.callbacks = new Map();
  }

  register(id: string, update: (dt: number) => void, render: () => void, priority = 0) {
    this.callbacks.set(id, { update, render, priority });
  }

  unregister(id: string) {
    this.callbacks.delete(id);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.tick();
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (timestamp: number = performance.now()) => {
    if (!this.running) return;

    const delta = timestamp - this.lastTime;
    this.lastTime = timestamp;

    // Clamp delta to prevent spiral of death
    const safeDelta = Math.min(delta, 100);

    // Update pass - all state updates first
    const sortedCallbacks = Array.from(this.callbacks.entries())
      .sort((a, b) => b[1].priority - a[1].priority);

    for (const [_id, cb] of sortedCallbacks) {
      try {
        cb.update(safeDelta);
      } catch (err) {
        console.warn('Update callback failed:', err);
      }
    }

    // Render pass - all DOM/visual updates after
    for (const [_id, cb] of sortedCallbacks) {
      try {
        cb.render();
      } catch (err) {
        console.warn('Render callback failed:', err);
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}

// Global scheduler instance
const frameScheduler = new FrameBudgetScheduler();
