import React, { useRef, useEffect, useState, memo } from 'react';
import rough from 'roughjs';

interface Props {
  username: string;
  size?: number;
  roughness?: number;
  strokeColor?: string;
  fillColor?: string;
}

const SketchyAvatar: React.FC<Props> = memo(({
  username,
  size = 24,
  roughness = 1.5,
  strokeColor = '#222',
  fillColor,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [seed] = useState(() => {
    let hash = 0;
    for (let i = 0; i < username.length; i++) {
      hash = ((hash << 5) - hash) + username.charCodeAt(i);
      hash |= 0;
    }
    return (Math.abs(hash) % 10000) || 1;
  });

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = svgRef.current;
    svg.setAttribute('viewBox', `0 0 ${String(size)} ${String(size)}`);
    svg.innerHTML = '';
    const rc = rough.svg(svg);

    const hue = seed % 360;
    const avatarFill = fillColor || `hsl(${String(hue)}, 60%, 70%)`;

    const circle = rc.circle(size / 2, size / 2, size - 4, {
      roughness,
      stroke: strokeColor,
      strokeWidth: 1.5,
      fill: avatarFill,
      fillStyle: 'hachure',
      seed,
    });
    svg.appendChild(circle);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(size / 2));
    text.setAttribute('y', String(size / 2 + 1));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.setAttribute('font-size', String(size * 0.5));
    text.setAttribute('font-weight', 'bold');
    text.setAttribute('fill', strokeColor);
    text.textContent = username.charAt(0).toUpperCase();
    svg.appendChild(text);
  }, [username, size, roughness, strokeColor, fillColor, seed]);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      className="inline-block align-middle shrink-0"
    />
  );
});

SketchyAvatar.displayName = 'SketchyAvatar';
export default SketchyAvatar;
