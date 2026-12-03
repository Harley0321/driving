import type {CarPreset} from '../types';
import {
  resolveShowroomBackgroundSpec,
  type CarDesignOption,
  type CarDesignSide,
  type ShowroomBackgroundId,
  type WheelStyleId,
} from '../sim/carCustomization';

function toHexColor(paintHex: number): string {
  return `#${(paintHex >>> 0).toString(16).padStart(6, '0')}`;
}

function buildWheelSpokePaths(style: WheelStyleId, rimStroke: string, rimFill: string): string {
  const parts: string[] = [];
  const deg2rad = Math.PI / 180;
  const pt = (r: number, deg: number): [string, string] => [
    (32 + Math.cos(deg * deg2rad) * r).toFixed(2),
    (32 + Math.sin(deg * deg2rad) * r).toFixed(2),
  ];

  switch (style) {
    case 'sport': {
      // Sculpted twin Y-5 forged spokes (10 narrow arms splitting from 5 hub roots)
      for (let i = 0; i < 5; i++) {
        const a = -90 + i * 72;
        const [x0, y0] = pt(5.4, a);
        const [xm, ym] = pt(9.8, a);
        const [x1, y1] = pt(19.6, a - 15);
        const [x2, y2] = pt(19.6, a + 15);
        parts.push(
          `<path d="M${x0},${y0} L${xm},${ym} L${x1},${y1} M${xm},${ym} L${x2},${y2}" stroke="${rimStroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
        );
      }
      break;
    }
    case 'luxury': {
      // Swept machined turbine aero dish (10 angled curved blades + outer ring collar)
      parts.push(
        `<circle cx="32" cy="32" r="10.2" fill="${rimFill}" fill-opacity="0.28" stroke="${rimStroke}" stroke-width="1.2"/>`
      );
      for (let i = 0; i < 10; i++) {
        const a = -90 + i * 36;
        const [x0, y0] = pt(6.5, a);
        const [xc, yc] = pt(14.5, a + 12);
        const [x1, y1] = pt(19.8, a + 24);
        parts.push(
          `<path d="M${x0},${y0} Q${xc},${yc} ${x1},${y1}" stroke="${rimStroke}" stroke-width="2.1" stroke-linecap="round"/>`
        );
      }
      break;
    }
    case 'race': {
      // Center-lock billet track wheel with outer aero ring + 6 Y-pillars
      parts.push(
        `<circle cx="32" cy="32" r="18.2" fill="none" stroke="${rimStroke}" stroke-width="2.2" stroke-opacity="0.72"/>`
      );
      for (let i = 0; i < 6; i++) {
        const a = -90 + i * 60;
        const [x0, y0] = pt(5.6, a);
        const [x1, y1] = pt(18.5, a - 10);
        const [x2, y2] = pt(18.5, a + 10);
        parts.push(
          `<path d="M${x0},${y0} L${x1},${y1} M${x0},${y0} L${x2},${y2}" stroke="${rimStroke}" stroke-width="1.7" stroke-linecap="round"/>`
        );
      }
      parts.push(
        `<polygon points="32,27 36.3,29.5 36.3,34.5 32,37 27.7,34.5 27.7,29.5" fill="${rimFill}" stroke="#e2e8f0" stroke-width="0.9"/>`
      );
      break;
    }
    case 'offroad': {
      // Beadlock outer ring with perimeter hardware bolts + 6 thick trail pillars
      parts.push(
        `<circle cx="32" cy="32" r="19.6" fill="none" stroke="${rimStroke}" stroke-width="2.7"/>`
      );
      for (let i = 0; i < 12; i++) {
        const [bx, by] = pt(19.6, i * 30);
        parts.push(`<circle cx="${bx}" cy="${by}" r="0.95" fill="#0f172a"/>`);
      }
      for (let i = 0; i < 6; i++) {
        const a = -90 + i * 60;
        const [x0, y0] = pt(6.2, a);
        const [x1, y1] = pt(18.4, a);
        parts.push(
          `<path d="M${x0},${y0} L${x1},${y1}" stroke="${rimStroke}" stroke-width="3.4" stroke-linecap="round"/>`
        );
      }
      break;
    }
    case 'classic': {
      // Stepped mirror lip with cross-lattice center & spinner cap
      parts.push(
        `<circle cx="32" cy="32" r="17.8" fill="none" stroke="${rimStroke}" stroke-width="1.35" stroke-opacity="0.7"/>`
      );
      for (let i = 0; i < 8; i++) {
        const a = -90 + i * 45;
        const [x0, y0] = pt(6.0, a);
        const [x1, y1] = pt(17.8, a - 14);
        const [x2, y2] = pt(17.8, a + 14);
        parts.push(
          `<path d="M${x0},${y0} L${x1},${y1} M${x0},${y0} L${x2},${y2}" stroke="${rimStroke}" stroke-width="1.25" stroke-linecap="round"/>`
        );
      }
      parts.push(
        `<circle cx="32" cy="32" r="6.2" fill="${rimFill}" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>`
      );
      break;
    }
    case 'jdm': {
      // Deep-concave 6-spoke street monoblock with chamfered blades
      parts.push(
        `<circle cx="32" cy="32" r="15.8" fill="none" stroke="${rimStroke}" stroke-width="0.9" stroke-opacity="0.4"/>`
      );
      for (let i = 0; i < 6; i++) {
        const a = -90 + i * 60;
        const [x0, y0] = pt(5.4, a - 11);
        const [x1, y1] = pt(19.6, a - 7);
        const [x2, y2] = pt(19.6, a + 7);
        const [x3, y3] = pt(5.4, a + 11);
        parts.push(
          `<polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="${rimFill}" stroke="rgba(255,255,255,0.38)" stroke-width="0.65"/>`
        );
      }
      break;
    }
    case 'deep_dish': {
      // Wide stepped barrel lip + recessed 5-star curved spokes + barrel rivets
      parts.push(
        `<circle cx="32" cy="32" r="16.4" fill="none" stroke="${rimStroke}" stroke-width="1.4" stroke-opacity="0.72"/>`
      );
      for (let i = 0; i < 15; i++) {
        const [rx, ry] = pt(17.9, i * 24);
        parts.push(`<circle cx="${rx}" cy="${ry}" r="0.65" fill="rgba(255,255,255,0.72)"/>`);
      }
      for (let i = 0; i < 5; i++) {
        const a = -90 + i * 72;
        const [x0, y0] = pt(5.4, a - 13);
        const [x1, y1] = pt(16.2, a - 8);
        const [x2, y2] = pt(16.2, a + 8);
        const [x3, y3] = pt(5.4, a + 13);
        parts.push(
          `<polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="${rimFill}" stroke="rgba(255,255,255,0.42)" stroke-width="0.6"/>`
        );
      }
      break;
    }
    case 'mesh': {
      // Interlaced 16-spoke cross-web Y-lattice
      for (let i = 0; i < 8; i++) {
        const a = -90 + i * 45;
        const [x0, y0] = pt(5.8, a);
        const [xm1, ym1] = pt(11.4, a - 8);
        const [xm2, ym2] = pt(11.4, a + 8);
        const [x1, y1] = pt(19.6, a - 17);
        const [x2, y2] = pt(19.6, a + 17);
        parts.push(
          `<path d="M${x0},${y0} L${xm1},${ym1} L${x1},${y1} M${x0},${y0} L${xm2},${ym2} L${x2},${y2} M${xm1},${ym1} L${xm2},${ym2}" stroke="${rimStroke}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>`
        );
      }
      break;
    }
    case 'multi_spoke': {
      // High-density 14-fin motorsport spokes + outer tension ring
      parts.push(
        `<circle cx="32" cy="32" r="18.6" fill="none" stroke="${rimStroke}" stroke-width="1.25" stroke-opacity="0.72"/>`
      );
      for (let i = 0; i < 14; i++) {
        const a = -90 + (i * 360) / 14;
        const [x0, y0] = pt(5.6, a);
        const [x1, y1] = pt(19.6, a + 4);
        parts.push(
          `<path d="M${x0},${y0} L${x1},${y1}" stroke="${rimStroke}" stroke-width="1.45" stroke-linecap="round"/>`
        );
      }
      break;
    }
    case 'five_spoke':
    default: {
      // Bold chamfered 5-arm forged star
      for (let i = 0; i < 5; i++) {
        const a = -90 + i * 72;
        const [x0, y0] = pt(5.5, a - 16);
        const [x1, y1] = pt(19.8, a - 10);
        const [x2, y2] = pt(19.8, a + 10);
        const [x3, y3] = pt(5.5, a + 16);
        const [hx0, hy0] = pt(6.5, a);
        const [hx1, hy1] = pt(19.0, a);
        parts.push(
          `<polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="${rimFill}" stroke="rgba(255,255,255,0.45)" stroke-width="0.7"/>` +
            `<path d="M${hx0},${hy0} L${hx1},${hy1}" stroke="rgba(255,255,255,0.34)" stroke-width="0.9" stroke-linecap="round"/>`
        );
      }
      break;
    }
  }
  return parts.join('');
}

export function buildWheelStylePreviewSvg(
  style: WheelStyleId,
  rimColorHex = 0xdbe2ea,
  accentHex = '#38bdf8'
): string {
  const rimHexCss = toHexColor(rimColorHex);
  const r = (rimColorHex >> 16) & 0xff;
  const g = (rimColorHex >> 8) & 0xff;
  const b = rimColorHex & 0xff;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Keep very dark/black rims crisp against dark UI backgrounds
  const rimStroke = luma < 56 ? '#94a3b8' : rimHexCss;
  const rimFill = luma < 40 ? '#272f3d' : rimHexCss;
  const tireKnobs =
    style === 'offroad'
      ? Array.from({length: 16}, (_, idx) => {
          const deg = idx * 22.5;
          return `<rect x="30.2" y="1.4" width="3.6" height="3.2" rx="0.8" fill="#18202c" transform="rotate(${deg} 32 32)"/>`;
        }).join('')
      : '';

  return `
    <svg class="cc-wheel-opt-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${tireKnobs}
      <circle cx="32" cy="32" r="28.5" fill="#0d131d" stroke="#293548" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="24.5" fill="none" stroke="#1e293b" stroke-width="1.1" stroke-dasharray="${style === 'offroad' ? '4 2.5' : 'none'}"/>
      <circle cx="32" cy="32" r="20.4" fill="#060a12" stroke="${rimStroke}" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="15.2" fill="#334155" fill-opacity="0.55" stroke="#94a3b8" stroke-opacity="0.55" stroke-width="0.9" stroke-dasharray="3.2 1.6"/>
      <path d="M19.5,24.5 A15,15 0 0 1 29.5,17.3" stroke="${accentHex}" stroke-width="3.6" stroke-linecap="round"/>
      ${buildWheelSpokePaths(style, rimStroke, rimFill)}
      <circle cx="32" cy="32" r="5.3" fill="#0f172a" stroke="${rimStroke}" stroke-width="1.35"/>
      <circle cx="32" cy="32" r="2.0" fill="${rimStroke}"/>
      <circle cx="32" cy="28.7" r="0.7" fill="#cbd5e1"/>
      <circle cx="35.1" cy="31.0" r="0.7" fill="#cbd5e1"/>
      <circle cx="33.9" cy="34.7" r="0.7" fill="#cbd5e1"/>
      <circle cx="30.1" cy="34.7" r="0.7" fill="#cbd5e1"/>
      <circle cx="28.9" cy="31.0" r="0.7" fill="#cbd5e1"/>
    </svg>
  `.trim();
}

export function buildDesignOptionPreviewSvg(
  car: CarPreset,
  side: CarDesignSide,
  option: CarDesignOption,
  paintHexOverride?: number
): string {
  const paint = toHexColor(paintHexOverride ?? car.paintHex);
  const accent = car.accentHex || '#38bdf8';
  const gradId = `ccOpt_${car.id}_${side}_${option}`;

  if (side === 'front') {
    if (option === 'sporty') {
      // Sleek sculpted front: slanted LED blades, wide aero mouth, cheek intakes, curved GT lip
      return `
        <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="16" y1="10" x2="104" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${paint}" stop-opacity="0.96"/>
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="${paint}" stop-opacity="0.86"/>
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="46.5" rx="48" ry="3.2" fill="#020617" fill-opacity="0.82"/>
          <path d="M27,17 L37,9 L83,9 L93,17 Z" fill="#0b1424" stroke="rgba(148,163,184,0.45)" stroke-width="1"/>
          <path d="M13,34 C13,24 20,17 30,16 L90,16 C100,17 107,24 107,34 L105,40 L15,40 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
          <path d="M40,17 L44,24 M80,17 L76,24" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-linecap="round"/>
          <path d="M18,24 L34,25.5 L31,28.5 L17,27.5 Z" fill="#e0f2fe"/>
          <path d="M102,24 L86,25.5 L89,28.5 L103,27.5 Z" fill="#e0f2fe"/>
          <path d="M41,30 L79,30 L75,38 L45,38 Z" fill="#090f1a" stroke="#64748b" stroke-width="0.9"/>
          <path d="M45,34 L75,34" stroke="rgba(148,163,184,0.5)" stroke-width="0.9"/>
          <path d="M18,31 L36,31 L34,37 L18,37 Z" fill="#090f1a" stroke="rgba(148,163,184,0.42)" stroke-width="0.8"/>
          <path d="M102,31 L84,31 L86,37 L102,37 Z" fill="#090f1a" stroke="rgba(148,163,184,0.42)" stroke-width="0.8"/>
          <path d="M11,40.5 L109,40.5 L106,43.5 L14,43.5 Z" fill="#1e293b" stroke="${accent}" stroke-opacity="0.55" stroke-width="0.8"/>
        </svg>
      `.trim();
    }

    if (option === 'aggressive') {
      // Aggressive aero front: sharp fang LEDs, vented hood, dive canards, deep carbon endplate splitter
      return `
        <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="12" y1="8" x2="108" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${paint}" stop-opacity="0.98"/>
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="${paint}" stop-opacity="0.84"/>
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="47" rx="52" ry="3.3" fill="#020617" fill-opacity="0.88"/>
          <path d="M29,16 L39,9 L81,9 L91,16 Z" fill="#091120" stroke="rgba(148,163,184,0.48)" stroke-width="1"/>
          <path d="M10,34 C11,22 18,16 30,15 L90,15 C102,16 109,22 110,34 L107,40 L13,40 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.30)" stroke-width="1"/>
          <path d="M48,16 L72,16 L68,23 L52,23 Z" fill="#090f1a" stroke="rgba(148,163,184,0.42)" stroke-width="0.8"/>
          <path d="M16,22 L36,26.5 L33,28.5 L15,24.5 Z" fill="#f8fafc"/>
          <path d="M104,22 L84,26.5 L87,28.5 L105,24.5 Z" fill="#f8fafc"/>
          <path d="M36,29 L84,29 L78,39 L42,39 Z" fill="#060b14" stroke="#94a3b8" stroke-width="0.9"/>
          <path d="M14,29 L33,29 L31,38 L15,38 Z" fill="#060b14" stroke="rgba(148,163,184,0.5)" stroke-width="0.8"/>
          <path d="M106,29 L87,29 L89,38 L105,38 Z" fill="#060b14" stroke="rgba(148,163,184,0.5)" stroke-width="0.8"/>
          <path d="M8,32 L16,35 L14,37 L7,34 Z M112,32 L104,35 L106,37 L113,34 Z" fill="#0f172a" stroke="${accent}" stroke-width="0.85"/>
          <path d="M7,39.5 L113,39.5 L111,45 L9,45 Z" fill="#0b1120" stroke="#94a3b8" stroke-width="0.9"/>
          <path d="M8,35 L11,35 L11,45 L8,45 Z M109,35 L112,35 L112,45 L109,45 Z" fill="${accent}"/>
        </svg>
      `.trim();
    }

    // Luxury front: calm smooth hood, slim horizontal LED blades, refined satin louver grille & valance
    return `
      <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="18" y1="8" x2="102" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${paint}" stop-opacity="0.94"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.20"/>
            <stop offset="100%" stop-color="${paint}" stop-opacity="0.88"/>
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="46.5" rx="46" ry="3.0" fill="#020617" fill-opacity="0.76"/>
        <path d="M27,17 L36,9 L84,9 L93,17 Z" fill="#0c1526" stroke="rgba(203,213,225,0.45)" stroke-width="1"/>
        <path d="M14,34 C14,24 21,17 31,16 L89,16 C99,17 106,24 106,34 L104,40.5 L16,40.5 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.26)" stroke-width="1"/>
        <path d="M18,24.5 L39,24.5 L39,26.5 L18,26.5 Z M81,24.5 L102,24.5 L102,26.5 L81,26.5 Z" fill="#f8fafc"/>
        <path d="M43,24 L77,24 L75,37 L45,37 Z" fill="#0d1522" stroke="#94a3b8" stroke-width="0.9"/>
        <path d="M45,27.5 L75,27.5 M45,30.5 L75,30.5 M46,33.5 L74,33.5" stroke="#cbd5e1" stroke-opacity="0.75" stroke-width="0.95"/>
        <path d="M20,33 L36,33 L36,37 L20,37 Z M84,33 L100,33 L100,37 L84,37 Z" fill="#131d2e" stroke="rgba(203,213,225,0.4)" stroke-width="0.7"/>
        <path d="M16,40.5 L104,40.5 L102,42.5 L18,42.5 Z" fill="#cbd5e1" fill-opacity="0.72"/>
      </svg>
    `.trim();
  }

  // Rear previews
  if (option === 'sporty') {
    // Sporty rear: sculpted ducktail, sleek twin LED tail blades, 5-fin curved diffuser, quad round tips
    return `
      <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="14" y1="10" x2="106" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${paint}" stop-opacity="0.95"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="${paint}" stop-opacity="0.86"/>
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="46.5" rx="48" ry="3.2" fill="#020617" fill-opacity="0.82"/>
        <path d="M27,17 L37,9 L83,9 L93,17 Z" fill="#0b1424" stroke="rgba(148,163,184,0.45)" stroke-width="1"/>
        <path d="M24,16.5 L96,16.5 L92,14 L28,14 Z" fill="${paint}" stroke="rgba(255,255,255,0.34)" stroke-width="0.85"/>
        <path d="M13,34 C13,24 20,17 30,16 L90,16 C100,17 107,24 107,34 L105,40.5 L15,40.5 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
        <rect x="17" y="23.5" width="23" height="3.2" rx="1.4" fill="#ef4444"/>
        <rect x="80" y="23.5" width="23" height="3.2" rx="1.4" fill="#ef4444"/>
        <rect x="34" y="34.5" width="52" height="7.5" rx="1.5" fill="#090f1a" stroke="#64748b" stroke-width="0.8"/>
        <path d="M44,35.5 L44,41.5 M52,35.5 L52,41.5 M60,35.5 L60,41.5 M68,35.5 L68,41.5 M76,35.5 L76,41.5" stroke="#94a3b8" stroke-width="1"/>
        <circle cx="23" cy="37.5" r="2.6" fill="#020617" stroke="#cbd5e1" stroke-width="1"/>
        <circle cx="30" cy="37.5" r="2.6" fill="#020617" stroke="#cbd5e1" stroke-width="1"/>
        <circle cx="90" cy="37.5" r="2.6" fill="#020617" stroke="#cbd5e1" stroke-width="1"/>
        <circle cx="97" cy="37.5" r="2.6" fill="#020617" stroke="#cbd5e1" stroke-width="1"/>
      </svg>
    `.trim();
  }

  if (option === 'aggressive') {
    // Aggressive rear: tall dual-plane carbon GT wing, sharp LED clusters, 6-fin carbon diffuser + rain light + quad cannons
    return `
      <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="12" y1="8" x2="108" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${paint}" stop-opacity="0.98"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="${paint}" stop-opacity="0.84"/>
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="47" rx="52" ry="3.3" fill="#020617" fill-opacity="0.88"/>
        <path d="M12,7 L108,7 L106,10.5 L14,10.5 Z" fill="#0f172a" stroke="${accent}" stroke-width="0.9"/>
        <path d="M17,11.5 L103,11.5 L101,13.5 L19,13.5 Z" fill="#1e293b" stroke="rgba(148,163,184,0.55)" stroke-width="0.7"/>
        <path d="M10,7 L13,7 L13,16 L10,16 Z M107,7 L110,7 L110,16 L107,16 Z" fill="#0b1120" stroke="${accent}" stroke-width="0.8"/>
        <path d="M39,10.5 L42,10.5 L42,18 L39,18 Z M78,10.5 L81,10.5 L81,18 L78,18 Z" fill="#1e293b"/>
        <path d="M12,34 C13,23 19,17 30,16.5 L90,16.5 C101,17 107,23 108,34 L106,40.5 L14,40.5 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
        <path d="M16,23 L38,25 L35,27.5 L16,26 Z M104,23 L82,25 L85,27.5 L104,26 Z" fill="#ef4444"/>
        <path d="M29,33 L91,33 L88,44 L32,44 Z" fill="#060b14" stroke="#94a3b8" stroke-width="0.9"/>
        <path d="M38,34 L38,44 M46,34 L46,44 M54,34 L54,44 M66,34 L66,44 M74,34 L74,44 M82,34 L82,44" stroke="#cbd5e1" stroke-width="1.1"/>
        <rect x="58" y="36" width="4" height="5" rx="0.8" fill="#ef4444"/>
        <circle cx="20" cy="36.5" r="2.9" fill="#020617" stroke="#94a3b8" stroke-width="1.2"/>
        <circle cx="27.5" cy="36.5" r="2.9" fill="#020617" stroke="#94a3b8" stroke-width="1.2"/>
        <circle cx="92.5" cy="36.5" r="2.9" fill="#020617" stroke="#94a3b8" stroke-width="1.2"/>
        <circle cx="100" cy="36.5" r="2.9" fill="#020617" stroke="#94a3b8" stroke-width="1.2"/>
      </svg>
    `.trim();
  }

  // Luxury rear: clean wingless deck, full-width slim horizontal LED light bar, smooth valance, dual satin tips
  return `
    <svg class="cc-design-opt-svg" viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="16" y1="9" x2="104" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${paint}" stop-opacity="0.94"/>
          <stop offset="50%" stop-color="#ffffff" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="${paint}" stop-opacity="0.88"/>
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="46.5" rx="46" ry="3.0" fill="#020617" fill-opacity="0.76"/>
      <path d="M27,17 L36,9 L84,9 L93,17 Z" fill="#0c1526" stroke="rgba(203,213,225,0.45)" stroke-width="1"/>
      <path d="M14,34 C14,24 21,17 31,16 L89,16 C99,17 106,24 106,34 L104,40.5 L16,40.5 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.26)" stroke-width="1"/>
      <rect x="17" y="23.5" width="86" height="2.6" rx="1.3" fill="#ef4444" stroke="rgba(254,202,202,0.55)" stroke-width="0.4"/>
      <path d="M28,35 L92,35 L90,41 L30,41 Z" fill="#0f172a" stroke="rgba(203,213,225,0.35)" stroke-width="0.8"/>
      <path d="M32,35.5 L88,35.5" stroke="#cbd5e1" stroke-opacity="0.72" stroke-width="0.9"/>
      <rect x="20" y="36" width="11" height="4.2" rx="1.4" fill="#020617" stroke="#cbd5e1" stroke-width="0.95"/>
      <rect x="89" y="36" width="11" height="4.2" rx="1.4" fill="#020617" stroke="#cbd5e1" stroke-width="0.95"/>
    </svg>
  `.trim();
}

export function buildShowroomBackgroundPreviewSvg(
  id: ShowroomBackgroundId,
  customHex?: number
): string {
  const spec = resolveShowroomBackgroundSpec(
    id === 'custom_background' ? {id, customHex: customHex ?? 0x1e3a5f} : id
  );
  const skyTop = toHexColor(spec.skyTopHex);
  const skyHor = toHexColor(spec.skyHorizonHex);
  const floorHex = toHexColor(spec.floorColorHex);
  const wallHex = toHexColor(spec.wallColorHex);
  const trimHex = toHexColor(spec.trimColorHex);
  const accent = toHexColor(spec.accentGlowHex);
  const accent2 = toHexColor(spec.secondaryGlowHex);
  const gradId = `ccBgPrev_${id}_${(customHex ?? 0).toString(16)}`;

  let sceneDetail = '';
  switch (id) {
    case 'modern_garage': {
      sceneDetail = `
        <rect x="6" y="6" width="84" height="27" fill="${wallHex}" fill-opacity="0.72" rx="2"/>
        <rect x="14" y="6" width="20" height="4.5" rx="1" fill="#f8fafc" fill-opacity="0.88"/>
        <rect x="40" y="6" width="16" height="4.5" rx="1" fill="#e0f2fe" fill-opacity="0.85"/>
        <rect x="62" y="6" width="20" height="4.5" rx="1" fill="#f8fafc" fill-opacity="0.88"/>
        <line x1="28" y1="6" x2="28" y2="33" stroke="${trimHex}" stroke-opacity="0.45" stroke-width="1.2"/>
        <line x1="68" y1="6" x2="68" y2="33" stroke="${trimHex}" stroke-opacity="0.45" stroke-width="1.2"/>
        <rect x="18" y="38" width="60" height="3" rx="1.5" fill="#cbd5e1" fill-opacity="0.22"/>
      `;
      break;
    }
    case 'luxury_garage': {
      sceneDetail = `
        <rect x="4" y="6" width="88" height="27" fill="${wallHex}" fill-opacity="0.78"/>
        <path d="M12,33 L12,13 Q24,7 36,13 L36,33 M60,33 L60,13 Q72,7 84,13 L84,33" stroke="${trimHex}" stroke-width="1.4" fill="rgba(253,230,138,0.08)"/>
        <rect x="38" y="8" width="20" height="2.4" rx="1.2" fill="${accent}" fill-opacity="0.9"/>
        <path d="M8,43 L88,43" stroke="${trimHex}" stroke-opacity="0.45" stroke-width="0.9"/>
        <path d="M22,36 L34,52 M58,36 L74,52" stroke="rgba(253,230,138,0.22)" stroke-width="1"/>
      `;
      break;
    }
    case 'dark_garage': {
      sceneDetail = `
        <polygon points="32,0 64,0 74,36 22,36" fill="#94a3b8" fill-opacity="0.14"/>
        <rect x="26" y="4" width="44" height="2.4" rx="1.2" fill="#e2e8f0" fill-opacity="0.82"/>
        <line x1="12" y1="12" x2="12" y2="34" stroke="#334155" stroke-width="1.4"/>
        <line x1="84" y1="12" x2="84" y2="34" stroke="#334155" stroke-width="1.4"/>
        <ellipse cx="48" cy="39" rx="22" ry="3.2" fill="#e2e8f0" fill-opacity="0.18"/>
      `;
      break;
    }
    case 'neon_garage': {
      sceneDetail = `
        <path d="M14,33 L24,8 L72,8 L82,33" stroke="${accent}" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M22,33 L30,13 L66,13 L74,33" stroke="${accent2}" stroke-width="1.7" stroke-linecap="round"/>
        <ellipse cx="32" cy="40" rx="18" ry="2.8" fill="${accent}" fill-opacity="0.34"/>
        <ellipse cx="64" cy="40" rx="18" ry="2.8" fill="${accent2}" fill-opacity="0.34"/>
      `;
      break;
    }
    case 'night_city_garage': {
      sceneDetail = `
        <rect x="6" y="13" width="11" height="21" fill="#0f172a"/><rect x="19" y="8" width="13" height="26" fill="#0b1325"/>
        <rect x="35" y="15" width="10" height="19" fill="#131c31"/><rect x="49" y="6" width="14" height="28" fill="#0b1325"/>
        <rect x="66" y="11" width="12" height="23" fill="#0f172a"/><rect x="81" y="16" width="10" height="18" fill="#131c31"/>
        <circle cx="24" cy="13" r="0.9" fill="#fde68a"/><circle cx="28" cy="17" r="0.9" fill="#93c5fd"/>
        <circle cx="53" cy="11" r="0.9" fill="#fde68a"/><circle cx="58" cy="15" r="0.9" fill="#60a5fa"/>
        <circle cx="71" cy="16" r="0.9" fill="#fbbf24"/><circle cx="11" cy="19" r="0.9" fill="#60a5fa"/>
        <line x1="0" y1="33.5" x2="96" y2="33.5" stroke="#60a5fa" stroke-opacity="0.55" stroke-width="1"/>
      `;
      break;
    }
    case 'sunset_garage': {
      sceneDetail = `
        <circle cx="48" cy="25" r="9.5" fill="#fde047" fill-opacity="0.92"/>
        <path d="M0,33 L18,24 L36,30 L58,23 L78,28 L96,24 L96,34 L0,34 Z" fill="#2d1b2e" fill-opacity="0.82"/>
        <ellipse cx="48" cy="39" rx="20" ry="2.8" fill="#fb923c" fill-opacity="0.45"/>
      `;
      break;
    }
    case 'racing_garage': {
      sceneDetail = `
        <rect x="4" y="6" width="88" height="6" fill="#1e293b"/>
        <rect x="12" y="7.5" width="22" height="3" rx="1" fill="#f8fafc" fill-opacity="0.9"/>
        <rect x="62" y="7.5" width="22" height="3" rx="1" fill="#f8fafc" fill-opacity="0.9"/>
        <rect x="42" y="7.5" width="12" height="3" rx="1" fill="#ef4444"/>
        <path d="M0,34 L16,34 L16,38 L0,38 Z" fill="#ef4444"/><path d="M16,34 L32,34 L32,38 L16,38 Z" fill="#f8fafc"/>
        <path d="M64,34 L80,34 L80,38 L64,38 Z" fill="#f8fafc"/><path d="M80,34 L96,34 L96,38 L80,38 Z" fill="#ef4444"/>
      `;
      break;
    }
    case 'industrial_garage': {
      sceneDetail = `
        <path d="M0,9 L96,9 M8,9 L24,20 L40,9 L56,20 L72,9 L88,20 L96,13" stroke="#57534e" stroke-width="1.4"/>
        <line x1="28" y1="9" x2="28" y2="17" stroke="#78716c" stroke-width="1"/>
        <line x1="68" y1="9" x2="68" y2="17" stroke="#78716c" stroke-width="1"/>
        <polygon points="22,17 34,17 38,34 18,34" fill="#fbbf24" fill-opacity="0.22"/>
        <polygon points="62,17 74,17 78,34 58,34" fill="#fbbf24" fill-opacity="0.22"/>
        <circle cx="28" cy="17" r="2.2" fill="#fde68a"/>
        <circle cx="68" cy="17" r="2.2" fill="#fde68a"/>
      `;
      break;
    }
    case 'beach_garage': {
      sceneDetail = `
        <circle cx="75" cy="12" r="5" fill="#fef08a"/>
        <rect x="0" y="25" width="96" height="9" fill="#0284c7" fill-opacity="0.72"/>
        <path d="M8,33 C9,22 14,16 15,11 M15,11 C10,9 6,12 5,15 M15,11 C19,9 23,12 24,15" stroke="#14532d" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M0,29 L96,29" stroke="#e0f2fe" stroke-opacity="0.55" stroke-width="0.9"/>
      `;
      break;
    }
    case 'mountain_garage': {
      sceneDetail = `
        <polygon points="0,34 19,11 36,27 52,9 70,28 84,14 96,28 96,34" fill="#475569"/>
        <polygon points="19,11 25,18 19,16 14,18" fill="#f8fafc"/>
        <polygon points="52,9 59,17 52,15 46,17" fill="#f8fafc"/>
        <polygon points="84,14 89,20 84,19 79,20" fill="#f1f5f9"/>
      `;
      break;
    }
    case 'snow_garage': {
      sceneDetail = `
        <polygon points="0,34 22,14 44,29 66,11 96,30 96,34" fill="#cbd5e1"/>
        <circle cx="18" cy="11" r="1.2" fill="#ffffff"/><circle cx="38" cy="8" r="1" fill="#ffffff"/>
        <circle cx="56" cy="16" r="1.3" fill="#ffffff"/><circle cx="76" cy="9" r="1.1" fill="#ffffff"/>
        <circle cx="29" cy="21" r="1" fill="#ffffff"/><circle cx="84" cy="20" r="1.2" fill="#ffffff"/>
      `;
      break;
    }
    case 'desert_garage': {
      sceneDetail = `
        <circle cx="72" cy="13" r="5.5" fill="#fef08a"/>
        <polygon points="4,34 10,18 28,18 34,27 54,27 60,15 80,15 88,34" fill="#9a5b32"/>
        <line x1="10" y1="22" x2="29" y2="22" stroke="#c27a48" stroke-width="1"/>
        <line x1="59" y1="20" x2="82" y2="20" stroke="#c27a48" stroke-width="1"/>
      `;
      break;
    }
    case 'forest_garage': {
      sceneDetail = `
        <polygon points="10,34 16,13 22,34" fill="#14532d"/><polygon points="22,34 29,10 36,34" fill="#166534"/>
        <polygon points="58,34 65,11 72,34" fill="#166534"/><polygon points="72,34 80,14 88,34" fill="#14532d"/>
        <path d="M36,34 L42,20 L48,34 L54,21 L60,34 Z" fill="#1e3a2a"/>
        <ellipse cx="48" cy="13" rx="14" ry="8" fill="#a7f3d0" fill-opacity="0.16"/>
      `;
      break;
    }
    case 'rain_garage': {
      sceneDetail = `
        <line x1="16" y1="7" x2="12" y2="17" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1"/>
        <line x1="34" y1="10" x2="30" y2="22" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1"/>
        <line x1="56" y1="6" x2="52" y2="18" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1"/>
        <line x1="78" y1="11" x2="74" y2="23" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1"/>
        <ellipse cx="48" cy="40" rx="28" ry="3.2" fill="#38bdf8" fill-opacity="0.26"/>
        <line x1="20" y1="33" x2="76" y2="33" stroke="#7dd3fc" stroke-opacity="0.4" stroke-width="1"/>
      `;
      break;
    }
    case 'custom_background': {
      sceneDetail = `
        <ellipse cx="48" cy="18" rx="34" ry="15" fill="${accent}" fill-opacity="0.26"/>
        <rect x="20" y="6" width="56" height="2.4" rx="1.2" fill="${accent}" fill-opacity="0.88"/>
        <ellipse cx="48" cy="40" rx="24" ry="3.2" fill="${accent2}" fill-opacity="0.34"/>
      `;
      break;
    }
    case 'studio_background':
    default: {
      sceneDetail = `
        <rect x="18" y="6" width="60" height="3.2" rx="1.6" fill="#f8fafc" fill-opacity="0.88"/>
        <ellipse cx="48" cy="20" rx="30" ry="11" fill="#93c5fd" fill-opacity="0.12"/>
        <ellipse cx="48" cy="40" rx="24" ry="3.0" fill="#e2e8f0" fill-opacity="0.16"/>
      `;
      break;
    }
  }

  return `
    <svg class="cc-showroom-bg-svg" viewBox="0 0 96 54" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${skyTop}"/>
          <stop offset="100%" stop-color="${skyHor}"/>
        </linearGradient>
      </defs>
      <rect width="96" height="54" fill="url(#${gradId})"/>
      <rect x="0" y="33" width="96" height="21" fill="${floorHex}"/>
      ${sceneDetail}
      <line x1="0" y1="33" x2="96" y2="33" stroke="rgba(255,255,255,0.14)" stroke-width="0.6"/>
      <ellipse cx="48" cy="42.5" rx="22" ry="3.2" fill="#020617" fill-opacity="0.65"/>
      <path d="M26,39.5 L31,34.5 C34,32 42,31.2 52,31.2 C60,31.2 66,33.2 70,35.6 L73,39.5 Z" fill="#0f172a" stroke="${accent}" stroke-opacity="0.72" stroke-width="1"/>
      <path d="M36,34.5 L42,31.9 L57,31.9 L63,34.8 Z" fill="#38bdf8" fill-opacity="0.35"/>
      <circle cx="34.5" cy="40.5" r="3.4" fill="#020617" stroke="#cbd5e1" stroke-width="1.1"/>
      <circle cx="62.5" cy="40.5" r="3.4" fill="#020617" stroke="#cbd5e1" stroke-width="1.1"/>
    </svg>
  `.trim();
}
