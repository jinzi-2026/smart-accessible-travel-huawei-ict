import type { CSSProperties } from 'react';
import './mech-portal.css';

export interface PortalState {
  phase: 'entering' | 'revealing';
  label: string;
  subtitle: string;
  angleDeg: number;
  originX: number;
  originY: number;
}

const PORTAL_TEETH = Array.from({ length: 24 }, (_, i) => i * 15);
const PORTAL_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

export function MechPortalOverlay({ portal }: { portal: PortalState | null }) {
  if (!portal) return null;
  return (
    <div
      className={`mech-portal-overlay is-${portal.phase}`}
      style={{
        '--portal-x': `${portal.originX}px`,
        '--portal-y': `${portal.originY}px`,
        '--portal-deg': `${portal.angleDeg}deg`,
      } as CSSProperties}
      aria-hidden="true"
    >
      <div className="mech-portal-veil" />
      <div className="mech-portal-core">
        <svg className="mech-portal-gear outer" viewBox="0 0 240 240">
          <circle cx="120" cy="120" r="106" fill="none" stroke="rgba(214,178,108,0.45)" strokeWidth="1.5" />
          <circle cx="120" cy="120" r="96" fill="none" stroke="rgba(214,178,108,0.22)" strokeWidth="1" strokeDasharray="4 6" />
          {PORTAL_TEETH.map(deg => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={120 + Math.cos(rad) * 106}
                y1={120 + Math.sin(rad) * 106}
                x2={120 + Math.cos(rad) * 116}
                y2={120 + Math.sin(rad) * 116}
                stroke="rgba(240,213,155,0.68)"
                strokeWidth="3.2"
              />
            );
          })}
        </svg>

        <svg className="mech-portal-gear inner" viewBox="0 0 240 240">
          <circle cx="120" cy="120" r="76" fill="none" stroke="rgba(240,213,155,0.62)" strokeWidth="1.2" />
          {PORTAL_TICKS.map(deg => {
            const rad = (deg * Math.PI) / 180;
            const major = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1={120 + Math.cos(rad) * (major ? 64 : 70)}
                y1={120 + Math.sin(rad) * (major ? 64 : 70)}
                x2={120 + Math.cos(rad) * 76}
                y2={120 + Math.sin(rad) * 76}
                stroke={major ? '#f7e4b4' : 'rgba(214,178,108,0.44)'}
                strokeWidth={major ? 2 : 1}
              />
            );
          })}
        </svg>

        <div className="mech-portal-readout">
          <span className="mech-portal-angle">{String(Math.round(portal.angleDeg)).padStart(3, '0')}°</span>
          <strong>{portal.label}</strong>
          <small>{portal.subtitle}</small>
        </div>
      </div>
    </div>
  );
}
