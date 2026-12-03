import type {CarPreset} from '../types';
import type {CarDesignOption, CarDesignSide} from '../sim/carCustomization';

function toHexColor(paintHex: number): string {
  return `#${(paintHex >>> 0).toString(16).padStart(6, '0')}`;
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
