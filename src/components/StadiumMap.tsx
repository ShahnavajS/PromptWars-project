// ============================================
// StadiumIQ — Interactive Stadium Heatmap
// SVG-based density visualization
// ============================================

import React, { useState } from 'react';
import type { Zone } from '../types';

interface StadiumMapProps {
  zones: Zone[];
}

function getDensityColor(density: number): string {
  if (density < 0.3) return 'rgba(16, 185, 129, 0.45)';
  if (density < 0.5) return 'rgba(34, 197, 94, 0.45)';
  if (density < 0.65) return 'rgba(234, 179, 8, 0.5)';
  if (density < 0.78) return 'rgba(249, 115, 22, 0.55)';
  if (density < 0.88) return 'rgba(239, 68, 68, 0.55)';
  return 'rgba(220, 38, 38, 0.7)';
}

function getDensityStroke(density: number): string {
  if (density < 0.3) return 'rgba(16, 185, 129, 0.6)';
  if (density < 0.5) return 'rgba(34, 197, 94, 0.5)';
  if (density < 0.65) return 'rgba(234, 179, 8, 0.6)';
  if (density < 0.78) return 'rgba(249, 115, 22, 0.7)';
  if (density < 0.88) return 'rgba(239, 68, 68, 0.7)';
  return 'rgba(220, 38, 38, 0.9)';
}

function getTrendArrow(trend: string): string {
  if (trend === 'rising') return '↑';
  if (trend === 'falling') return '↓';
  return '–';
}

const StadiumMap: React.FC<StadiumMapProps> = React.memo(({ zones }) => {
  const [hoveredZone, setHoveredZone] = useState<Zone | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent, zone: Zone) => {
    setHoveredZone(zone);
    setTooltipPos({ x: e.clientX + 12, y: e.clientY - 10 });
  };

  const handleMouseLeave = () => {
    setHoveredZone(null);
  };

  // Hot zones for glow effects
  const hotZones = zones.filter(z => z.density > 0.7);

  return (
    <div className="map-container" role="region" aria-label="Stadium live density heatmap">
      <div className="map-header" id="map-heading">Live Density Overlay</div>
      <div className="map-grid" />

      <svg
        viewBox="0 0 800 520"
        width="100%"
        height="100%"
        style={{ position: 'absolute', inset: 0 }}
        role="img"
        aria-labelledby="map-heading"
      >
        <defs>
          <pattern id="lockdown-stripe" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="20" fill="rgba(239, 68, 68, 0.8)"/>
            <rect x="10" width="10" height="20" fill="rgba(0, 0, 0, 0.8)"/>
          </pattern>
          {/* Crosshatch pattern for color-blind accessibility on high-density zones */}
          <pattern id="crosshatch-critical" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
          </pattern>
          <pattern id="crosshatch-high" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <line x1="0" y1="0" x2="0" y2="12" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
          </pattern>
          {/* Glow filter for hot zones */}
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-strong" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Heatmap glow underlays for critical zones */}
        {hotZones.map(zone => (
          <rect
            key={`glow-${zone.id}`}
            x={zone.position.x - 5}
            y={zone.position.y - 5}
            width={zone.position.width + 10}
            height={zone.position.height + 10}
            rx={(zone.position.rx || 6) + 4}
            fill={zone.density > 0.88 ? 'rgba(220, 38, 38, 0.15)' : 'rgba(249, 115, 22, 0.08)'}
            filter={zone.density > 0.88 ? 'url(#glow-strong)' : 'url(#glow)'}
          >
            {zone.density > 0.85 && (
              <animate
                attributeName="opacity"
                values="0.3;0.7;0.3"
                dur="2s"
                repeatCount="indefinite"
              />
            )}
          </rect>
        ))}

        {/* Field (center ellipse) */}
        <ellipse
          cx={400}
          cy={260}
          rx={175}
          ry={115}
          fill="rgba(16, 185, 129, 0.06)"
          stroke="rgba(16, 185, 129, 0.2)"
          strokeWidth={1.5}
          strokeDasharray="8,4"
        />
        <text x={400} y={260} textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.12)" fontSize={14} fontFamily="Inter" fontWeight={600}>
          PLAYING FIELD
        </text>

        {/* Zone Rectangles */}
        {zones.map((zone) => {
          const { x, y, width, height, rx } = zone.position;
          const centerX = x + width / 2;
          const centerY = y + height / 2;
          const isGate = zone.type === 'gate';
          const showLabel = width > 30 && height > 30;

          return (
            <g
              key={zone.id}
              tabIndex={0}
              role="button"
              aria-label={`Zone ${zone.name}, Capacity ${Math.round(zone.density * 100)}%`}
              onFocus={(e) => {
                // Determine a basic tooltip position based on the SVG element
                const svgRect = (e.target as SVGGElement).ownerSVGElement?.getBoundingClientRect();
                if (svgRect) {
                  setTooltipPos({ x: svgRect.left + x + width/2, y: svgRect.top + y });
                }
                setHoveredZone(zone);
              }}
              onBlur={handleMouseLeave}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  // Additional focus/select action can act here
                }
              }}
            >
              <rect
                className="zone-rect"
                x={x}
                y={y}
                width={width}
                height={height}
                rx={rx || 6}
                fill={zone.lockdown ? 'url(#lockdown-stripe)' : getDensityColor(zone.density)}
                stroke={zone.lockdown ? '#ef4444' : getDensityStroke(zone.density)}
                strokeWidth={hoveredZone?.id === zone.id ? 2.5 : 1}
                onMouseMove={(e) => handleMouseMove(e, zone)}
                onMouseLeave={handleMouseLeave}
              />
              {/* Color-blind accessibility: crosshatch overlay for high density */}
              {!zone.lockdown && zone.density > 0.78 && (
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx={rx || 6}
                  fill={zone.density > 0.88 ? 'url(#crosshatch-critical)' : 'url(#crosshatch-high)'}
                  pointerEvents="none"
                />
              )}
              {showLabel && !isGate && (
                <>
                  <text
                    className="zone-label"
                    x={centerX}
                    y={centerY - 6}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {zone.shortName}
                  </text>
                  <text
                    className="zone-density-label"
                    x={centerX}
                    y={centerY + 8}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {Math.round(zone.density * 100)}% {getTrendArrow(zone.trend)}
                  </text>
                </>
              )}

              {/* Pulsing dot for critical zones */}
              {(zone.density > 0.85 || zone.lockdown) && (
                <circle
                  cx={x + width - 8}
                  cy={y + 8}
                  r={4}
                  fill="#ef4444"
                >
                  <animate
                    attributeName="r"
                    values="3;6;3"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="1;0.3;1"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}

              {/* Gate labels (rotated for vertical gates) */}
              {isGate && width > height && (
                <text x={centerX} y={centerY + 1} textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.7)" fontSize={8} fontFamily="Inter" fontWeight={600}>
                  {zone.shortName}
                </text>
              )}
            </g>
          );
        })}

        {/* Legend */}
        <g transform="translate(20, 500)">
          {[
            { label: 'Low', color: 'rgba(16, 185, 129, 0.6)' },
            { label: 'Mid', color: 'rgba(234, 179, 8, 0.6)' },
            { label: 'High', color: 'rgba(249, 115, 22, 0.7)' },
            { label: 'Crit', color: 'rgba(220, 38, 38, 0.8)' },
          ].map((item, i) => (
            <g key={item.label} transform={`translate(${i * 60}, 0)`}>
              <rect x={0} y={0} width={12} height={8} rx={2} fill={item.color} />
              <text x={16} y={7} fill="rgba(255,255,255,0.4)" fontSize={8} fontFamily="Inter">{item.label}</text>
            </g>
          ))}
        </g>
      </svg>

      {/* Tooltip */}
      {hoveredZone && (
        <div
          className="zone-tooltip"
          style={{ left: tooltipPos.x, top: tooltipPos.y }}
        >
          <div className="tooltip-name">{hoveredZone.name}</div>
          <div className="tooltip-stats">
            Density: {Math.round(hoveredZone.density * 100)}% · Occupancy: {Math.round(hoveredZone.currentOccupancy).toLocaleString()} / {hoveredZone.capacity.toLocaleString()}
            <br />
            Trend: {hoveredZone.trend} {getTrendArrow(hoveredZone.trend)}
          </div>
        </div>
      )}

      <div className="map-badge" role="status" aria-live="polite">
        ● AI Density Overlay Active — {zones.length} zones tracked
      </div>
    </div>
  );
});

StadiumMap.displayName = 'StadiumMap';

export default StadiumMap;
