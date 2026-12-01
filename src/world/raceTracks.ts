import type {RaceTrackId, RaceTrackPreset} from '../types';

export const RACE_TRACK_ORDER: RaceTrackId[] = [
  'spa',
  'nurburgring',
  'lemans',
  'suzuka',
  'bathurst',
  'interlagos',
  'laguna_seca',
  'monza',
  'silverstone',
  'cota',
];

export const DEFAULT_RACE_TRACK_ID: RaceTrackId = 'spa';

export const RACE_TRACK_PRESETS: Record<RaceTrackId, RaceTrackPreset> = {
  spa: {
    id: 'spa',
    name: 'Circuit de Spa-Francorchamps',
    shortName: 'Spa-Francorchamps',
    country: 'Belgium',
    realLengthKm: 7.004,
    simLengthM: 1800,
    elevationGainM: 102,
    cornerCount: 19,
    famousCorners: 'Eau Rouge · Raidillon · Pouhon · Blanchimont',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 3,
    summary:
      'High-speed Ardennes forest roller coaster featuring the iconic Eau Rouge uphill sweep and flat-out Kemmel Straight.',
  },
  nurburgring: {
    id: 'nurburgring',
    name: 'Nürburgring Nordschleife',
    shortName: 'Nürburgring',
    country: 'Germany',
    realLengthKm: 20.832,
    simLengthM: 2400,
    elevationGainM: 300,
    cornerCount: 73,
    famousCorners: 'Flugplatz · Karussell · Brünnchen · Döttinger Höhe',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 2,
    summary:
      'The Green Hell: relentless crests, blind apexes, steep Eifel forest climbs, and the long Döttinger Höhe full-throttle straight.',
  },
  lemans: {
    id: 'lemans',
    name: 'Circuit de la Sarthe (Le Mans)',
    shortName: 'Le Mans',
    country: 'France',
    realLengthKm: 13.626,
    simLengthM: 2000,
    elevationGainM: 37,
    cornerCount: 38,
    famousCorners: 'Dunlop · Mulsanne Straight · Indianapolis · Karting Curves',
    defaultBackgroundId: 'golden_sunset',
    defaultLaps: 3,
    summary:
      'Endurance temple built for 350+ km/h hypercar top speeds down the Mulsanne Straight into heavy-braking chicanes and sweeping final curves.',
  },
  suzuka: {
    id: 'suzuka',
    name: 'Suzuka International Circuit',
    shortName: 'Suzuka',
    country: 'Japan',
    realLengthKm: 5.807,
    simLengthM: 1680,
    elevationGainM: 40,
    cornerCount: 18,
    famousCorners: 'S-Curves · Degner · Spoon · 130R · Casio Triangle',
    defaultBackgroundId: 'alpine_day',
    defaultLaps: 3,
    summary:
      'The only figure-eight Grand Prix circuit, demanding surgical manual downshifts through rhythmic S-Curves and fearless commitment at 130R.',
  },
  bathurst: {
    id: 'bathurst',
    name: 'Mount Panorama (Bathurst)',
    shortName: 'Mount Panorama',
    country: 'Australia',
    realLengthKm: 6.213,
    simLengthM: 1720,
    elevationGainM: 174,
    cornerCount: 23,
    famousCorners: 'Hell Corner · The Cutting · Skyline · The Dipper · Conrod',
    defaultBackgroundId: 'desert_canyon',
    defaultLaps: 3,
    summary:
      'Dramatic 174 m climb up Mountain Straight, precision wall-lined Esses over Skyline and The Dipper, then flat-out down Conrod Straight.',
  },
  interlagos: {
    id: 'interlagos',
    name: 'Autódromo José Carlos Pace (Interlagos)',
    shortName: 'Interlagos',
    country: 'Brazil',
    realLengthKm: 4.309,
    simLengthM: 1520,
    elevationGainM: 44,
    cornerCount: 15,
    famousCorners: 'Senna S · Curva do Sol · Ferradura · Junção',
    defaultBackgroundId: 'coastal_pacific',
    defaultLaps: 3,
    summary:
      'Clockwise-inverting São Paulo amphitheater famous for late braking into the plunging Senna S and sweeping uphill Junção traction.',
  },
  laguna_seca: {
    id: 'laguna_seca',
    name: 'WeatherTech Raceway Laguna Seca',
    shortName: 'Laguna Seca',
    country: 'USA',
    realLengthKm: 3.602,
    simLengthM: 1440,
    elevationGainM: 55,
    cornerCount: 11,
    famousCorners: 'Andretti Hairpin · Rahal Straight · The Corkscrew · Rainey',
    defaultBackgroundId: 'desert_canyon',
    defaultLaps: 3,
    summary:
      'Monterey canyon classic anchored by the legendary blind 5-story Corkscrew plunge demanding crisp heel-and-toe downshifts.',
  },
  monza: {
    id: 'monza',
    name: 'Autodromo Nazionale Monza',
    shortName: 'Monza',
    country: 'Italy',
    realLengthKm: 5.793,
    simLengthM: 1640,
    elevationGainM: 12,
    cornerCount: 11,
    famousCorners: 'Rettifilo · Curva Grande · Lesmo · Ascari · Parabolica',
    defaultBackgroundId: 'alpine_day',
    defaultLaps: 3,
    summary:
      'The Temple of Speed: towering sixth-gear slipstream battles interrupted by brutal Rettifilo, Roggia, and Ascari chicane braking zones.',
  },
  silverstone: {
    id: 'silverstone',
    name: 'Silverstone Circuit',
    shortName: 'Silverstone',
    country: 'UK',
    realLengthKm: 5.891,
    simLengthM: 1680,
    elevationGainM: 14,
    cornerCount: 18,
    famousCorners: 'Copse · Maggots · Becketts · Chapel · Stowe · Club',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 3,
    summary:
      'High-downforce aerodynamic showcase where Maggots, Becketts, and Chapel test flat-out directional changes and throttle modulation.',
  },
  cota: {
    id: 'cota',
    name: 'Circuit of the Americas (COTA)',
    shortName: 'COTA Austin',
    country: 'USA',
    realLengthKm: 5.513,
    simLengthM: 1640,
    elevationGainM: 41,
    cornerCount: 20,
    famousCorners: 'Big Red Hill T1 · The Esses · Hairpin T11 · Stadium',
    defaultBackgroundId: 'golden_sunset',
    defaultLaps: 3,
    summary:
      'Sweeping Austin amphitheater opening with a 41 m uphill climb to blind Turn 1, flowing Esses, and long DRS-style back straight.',
  },
};

export interface TrackCornerMarker {
  tStart: number;
  tEnd: number;
  name: string;
  /** Peak signed curvature (rad/m). Positive = right turn, negative = left turn */
  curvature: number;
  advisory: string;
}

interface TrackControlPoint {
  x: number;
  y: number;
}

interface ElevationWave {
  freq: number;
  amp: number;
  phase: number;
}

interface TrackGeometryDefinition {
  /** Closed-loop 2D control points inside the 260x124 SVG viewport (travel clockwise or real orientation) */
  outlinePoints: ReadonlyArray<TrackControlPoint>;
  corners: ReadonlyArray<TrackCornerMarker>;
  elevationWaves: ReadonlyArray<ElevationWave>;
  elevationScaleM: number;
}

const TRACK_DEFINITIONS: Record<RaceTrackId, TrackGeometryDefinition> = {
  spa: {
    outlinePoints: [
      {x: 68, y: 92},   // La Source exit / Start-Finish straight
      {x: 42, y: 74},   // La Source hairpin
      {x: 78, y: 58},   // Eau Rouge dip
      {x: 108, y: 34},  // Raidillon crest -> Kemmel straight
      {x: 178, y: 20},  // Les Combes entry
      {x: 222, y: 30},  // Malmedy / Bruxelles
      {x: 202, y: 54},  // Speakers Corner
      {x: 224, y: 78},  // Pouhon / Campus
      {x: 176, y: 96},  // Stavelot
      {x: 122, y: 100}, // Blanchimont
      {x: 92, y: 104},  // Bus Stop chicane
    ],
    corners: [
      {tStart: 0.04, tEnd: 0.13, name: 'La Source Hairpin', curvature: 0.015, advisory: '2nd Gear · Late Apex'},
      {tStart: 0.16, tEnd: 0.28, name: 'Eau Rouge & Raidillon', curvature: -0.012, advisory: 'Flat-Out Uphill Climb'},
      {tStart: 0.38, tEnd: 0.48, name: 'Les Combes Chicane', curvature: 0.013, advisory: 'Heavy Braking · 3rd Gear'},
      {tStart: 0.56, tEnd: 0.68, name: 'Pouhon Double-Left', curvature: -0.014, advisory: 'High-Speed Sweeper'},
      {tStart: 0.76, tEnd: 0.85, name: 'Blanchimont', curvature: -0.008, advisory: '6th Gear Commit'},
      {tStart: 0.89, tEnd: 0.96, name: 'Bus Stop Chicane', curvature: 0.016, advisory: 'Braking Zone · 2nd Gear'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.55, phase: -0.9},
      {freq: 2, amp: 0.35, phase: 0.4},
      {freq: 3, amp: 0.18, phase: 1.5},
    ],
    elevationScaleM: 14,
  },
  nurburgring: {
    outlinePoints: [
      {x: 56, y: 96},   // Tiergarten / T13 straight
      {x: 34, y: 66},   // Hatzenbach
      {x: 48, y: 36},   // Quiddelbacher / Flugplatz
      {x: 92, y: 20},   // Schwedenkreuz / Aremberg
      {x: 138, y: 34},  // Fuchsröhre / Adenauer Forst
      {x: 176, y: 24},  // Bergwerk
      {x: 220, y: 36},  // Karussell / Hohe Acht
      {x: 226, y: 68},  // Wippermann / Brünnchen
      {x: 192, y: 92},  // Pflanzgarten / Schwalbenschwanz
      {x: 138, y: 102}, // Döttinger Höhe straight
      {x: 92, y: 104},  // Antoniusbuche
    ],
    corners: [
      {tStart: 0.05, tEnd: 0.14, name: 'Hatzenbach Esses', curvature: -0.012, advisory: 'Rhythmic S-Bends'},
      {tStart: 0.21, tEnd: 0.30, name: 'Flugplatz Crest', curvature: 0.010, advisory: 'Fast Crest · Stay Left'},
      {tStart: 0.37, tEnd: 0.46, name: 'Fuchsröhre & Adenauer', curvature: -0.014, advisory: 'Compression Drop'},
      {tStart: 0.55, tEnd: 0.65, name: 'Caracciola Karussell', curvature: -0.016, advisory: 'Banked Concrete Bowl'},
      {tStart: 0.72, tEnd: 0.82, name: 'Brünnchen & Pflanzgarten', curvature: 0.013, advisory: 'Double Crest Jump'},
      {tStart: 0.88, tEnd: 0.96, name: 'Döttinger Höhe', curvature: 0.002, advisory: 'Top Speed Straight'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.48, phase: -0.3},
      {freq: 2, amp: 0.32, phase: 1.1},
      {freq: 4, amp: 0.22, phase: -0.6},
    ],
    elevationScaleM: 18,
  },
  lemans: {
    outlinePoints: [
      {x: 78, y: 98},   // Main Pit Straight
      {x: 42, y: 84},   // Dunlop Curve / Chicane
      {x: 46, y: 48},   // Tertre Rouge
      {x: 106, y: 24},  // Mulsanne Straight Pt1
      {x: 172, y: 22},  // Mulsanne Chicane 2
      {x: 222, y: 34},  // Mulsanne Hairpin
      {x: 214, y: 72},  // Indianapolis / Arnage
      {x: 168, y: 94},  // Karting Curves
      {x: 122, y: 102}, // Pit Chicanes
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.14, name: 'Dunlop Bridge Chicane', curvature: 0.012, advisory: 'Uphill Crest · 3rd Gear'},
      {tStart: 0.18, tEnd: 0.26, name: 'Tertre Rouge', curvature: 0.011, advisory: 'Critical Mulsanne Exit'},
      {tStart: 0.34, tEnd: 0.43, name: 'Mulsanne Chicane', curvature: -0.012, advisory: '350 km/h Heavy Brake'},
      {tStart: 0.52, tEnd: 0.62, name: 'Mulsanne Corner', curvature: 0.016, advisory: '2nd Gear Hairpin'},
      {tStart: 0.70, tEnd: 0.80, name: 'Arnage & Le Mans Curves', curvature: -0.011, advisory: 'High-G Flowing Sweepers'},
      {tStart: 0.88, tEnd: 0.95, name: 'Pit Chicanes', curvature: 0.013, advisory: 'Tight Kerb Entry'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.45, phase: 0.2},
      {freq: 2, amp: 0.25, phase: -1.1},
    ],
    elevationScaleM: 8,
  },
  suzuka: {
    // True figure-8 crossover layout
    outlinePoints: [
      {x: 138, y: 92},  // Main Pit Straight
      {x: 196, y: 98},  // Turn 1 / Turn 2
      {x: 224, y: 74},  // S-Curves
      {x: 196, y: 50},  // Dunlop Curve
      {x: 154, y: 54},  // Degner 1 & 2 (under crossover)
      {x: 112, y: 72},  // Hairpin
      {x: 54, y: 74},   // 200R -> Spoon Entry
      {x: 36, y: 42},   // Spoon Curve
      {x: 78, y: 24},   // Back Straight
      {x: 126, y: 42},  // 130R (over crossover)
      {x: 110, y: 78},  // Casio Triangle -> Main Straight
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.16, name: 'First Corner & S-Curves', curvature: 0.013, advisory: 'Rhythmic Throttle Control'},
      {tStart: 0.22, tEnd: 0.34, name: 'Degner Curves 1 & 2', curvature: -0.014, advisory: 'Commit on Kerb'},
      {tStart: 0.42, tEnd: 0.51, name: 'Hairpin Turn 11', curvature: 0.017, advisory: 'Trail-Brake · 2nd Gear'},
      {tStart: 0.60, tEnd: 0.72, name: 'Spoon Curve', curvature: -0.013, advisory: 'Double-Apex Exit'},
      {tStart: 0.80, tEnd: 0.88, name: '130R Sweeper', curvature: -0.010, advisory: 'Flat-Out 5th/6th Gear'},
      {tStart: 0.90, tEnd: 0.96, name: 'Casio Triangle Chicane', curvature: 0.015, advisory: 'Heavy Final Braking'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.5, phase: 0.6},
      {freq: 2, amp: 0.3, phase: -0.4},
    ],
    elevationScaleM: 9,
  },
  bathurst: {
    outlinePoints: [
      {x: 82, y: 102},  // Pit Straight
      {x: 40, y: 92},   // Hell Corner
      {x: 38, y: 56},   // Mountain Straight
      {x: 54, y: 28},   // Quarry / The Cutting
      {x: 102, y: 22},  // Reid Park / Sulman Park
      {x: 158, y: 28},  // McPhillamy / Skyline
      {x: 186, y: 52},  // The Dipper / Forrest's Elbow
      {x: 224, y: 76},  // Conrod Straight top
      {x: 190, y: 100}, // The Chase
      {x: 136, y: 104}, // Final Hairpin
    ],
    corners: [
      {tStart: 0.05, tEnd: 0.12, name: 'Hell Corner', curvature: -0.015, advisory: 'Tight Left · 2nd Gear'},
      {tStart: 0.20, tEnd: 0.30, name: 'The Cutting', curvature: 0.015, advisory: 'Steep Wall Climb'},
      {tStart: 0.42, tEnd: 0.54, name: 'Skyline & The Esses', curvature: -0.014, advisory: 'Blind Downhill Drop'},
      {tStart: 0.58, tEnd: 0.68, name: "The Dipper & Forrest's Elbow", curvature: 0.016, advisory: 'Steep Compression Exit'},
      {tStart: 0.78, tEnd: 0.88, name: 'The Chase', curvature: 0.011, advisory: '300+ km/h Right-Left'},
      {tStart: 0.91, tEnd: 0.97, name: 'Final Hairpin', curvature: -0.014, advisory: '2nd Gear Onto Pit Straight'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.78, phase: -1.1},
      {freq: 2, amp: 0.25, phase: 0.8},
    ],
    elevationScaleM: 17,
  },
  interlagos: {
    outlinePoints: [
      {x: 92, y: 98},   // Main Straight / Arquibancadas
      {x: 46, y: 84},   // Senna S
      {x: 42, y: 44},   // Curva do Sol -> Reta Oposta
      {x: 98, y: 22},   // Descida do Lago
      {x: 162, y: 24},  // Ferradura
      {x: 212, y: 42},  // Laranjinha / Pinheirinho
      {x: 184, y: 66},  // Bico de Pato
      {x: 214, y: 90},  // Mergulho
      {x: 158, y: 100}, // Junção -> Subida dos Boxes
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.15, name: 'Senna S', curvature: -0.015, advisory: 'Downhill Left-Right'},
      {tStart: 0.20, tEnd: 0.28, name: 'Curva do Sol', curvature: -0.010, advisory: 'Long 4th Gear Sweeper'},
      {tStart: 0.38, tEnd: 0.48, name: 'Descida do Lago', curvature: 0.012, advisory: 'Fast Braking Double Left'},
      {tStart: 0.58, tEnd: 0.69, name: 'Ferradura & Laranjinha', curvature: 0.014, advisory: 'Tight Infield Hairpins'},
      {tStart: 0.78, tEnd: 0.88, name: 'Mergulho & Junção', curvature: -0.013, advisory: 'Uphill Full-Throttle Launch'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.55, phase: 0.3},
      {freq: 3, amp: 0.22, phase: -0.7},
    ],
    elevationScaleM: 11,
  },
  laguna_seca: {
    outlinePoints: [
      {x: 82, y: 98},   // Pit Straight
      {x: 40, y: 86},   // Andretti Hairpin
      {x: 46, y: 54},   // Turn 3 & 4
      {x: 78, y: 34},   // Turn 5 uphill
      {x: 132, y: 20},  // Rahal Straight / Turn 6
      {x: 196, y: 24},  // The Corkscrew crest
      {x: 224, y: 50},  // Corkscrew plunge -> Rainey Curve
      {x: 198, y: 80},  // Turn 10
      {x: 146, y: 98},  // Turn 11 Hairpin
    ],
    corners: [
      {tStart: 0.07, tEnd: 0.16, name: 'Andretti Hairpin (T2)', curvature: -0.016, advisory: '2nd Gear Double Apex'},
      {tStart: 0.26, tEnd: 0.36, name: 'Turn 5 Uphill', curvature: -0.011, advisory: 'Steep Canyon Climb'},
      {tStart: 0.52, tEnd: 0.64, name: 'The Corkscrew (T8/8A)', curvature: -0.017, advisory: 'Blind Drop Left-Right!'},
      {tStart: 0.68, tEnd: 0.78, name: 'Rainey Curve (T9)', curvature: -0.012, advisory: 'Fast Sweeping Left'},
      {tStart: 0.86, tEnd: 0.94, name: 'Turn 11 Hairpin', curvature: -0.016, advisory: '1st/2nd Gear Exit'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.68, phase: -1.4},
      {freq: 2, amp: 0.28, phase: 0.5},
    ],
    elevationScaleM: 15,
  },
  monza: {
    outlinePoints: [
      {x: 90, y: 98},   // Main Rettifilo Straight
      {x: 40, y: 94},   // Prima Variante Chicane
      {x: 44, y: 54},   // Curva Grande
      {x: 92, y: 24},   // Variante della Roggia
      {x: 154, y: 22},  // Lesmo 1
      {x: 204, y: 32},  // Lesmo 2 -> Serraglio
      {x: 222, y: 66},  // Variante Ascari
      {x: 186, y: 94},  // Back straight -> Parabolica
      {x: 138, y: 100}, // Parabolica exit
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.13, name: 'Variante del Rettifilo', curvature: 0.016, advisory: '340->70 km/h Braking!'},
      {tStart: 0.18, tEnd: 0.28, name: 'Curva Grande', curvature: 0.007, advisory: 'Flat-Out 6th Gear Arc'},
      {tStart: 0.34, tEnd: 0.42, name: 'Variante della Roggia', curvature: -0.014, advisory: '2nd Gear Chicane'},
      {tStart: 0.50, tEnd: 0.62, name: 'Lesmo 1 & Lesmo 2', curvature: 0.012, advisory: '4th Gear Track-Out'},
      {tStart: 0.70, tEnd: 0.79, name: 'Variante Ascari', curvature: -0.011, advisory: 'Left-Right-Left Flow'},
      {tStart: 0.84, tEnd: 0.95, name: 'Curva Alboreto (Parabolica)', curvature: 0.010, advisory: 'Long Acceleration Apex'},
    ],
    elevationWaves: [{freq: 1, amp: 0.35, phase: 0.2}],
    elevationScaleM: 4,
  },
  silverstone: {
    outlinePoints: [
      {x: 94, y: 98},   // Hamilton Straight
      {x: 48, y: 88},   // Abbey / Farm / Village
      {x: 38, y: 52},   // Wellington Straight
      {x: 78, y: 24},   // Brooklands / Luffield
      {x: 138, y: 22},  // Woodcote -> Copse
      {x: 196, y: 28},  // Maggots / Becketts / Chapel
      {x: 224, y: 58},  // Hangar Straight
      {x: 204, y: 92},  // Stowe
      {x: 152, y: 100}, // Vale / Club
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.15, name: 'Abbey & Village Loop', curvature: 0.012, advisory: 'Trail-Brake Infield'},
      {tStart: 0.26, tEnd: 0.36, name: 'Brooklands & Luffield', curvature: 0.013, advisory: 'Long Hairpin Exit'},
      {tStart: 0.45, tEnd: 0.53, name: 'Copse Corner', curvature: 0.009, advisory: '290 km/h Apex Commit'},
      {tStart: 0.58, tEnd: 0.70, name: 'Maggots, Becketts & Chapel', curvature: -0.013, advisory: 'High-G Chicane Complex'},
      {tStart: 0.79, tEnd: 0.87, name: 'Stowe Corner', curvature: 0.011, advisory: '4th Gear Braking'},
      {tStart: 0.90, tEnd: 0.96, name: 'Vale & Club', curvature: -0.012, advisory: 'Final Chicane Launch'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.45, phase: -0.5},
      {freq: 2, amp: 0.2, phase: 0.9},
    ],
    elevationScaleM: 5,
  },
  cota: {
    outlinePoints: [
      {x: 78, y: 98},   // Main Straight
      {x: 36, y: 86},   // Big Red Hill Turn 1
      {x: 56, y: 52},   // High-speed Esses (T3-T6)
      {x: 96, y: 24},   // Turn 7-9
      {x: 146, y: 22},  // Hairpin Turn 11
      {x: 214, y: 34},  // Long Back Straight
      {x: 222, y: 68},  // Turn 12 Braking -> Stadium T13-15
      {x: 184, y: 94},  // Triple-Apex T16-18
      {x: 132, y: 100}, // Turn 19-20
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.14, name: 'Big Red Hill (Turn 1)', curvature: -0.016, advisory: '41 m Steep Uphill Blind Apex'},
      {tStart: 0.18, tEnd: 0.31, name: 'Austin Esses (T3–T6)', curvature: 0.012, advisory: '5th Gear Direction Changes'},
      {tStart: 0.44, tEnd: 0.53, name: 'Hairpin Turn 11', curvature: -0.016, advisory: '1st/2nd Gear Back Straight Exit'},
      {tStart: 0.68, tEnd: 0.79, name: 'Stadium Complex (T12–T15)', curvature: 0.014, advisory: 'Technical Infield Braking'},
      {tStart: 0.83, tEnd: 0.93, name: 'Triple-Apex Carousel', curvature: 0.009, advisory: 'Patient Throttle Feed'},
    ],
    elevationWaves: [
      {freq: 1, amp: 0.65, phase: -0.6},
      {freq: 2, amp: 0.3, phase: 0.4},
    ],
    elevationScaleM: 12,
  },
};

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function catmullRomDerivative1D(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  return (
    0.5 *
    ((-p0 + p2) +
      2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t +
      3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2)
  );
}

/**
 * Evaluates the closed-loop 2D SVG centerline & analytical tangent for any of the 10 iconic circuits.
 */
export function evaluateRaceTrackOutline(
  tNorm: number,
  trackId: RaceTrackId
): {x: number; y: number; dx: number; dy: number} {
  const def = TRACK_DEFINITIONS[trackId] ?? TRACK_DEFINITIONS.spa;
  const pts = def.outlinePoints;
  const n = pts.length;
  const wrapped = ((tNorm % 1) + 1) % 1;
  const scaled = wrapped * n;
  const idx = Math.floor(scaled) % n;
  const u = scaled - Math.floor(scaled);

  const p0 = pts[(idx - 1 + n) % n];
  const p1 = pts[idx];
  const p2 = pts[(idx + 1) % n];
  const p3 = pts[(idx + 2) % n];

  return {
    x: catmullRom1D(p0.x, p1.x, p2.x, p3.x, u),
    y: catmullRom1D(p0.y, p1.y, p2.y, p3.y, u),
    dx: catmullRomDerivative1D(p0.x, p1.x, p2.x, p3.x, u) * n,
    dy: catmullRomDerivative1D(p0.y, p1.y, p2.y, p3.y, u) * n,
  };
}

function wrapNorm(t: number): number {
  return ((t % 1) + 1) % 1;
}

/**
 * Evaluates smooth periodic elevation (meters) along the simulated race loop.
 */
export function evaluateRaceTrackElevation(sMeters: number, trackId: RaceTrackId): number {
  const preset = RACE_TRACK_PRESETS[trackId] ?? RACE_TRACK_PRESETS.spa;
  const def = TRACK_DEFINITIONS[trackId] ?? TRACK_DEFINITIONS.spa;
  const tNorm = wrapNorm(sMeters / Math.max(1, preset.simLengthM));
  const phi = tNorm * Math.PI * 2;
  let sum = 0;
  for (const w of def.elevationWaves) {
    sum += Math.sin(phi * w.freq + w.phase) * w.amp;
  }
  return sum * def.elevationScaleM;
}

/**
 * Evaluates analytical signed track curvature (radians per meter) at sMeters.
 * Positive curvature turns the road right; negative turns left.
 */
export function evaluateRaceTrackCurvature(sMeters: number, trackId: RaceTrackId): number {
  const preset = RACE_TRACK_PRESETS[trackId] ?? RACE_TRACK_PRESETS.spa;
  const def = TRACK_DEFINITIONS[trackId] ?? TRACK_DEFINITIONS.spa;
  const tNorm = wrapNorm(sMeters / Math.max(1, preset.simLengthM));

  let curvature = 0;
  for (const corner of def.corners) {
    // Handle wrap-around cleanly using shortest cyclic distance
    const span = Math.max(0.01, corner.tEnd - corner.tStart);
    const center = wrapNorm(corner.tStart + span * 0.5);
    let diff = tNorm - center;
    if (diff > 0.5) diff -= 1;
    if (diff < -0.5) diff += 1;
    const halfSpan = span * 0.5;
    if (Math.abs(diff) < halfSpan) {
      // C1 raised-cosine bell so corners flow smoothly in and out
      const u = diff / halfSpan; // [-1 .. 1]
      const weight = 0.5 * (1 + Math.cos(Math.PI * u));
      curvature += corner.curvature * weight;
    }
  }
  return curvature;
}

/**
 * Returns the nearest upcoming or active famous corner callout for HUD telemetry.
 */
export function getRaceTrackSectorInfo(
  sMeters: number,
  trackId: RaceTrackId
): {cornerName: string; advisory: string; upcomingCurvature: number} {
  const preset = RACE_TRACK_PRESETS[trackId] ?? RACE_TRACK_PRESETS.spa;
  const def = TRACK_DEFINITIONS[trackId] ?? TRACK_DEFINITIONS.spa;
  const tNorm = wrapNorm(sMeters / Math.max(1, preset.simLengthM));

  // Look slightly ahead (up to ~14% of lap) so drivers see braking callouts before apex
  let bestCorner: TrackCornerMarker | null = null;
  let bestAhead = Infinity;
  for (const c of def.corners) {
    if (tNorm >= c.tStart && tNorm <= c.tEnd) {
      return {
        cornerName: c.name,
        advisory: c.advisory,
        upcomingCurvature: Math.abs(c.curvature),
      };
    }
    let ahead = c.tStart - tNorm;
    if (ahead < 0) ahead += 1;
    if (ahead < bestAhead) {
      bestAhead = ahead;
      bestCorner = c;
    }
  }

  if (bestCorner && bestAhead < 0.16) {
    return {
      cornerName: `Next: ${bestCorner.name}`,
      advisory: bestCorner.advisory,
      upcomingCurvature: Math.abs(bestCorner.curvature),
    };
  }

  return {
    cornerName: 'Main Straight · Full Throttle',
    advisory: 'Clean Slipstream Sector',
    upcomingCurvature: 0.002,
  };
}

/**
 * Computes the total circuit race distance in kilometers across default laps.
 */
export function getTotalCircuitLengthKm(
  preset: Pick<RaceTrackPreset, 'realLengthKm' | 'defaultLaps'>
): number {
  return preset.realLengthKm * Math.max(1, preset.defaultLaps);
}

/**
 * Formats the two compact stat lines rendered inside `.cc-track-stats`.
 */
export function formatRaceTrackStats(
  preset: Pick<
    RaceTrackPreset,
    'realLengthKm' | 'defaultLaps' | 'cornerCount' | 'elevationGainM'
  >
): {totalLine: string; detailLine: string} {
  const laps = Math.max(1, preset.defaultLaps);
  const totalKm = getTotalCircuitLengthKm(preset);
  return {
    totalLine: `${totalKm.toFixed(2)} km total · ${laps} ${laps === 1 ? 'lap' : 'laps'}`,
    detailLine: `${preset.realLengthKm.toFixed(2)} km/lap · ${preset.cornerCount}T · ${preset.elevationGainM}m↑`,
  };
}

