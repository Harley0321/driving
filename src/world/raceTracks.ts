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

function normalizeRaceTrackId(trackId: RaceTrackId): RaceTrackId {
  return RACE_TRACK_ORDER.includes(trackId) ? trackId : DEFAULT_RACE_TRACK_ID;
}

export const RACE_TRACK_PRESETS: Record<RaceTrackId, RaceTrackPreset> = {
  spa: {
    id: 'spa',
    name: 'Pinecrest Ring',
    shortName: 'Pinecrest Ring',
    country: 'Pine Valley',
    realLengthKm: 7.004,
    simLengthM: 1800,
    elevationGainM: 102,
    cornerCount: 19,
    famousCorners: 'Timberline · Pinecrest Climb · Quarry Chicane · Ridge Sweep',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 3,
    summary:
      'High-speed pine valley roller coaster featuring the steep Pinecrest Climb uphill sweep and flat-out Ridge Straight.',
  },
  nurburgring: {
    id: 'nurburgring',
    name: 'Stonecrest Circuit',
    shortName: 'Stonecrest Circuit',
    country: 'Stonecrest Highlands',
    realLengthKm: 20.832,
    simLengthM: 2400,
    elevationGainM: 300,
    cornerCount: 73,
    famousCorners: 'Stonewood Esses · Highland Crest · Banked Bowl · Summit Jump',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 2,
    summary:
      'Mountain forest endurance gauntlet packed with relentless crests, blind apexes, steep highland climbs, and a flat-out final straight.',
  },
  lemans: {
    id: 'lemans',
    name: 'Sunridge Speedway',
    shortName: 'Sunridge Speedway',
    country: 'Golden Mesa',
    realLengthKm: 13.626,
    simLengthM: 2000,
    elevationGainM: 37,
    cornerCount: 38,
    famousCorners: 'Twilight Arch · Horizon Straight · Mesa Hairpin · Dusk Curves',
    defaultBackgroundId: 'golden_sunset',
    defaultLaps: 3,
    summary:
      'Dusk endurance circuit built for 350+ km/h hypercar top speeds down Horizon Straight into heavy-braking chicanes and sweeping final curves.',
  },
  suzuka: {
    id: 'suzuka',
    name: 'Helix Loop',
    shortName: 'Helix Loop',
    country: 'Blossom Valley',
    realLengthKm: 5.807,
    simLengthM: 1680,
    elevationGainM: 40,
    cornerCount: 18,
    famousCorners: 'S-Curves · Crossover Dip · Summit Hairpin · Overpass Sweeper',
    defaultBackgroundId: 'alpine_day',
    defaultLaps: 3,
    summary:
      'Signature figure-eight crossover circuit demanding surgical manual downshifts through rhythmic S-Curves and fearless commitment at the Overpass Sweeper.',
  },
  bathurst: {
    id: 'bathurst',
    name: 'Crestline Loop',
    shortName: 'Crestline Loop',
    country: 'Ochre Peaks',
    realLengthKm: 6.213,
    simLengthM: 1720,
    elevationGainM: 174,
    cornerCount: 23,
    famousCorners: 'Canyon Gate · Summit Cutting · Ridge Crest · Valley Chase',
    defaultBackgroundId: 'desert_canyon',
    defaultLaps: 3,
    summary:
      'Dramatic 174 m mountain climb up Canyon Straight, precision wall-lined Esses over Ridge Crest and Valley Dip, then flat-out down Ridge Straight.',
  },
  interlagos: {
    id: 'interlagos',
    name: 'Harborline Circuit',
    shortName: 'Harborline Circuit',
    country: 'Emerald Bay',
    realLengthKm: 4.309,
    simLengthM: 1520,
    elevationGainM: 44,
    cornerCount: 15,
    famousCorners: 'Harbor S-Bend · Sunburst Curve · Bayside · Seawall Launch',
    defaultBackgroundId: 'coastal_pacific',
    defaultLaps: 3,
    summary:
      'Waterfront stadium amphitheater famous for late braking into the plunging Harbor S-Bend and sweeping uphill Seawall Launch traction.',
  },
  laguna_seca: {
    id: 'laguna_seca',
    name: 'Copperline Circuit',
    shortName: 'Copperline Circuit',
    country: 'Copper Canyon',
    realLengthKm: 3.602,
    simLengthM: 1440,
    elevationGainM: 55,
    cornerCount: 11,
    famousCorners: 'Canyon Hairpin · High Climb · Blind Drop · Copper Sweeper',
    defaultBackgroundId: 'desert_canyon',
    defaultLaps: 3,
    summary:
      'Copper-rock canyon classic anchored by a legendary blind 5-story canyon plunge demanding crisp heel-and-toe downshifts.',
  },
  monza: {
    id: 'monza',
    name: 'Jetstream Circuit',
    shortName: 'Jetstream Circuit',
    country: 'Jetstream Park',
    realLengthKm: 5.793,
    simLengthM: 1640,
    elevationGainM: 12,
    cornerCount: 11,
    famousCorners: 'Main Chicane · Grand Sweeper · Twin Pines · Final Jet Arc',
    defaultBackgroundId: 'alpine_day',
    defaultLaps: 3,
    summary:
      'Built for pure top speed: towering sixth-gear slipstream battles interrupted by brutal chicane braking zones.',
  },
  silverstone: {
    id: 'silverstone',
    name: 'Crosswind Circuit',
    shortName: 'Crosswind Circuit',
    country: 'Northwind Field',
    realLengthKm: 5.891,
    simLengthM: 1680,
    elevationGainM: 14,
    cornerCount: 18,
    famousCorners: 'Stormbreak · Aero Flow · Crosswind · Hangar Straight',
    defaultBackgroundId: 'misty_valley',
    defaultLaps: 3,
    summary:
      'High-downforce aerodynamic airfield showcase where rapid Aero Flow sweepers test flat-out directional changes and throttle modulation.',
  },
  cota: {
    id: 'cota',
    name: 'Pulse Circuit',
    shortName: 'Pulse Circuit',
    country: 'Pulse Basin',
    realLengthKm: 5.513,
    simLengthM: 1640,
    elevationGainM: 41,
    cornerCount: 20,
    famousCorners: 'Pulse Crest T1 · Basin Esses · Hairpin T11 · Arena Complex',
    defaultBackgroundId: 'golden_sunset',
    defaultLaps: 3,
    summary:
      'Sweeping dusk amphitheater opening with a 41 m uphill climb to blind Turn 1, flowing Basin Esses, and a long back straight.',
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
      {x: 68, y: 92},   // Start-Finish straight
      {x: 42, y: 74},   // Timberline hairpin
      {x: 78, y: 58},   // Thunder dip
      {x: 108, y: 34},  // Thunder crest -> Ridge straight
      {x: 178, y: 20},  // Quarry Chicane entry
      {x: 222, y: 30},  // North bend
      {x: 202, y: 54},  // Pine bend
      {x: 224, y: 78},  // Timber Double-Left
      {x: 176, y: 96},  // South curve
      {x: 122, y: 100}, // Ridge Sweeper
      {x: 92, y: 104},  // Pitfall chicane
    ],
    corners: [
      {tStart: 0.04, tEnd: 0.13, name: 'Timberline Hairpin', curvature: 0.015, advisory: '2nd Gear · Late Apex'},
      {tStart: 0.16, tEnd: 0.28, name: 'Pinecrest Climb & Crest', curvature: -0.012, advisory: 'Flat-Out Uphill Climb'},
      {tStart: 0.38, tEnd: 0.48, name: 'Quarry Chicane', curvature: 0.013, advisory: 'Heavy Braking · 3rd Gear'},
      {tStart: 0.56, tEnd: 0.68, name: 'Timber Double-Left', curvature: -0.014, advisory: 'High-Speed Sweeper'},
      {tStart: 0.76, tEnd: 0.85, name: 'Ridge Sweeper', curvature: -0.008, advisory: '6th Gear Commit'},
      {tStart: 0.89, tEnd: 0.96, name: 'Pitfall Chicane', curvature: 0.016, advisory: 'Braking Zone · 2nd Gear'},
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
      {x: 56, y: 96},   // Start straight
      {x: 34, y: 66},   // Stonewood Esses
      {x: 48, y: 36},   // Highland Crest
      {x: 92, y: 20},   // North Ridge
      {x: 138, y: 34},  // Basalt Drop
      {x: 176, y: 24},  // Mine Bend
      {x: 220, y: 36},  // Banked Bowl
      {x: 226, y: 68},  // Summit Jump
      {x: 192, y: 92},  // Timber Crest
      {x: 138, y: 102}, // Highland Straight
      {x: 92, y: 104},  // Final Entry
    ],
    corners: [
      {tStart: 0.05, tEnd: 0.14, name: 'Stonewood Esses', curvature: -0.012, advisory: 'Rhythmic S-Bends'},
      {tStart: 0.21, tEnd: 0.30, name: 'Highland Crest', curvature: 0.010, advisory: 'Fast Crest · Stay Left'},
      {tStart: 0.37, tEnd: 0.46, name: 'Basalt Drop', curvature: -0.014, advisory: 'Compression Drop'},
      {tStart: 0.55, tEnd: 0.65, name: 'Banked Bowl', curvature: -0.016, advisory: 'Banked Concrete Bowl'},
      {tStart: 0.72, tEnd: 0.82, name: 'Summit Jump', curvature: 0.013, advisory: 'Double Crest Jump'},
      {tStart: 0.88, tEnd: 0.96, name: 'Highland Straight', curvature: 0.002, advisory: 'Top Speed Straight'},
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
      {x: 42, y: 84},   // Twilight Arch Chicane
      {x: 46, y: 48},   // Amber Bend
      {x: 106, y: 24},  // Horizon Straight Pt1
      {x: 172, y: 22},  // Horizon Chicane
      {x: 222, y: 34},  // Mesa Hairpin
      {x: 214, y: 72},  // Sunset Sweepers
      {x: 168, y: 94},  // Dusk Curves
      {x: 122, y: 102}, // Pit Chicanes
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.14, name: 'Twilight Arch Chicane', curvature: 0.012, advisory: 'Uphill Crest · 3rd Gear'},
      {tStart: 0.18, tEnd: 0.26, name: 'Amber Bend', curvature: 0.011, advisory: 'Critical Horizon Exit'},
      {tStart: 0.34, tEnd: 0.43, name: 'Horizon Braking Chicane', curvature: -0.012, advisory: '350 km/h Heavy Brake'},
      {tStart: 0.52, tEnd: 0.62, name: 'Mesa Hairpin', curvature: 0.016, advisory: '2nd Gear Hairpin'},
      {tStart: 0.70, tEnd: 0.80, name: 'Dusk Sweepers', curvature: -0.011, advisory: 'High-G Flowing Sweepers'},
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
      {x: 196, y: 50},  // Arch Curve
      {x: 154, y: 54},  // Crossover Curves 1 & 2 (under crossover)
      {x: 112, y: 72},  // Hairpin
      {x: 54, y: 74},   // Fast Bend -> Double-Apex Entry
      {x: 36, y: 42},   // Double-Apex Sweep
      {x: 78, y: 24},   // Back Straight
      {x: 126, y: 42},  // Overpass Sweeper (over crossover)
      {x: 110, y: 78},  // Final Triangle -> Main Straight
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.16, name: 'First Turn & S-Curves', curvature: 0.013, advisory: 'Rhythmic Throttle Control'},
      {tStart: 0.22, tEnd: 0.34, name: 'Crossover Curves 1 & 2', curvature: -0.014, advisory: 'Commit on Kerb'},
      {tStart: 0.42, tEnd: 0.51, name: 'Summit Hairpin', curvature: 0.017, advisory: 'Trail-Brake · 2nd Gear'},
      {tStart: 0.60, tEnd: 0.72, name: 'Double-Apex Sweep', curvature: -0.013, advisory: 'Double-Apex Exit'},
      {tStart: 0.80, tEnd: 0.88, name: 'Overpass Sweeper', curvature: -0.010, advisory: 'Flat-Out 5th/6th Gear'},
      {tStart: 0.90, tEnd: 0.96, name: 'Final Triangle Chicane', curvature: 0.015, advisory: 'Heavy Final Braking'},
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
      {x: 40, y: 92},   // Canyon Gate
      {x: 38, y: 56},   // Canyon Straight
      {x: 54, y: 28},   // Summit Cutting
      {x: 102, y: 22},  // High Ridge Park
      {x: 158, y: 28},  // Ridge Crest
      {x: 186, y: 52},  // Valley Dip / Elbow
      {x: 224, y: 76},  // Ridge Straight top
      {x: 190, y: 100}, // Valley Chase
      {x: 136, y: 104}, // Final Hairpin
    ],
    corners: [
      {tStart: 0.05, tEnd: 0.12, name: 'Canyon Gate Hairpin', curvature: -0.015, advisory: 'Tight Left · 2nd Gear'},
      {tStart: 0.20, tEnd: 0.30, name: 'Summit Cutting', curvature: 0.015, advisory: 'Steep Wall Climb'},
      {tStart: 0.42, tEnd: 0.54, name: 'Ridge Crest & Esses', curvature: -0.014, advisory: 'Blind Downhill Drop'},
      {tStart: 0.58, tEnd: 0.68, name: 'Valley Dip & Elbow', curvature: 0.016, advisory: 'Steep Compression Exit'},
      {tStart: 0.78, tEnd: 0.88, name: 'Valley Chase', curvature: 0.011, advisory: '300+ km/h Right-Left'},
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
      {x: 92, y: 98},   // Main Waterfront Straight
      {x: 46, y: 84},   // Harbor S-Bend
      {x: 42, y: 44},   // Sunburst Curve -> Back Straight
      {x: 98, y: 22},   // Lagoon Drop
      {x: 162, y: 24},  // Bayside Hairpin
      {x: 212, y: 42},  // Infield Loop
      {x: 184, y: 66},  // Coastal Switchback
      {x: 214, y: 90},  // Seawall Dive
      {x: 158, y: 100}, // Seawall Launch -> Pit Climb
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.15, name: 'Harbor S-Bend', curvature: -0.015, advisory: 'Downhill Left-Right'},
      {tStart: 0.20, tEnd: 0.28, name: 'Sunburst Curve', curvature: -0.010, advisory: 'Long 4th Gear Sweeper'},
      {tStart: 0.38, tEnd: 0.48, name: 'Lagoon Drop', curvature: 0.012, advisory: 'Fast Braking Double Left'},
      {tStart: 0.58, tEnd: 0.69, name: 'Bayside Hairpins', curvature: 0.014, advisory: 'Tight Infield Hairpins'},
      {tStart: 0.78, tEnd: 0.88, name: 'Seawall Dive & Launch', curvature: -0.013, advisory: 'Uphill Full-Throttle Launch'},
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
      {x: 40, y: 86},   // Canyon Hairpin
      {x: 46, y: 54},   // Turn 3 & 4
      {x: 78, y: 34},   // Turn 5 uphill
      {x: 132, y: 20},  // Ridge Straight / Turn 6
      {x: 196, y: 24},  // Blind Drop crest
      {x: 224, y: 50},  // Blind Drop plunge -> Redrock Sweeper
      {x: 198, y: 80},  // Turn 10
      {x: 146, y: 98},  // Turn 11 Hairpin
    ],
    corners: [
      {tStart: 0.07, tEnd: 0.16, name: 'Canyon Hairpin (T2)', curvature: -0.016, advisory: '2nd Gear Double Apex'},
      {tStart: 0.26, tEnd: 0.36, name: 'Turn 5 Uphill', curvature: -0.011, advisory: 'Steep Canyon Climb'},
      {tStart: 0.52, tEnd: 0.64, name: 'The Blind Drop (T8/8A)', curvature: -0.017, advisory: 'Blind Drop Left-Right!'},
      {tStart: 0.68, tEnd: 0.78, name: 'Copper Sweeper (T9)', curvature: -0.012, advisory: 'Fast Sweeping Left'},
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
      {x: 90, y: 98},   // Main Jetstream Straight
      {x: 40, y: 94},   // Main Chicane
      {x: 44, y: 54},   // Grand Sweeper
      {x: 92, y: 24},   // North Forest Chicane
      {x: 154, y: 22},  // Twin Pines 1
      {x: 204, y: 32},  // Twin Pines 2 -> Back Straight
      {x: 222, y: 66},  // High-Speed S-Chicane
      {x: 186, y: 94},  // Final Straight -> Jet Arc
      {x: 138, y: 100}, // Final Arc exit
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.13, name: 'Main Chicane', curvature: 0.016, advisory: '340->70 km/h Braking!'},
      {tStart: 0.18, tEnd: 0.28, name: 'Grand Sweeper', curvature: 0.007, advisory: 'Flat-Out 6th Gear Arc'},
      {tStart: 0.34, tEnd: 0.42, name: 'North Forest Chicane', curvature: -0.014, advisory: '2nd Gear Chicane'},
      {tStart: 0.50, tEnd: 0.62, name: 'Twin Pines 1 & 2', curvature: 0.012, advisory: '4th Gear Track-Out'},
      {tStart: 0.70, tEnd: 0.79, name: 'High-Speed S-Chicane', curvature: -0.011, advisory: 'Left-Right-Left Flow'},
      {tStart: 0.84, tEnd: 0.95, name: 'Final Jet Arc', curvature: 0.010, advisory: 'Long Acceleration Apex'},
    ],
    elevationWaves: [{freq: 1, amp: 0.35, phase: 0.2}],
    elevationScaleM: 4,
  },
  silverstone: {
    outlinePoints: [
      {x: 94, y: 98},   // Main Grid Straight
      {x: 48, y: 88},   // Hangar / Runway Loop
      {x: 38, y: 52},   // Back Runway Straight
      {x: 78, y: 24},   // Crosswind Hairpin
      {x: 138, y: 22},  // Stormbreak Corner
      {x: 196, y: 28},  // Aero Flow Chicane
      {x: 224, y: 58},  // Hangar Straight
      {x: 204, y: 92},  // Tailwind Corner
      {x: 152, y: 100}, // Final Chicane
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.15, name: 'Hangar & Runway Loop', curvature: 0.012, advisory: 'Trail-Brake Infield'},
      {tStart: 0.26, tEnd: 0.36, name: 'Crosswind Hairpin', curvature: 0.013, advisory: 'Long Hairpin Exit'},
      {tStart: 0.45, tEnd: 0.53, name: 'Stormbreak Corner', curvature: 0.009, advisory: '290 km/h Apex Commit'},
      {tStart: 0.58, tEnd: 0.70, name: 'Aero Flow Chicane', curvature: -0.013, advisory: 'High-G Chicane Complex'},
      {tStart: 0.79, tEnd: 0.87, name: 'Tailwind Corner', curvature: 0.011, advisory: '4th Gear Braking'},
      {tStart: 0.90, tEnd: 0.96, name: 'Final Chicane', curvature: -0.012, advisory: 'Final Chicane Launch'},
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
      {x: 36, y: 86},   // Pulse Crest Turn 1
      {x: 56, y: 52},   // Basin Esses (T3-T6)
      {x: 96, y: 24},   // Turn 7-9
      {x: 146, y: 22},  // Hairpin Turn 11
      {x: 214, y: 34},  // Long Back Straight
      {x: 222, y: 68},  // Turn 12 Braking -> Arena T13-15
      {x: 184, y: 94},  // Triple-Apex T16-18
      {x: 132, y: 100}, // Turn 19-20
    ],
    corners: [
      {tStart: 0.06, tEnd: 0.14, name: 'Pulse Crest (Turn 1)', curvature: -0.016, advisory: '41 m Steep Uphill Blind Apex'},
      {tStart: 0.18, tEnd: 0.31, name: 'Basin Esses (T3–T6)', curvature: 0.012, advisory: '5th Gear Direction Changes'},
      {tStart: 0.44, tEnd: 0.53, name: 'Hairpin Turn 11', curvature: -0.016, advisory: '1st/2nd Gear Back Straight Exit'},
      {tStart: 0.68, tEnd: 0.79, name: 'Arena Complex (T12–T15)', curvature: 0.014, advisory: 'Technical Infield Braking'},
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
  const safeTrackId = normalizeRaceTrackId(trackId);
  const safeTNorm = Number.isFinite(tNorm) ? tNorm : 0;
  const def = TRACK_DEFINITIONS[safeTrackId];
  const pts = def.outlinePoints;
  const n = pts.length;
  const wrapped = ((safeTNorm % 1) + 1) % 1;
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
  if (!Number.isFinite(sMeters)) return 0;
  const safeTrackId = normalizeRaceTrackId(trackId);
  const preset = RACE_TRACK_PRESETS[safeTrackId];
  const def = TRACK_DEFINITIONS[safeTrackId];
  const tNorm = wrapNorm(sMeters / Math.max(1, preset.simLengthM));
  const phi = tNorm * Math.PI * 2;
  let sum = 0;
  for (const w of def.elevationWaves) {
    sum += Math.sin(phi * w.freq + w.phase) * w.amp;
  }
  return sum * def.elevationScaleM;
}

export interface RaceCurveFrame {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Re-expresses a sampled track frame relative to a newer origin frame.
 * This lets the race curve lookup be reused as the player advances instead of
 * rebuilding the full curvature integration table every rendered frame.
 */
export function rebaseRaceCurveFrame(
  target: Readonly<RaceCurveFrame>,
  origin: Readonly<RaceCurveFrame>,
  out: RaceCurveFrame
): RaceCurveFrame {
  const targetX = Number.isFinite(target.x) ? target.x : 0;
  const targetZ = Number.isFinite(target.z) ? target.z : 0;
  const originX = Number.isFinite(origin.x) ? origin.x : 0;
  const originZ = Number.isFinite(origin.z) ? origin.z : 0;
  const targetYaw = Number.isFinite(target.yaw) ? target.yaw : 0;
  const originYaw = Number.isFinite(origin.yaw) ? origin.yaw : 0;
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const cosYaw = Math.cos(originYaw);
  const sinYaw = Math.sin(originYaw);
  out.x = dx * cosYaw - dz * sinYaw;
  out.z = dx * sinYaw + dz * cosYaw;
  let yawDelta = targetYaw - originYaw;
  yawDelta = ((yawDelta + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  out.yaw = yawDelta;
  return out;
}

/**
 * Evaluates analytical signed track curvature (radians per meter) at sMeters.
 * Positive curvature turns the road right; negative turns left.
 */
export function evaluateRaceTrackCurvature(sMeters: number, trackId: RaceTrackId): number {
  if (!Number.isFinite(sMeters)) return 0;
  const safeTrackId = normalizeRaceTrackId(trackId);
  const preset = RACE_TRACK_PRESETS[safeTrackId];
  const def = TRACK_DEFINITIONS[safeTrackId];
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
 * Samples circuit curvature from a compact per-track lookup table.
 *
 * AI corner probes and the curved-road renderer query the same smooth curve many
 * times per frame. A 2m table with linear interpolation keeps those hot paths
 * deterministic while avoiding repeated trigonometry and corner scans.
 */
const RACE_CURVATURE_LOOKUP_STEP_M = 2;
interface RaceCurvatureLookup {
  stepM: number;
  sampleCount: number;
  values: Float32Array;
}
const raceCurvatureLookups = new Map<RaceTrackId, RaceCurvatureLookup>();

export function sampleRaceTrackCurvature(sMeters: number, trackId: RaceTrackId): number {
  if (!Number.isFinite(sMeters)) return 0;
  const safeTrackId = normalizeRaceTrackId(trackId);
  const preset = RACE_TRACK_PRESETS[safeTrackId];
  const loopLengthM = Math.max(1, preset.simLengthM);
  let lookup = raceCurvatureLookups.get(safeTrackId);

  if (!lookup) {
    const sampleCount = Math.max(2, Math.ceil(loopLengthM / RACE_CURVATURE_LOOKUP_STEP_M));
    const stepM = loopLengthM / sampleCount;
    const values = new Float32Array(sampleCount + 1);
    for (let i = 0; i < sampleCount; i++) {
      values[i] = evaluateRaceTrackCurvature(i * stepM, safeTrackId);
    }
    // Explicitly close the table to make interpolation seamless at Start/Finish.
    values[sampleCount] = values[0];
    lookup = {stepM, sampleCount, values};
    raceCurvatureLookups.set(safeTrackId, lookup);
  }

  const wrappedS = ((sMeters % loopLengthM) + loopLengthM) % loopLengthM;
  const samplePosition = wrappedS / lookup.stepM;
  const index = Math.min(lookup.sampleCount - 1, Math.floor(samplePosition));
  const fraction = samplePosition - index;
  const from = lookup.values[index];
  return from + (lookup.values[index + 1] - from) * fraction;
}

/**
 * Returns the nearest upcoming or active famous corner callout for HUD telemetry.
 */
export function getRaceTrackSectorInfo(
  sMeters: number,
  trackId: RaceTrackId
): {cornerName: string; advisory: string; upcomingCurvature: number} {
  const safeTrackId = normalizeRaceTrackId(trackId);
  if (!Number.isFinite(sMeters)) {
    return {
      cornerName: 'Main Straight · Full Throttle',
      advisory: 'Clean Slipstream Sector',
      upcomingCurvature: 0.002,
    };
  }
  const preset = RACE_TRACK_PRESETS[safeTrackId];
  const def = TRACK_DEFINITIONS[safeTrackId];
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

