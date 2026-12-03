import {CAR_PRESETS} from '../constants';
import type {CarId} from '../types';
import type {CarDesignOption} from '../sim/carCustomization';

export type FrontDesignCategory = 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM' | 'Traffic';

export type FrontFaceShape =
  | 'catamaran_twin_keel'
  | 'razor_needle'
  | 'hammerhead_flat'
  | 'monolith_vertical'
  | 'stepped_gt_brow'
  | 'sculpted_arch_coupe'
  | 'delta_arrow_wedge'
  | 'bullnose_fastback'
  | 'fortress_prow'
  | 'low_sling_tunnel'
  | 'aero_bridge_nose'
  | 'broad_sculpted_saloon'
  | 'super_scuderia_beak'
  | 'super_gt_widebody_arch'
  | 'super_teardrop_canopy'
  | 'super_endurance_blade'
  | 'luxury_coach_crest'
  | 'jdm_box_flare_dam'
  | 'jdm_shark_touge'
  | 'jdm_widebody_drift_prow'
  | 'jdm_rally_hood_brow';

export type GrilleShapeStyle =
  | 'horizon_forged_blade'
  | 'vortex_arch_kite'
  | 'split_prism_catamaran'
  | 'twin_fang_tunnel'
  | 'delta_spear_jaw'
  | 'venturi_hammer_slot'
  | 'chevron_wing_bridge'
  | 'concealed_shutter_visor'
  | 'triple_cell_turbine'
  | 'arrow_split_nostril'
  | 'scalloped_jet_mouth'
  | 'gt_wide_crescent'
  | 'sculpted_twin_keel'
  | 'gt_cup_trapezoid'
  | 'wide_louvre_dam'
  | 'blade_slot_nose'
  | 'serrated_apex_jaw'
  | 'lm_endurance_mouth'
  | 'wave_gullwing_grille'
  | 'twin_intake_race'
  | 'pinched_vortex_gt'
  | 'monolith_waterfall'
  | 'illuminated_piano_grille'
  | 'bastion_armor_portico'
  | 'stepped_cathedral_frame'
  | 'colossus_rib_shield'
  | 'belgravia_crown_mesh'
  | 'savile_crosshatch_crest'
  | 'henley_gt_oval'
  | 'cambria_horizon_vane'
  | 'lario_body_slat'
  | 'brenner_shield_visor'
  | 'greif_twin_octa'
  | 'akira_hex_turbine'
  | 'touring_hex_slat'
  | 'estate_twin_bar'
  | 'aero_crossover_slot'
  | 'atelier_crown_arch'
  | 'hakone_slat_visor'
  | 'suisei_oval_intercooler'
  | 'kaze_smile_intake'
  | 'hayate_drift_mouth'
  | 'raiju_split_intercooler'
  | 'arashi_rally_hex'
  | 'rekka_trapezoid_dam'
  | 'hibiki_mesh_brow'
  | 'kurokaze_box_dam'
  | 'sora_wide_blade';

export type GrillePatternStyle =
  | 'vertical_slats'
  | 'horizontal_louvers'
  | 'diamond_lattice'
  | 'aero_teeth'
  | 'split_wing_blade'
  | 'honeycomb_bar'
  | 'open_venturi'
  | 'twin_bridge';

export type HeadlightDesignStyle =
  | 'lumiere_razor_spear'
  | 'solen_twin_halo_rings'
  | 'skagen_triple_blade_tier'
  | 'couronne_quad_micro_matrix'
  | 'breva_chevron_claw'
  | 'stratum_orbital_arc'
  | 'kalmar_cross_x_prism'
  | 'astrale_horizon_visor_bar'
  | 'cairn_stacked_vertical_pods'
  | 'grat9_swept_drl_blade'
  | 'mojave_split_brow_and_pod'
  | 'rubino_sleek_eyelid_slit'
  | 'severn_c_clamp_turbine'
  | 'karst_recessed_round_cowl'
  | 'kamm_teardrop_ridge'
  | 'raijin_boomerang_fang'
  | 'saetta_stepped_lightning'
  | 'redrock_endurance_quad_stack'
  | 'riptide_trident_spears'
  | 'sturm_hex_triple_lens'
  | 'svelto_slanted_twin_jewels'
  | 'palladian_monolith_frame'
  | 'nocturne_split_twin_slit'
  | 'bastion_armor_quad_bracket'
  | 'archon_double_l_crystal'
  | 'colossus_stacked_suv_cubes'
  | 'belgravia_twin_oval_halos'
  | 'savile_stepped_halo_quad'
  | 'henley_single_crystal_ring'
  | 'cambria_wing_orb_blade'
  | 'lario_central_spear_eye'
  | 'brenner_dual_edge_louver'
  | 'greif_u_cradle_twin_pod'
  | 'akira_triple_prism_brow'
  | 'hakone_semi_popup'
  | 'suisei_quad_orb_pod'
  | 'kaze_sleek_projector_bar'
  | 'hayate_triple_slant_led'
  | 'raiju_twin_blade_quad'
  | 'arashi_c_clamp_rally'
  | 'rekka_shark_slit_brow'
  | 'hibiki_crystal_block'
  | 'kurokaze_tri_slash_eye'
  | 'sora_flush_ribbon_lens';

export type HoodDesignStyle =
  | 'smooth_crest'
  | 'center_spine_ridge'
  | 'power_dome'
  | 'twin_naca_ducts'
  | 'deep_s_duct'
  | 'twin_louver_extractors'
  | 'v_scallop_channel'
  | 'dual_muscle_bulges'
  | 'triple_gill_slits'
  | 'clamshell_nostrils'
  | 'cowl_bridge_extractor'
  | 'armored_plateau_ribs'
  | 'coach_crest_crease'
  | 'luxury_silk_contour'
  | 'luxury_monolith_bonnet'
  | 'boxer_top_scoop'
  | 'touge_offset_vents';

export type IntakeDesignStyle =
  | 'wing_curtains'
  | 'vertical_air_blades'
  | 'triangular_delta'
  | 'twin_strake_pockets'
  | 'stepped_radar_pods'
  | 'open_venturi_tunnels'
  | 'vertical_fang_dams'
  | 'diagonal_turbo_scoops'
  | 'hex_fog_clusters'
  | 'flush_side_slots'
  | 'louvered_brake_ducts'
  | 'swept_cheek_scoops'
  | 'sculpted_gt_cheeks'
  | 'executive_chromed_curtains'
  | 'luxury_satin_curtains'
  | 'rally_fog_bezels'
  | 'drift_fmic_wing_ducts';

export type BumperLineStyle =
  | 'clean_wrap'
  | 'stepped_brow_lip'
  | 'central_keel_splitter'
  | 'twin_cheek_pillars'
  | 'horizontal_aero_whiskers'
  | 'armored_skid_frame'
  | 'super_gt_chin_bridge'
  | 'luxury_valance_bar'
  | 'luxury_clean_apron'
  | 'jdm_drift_canard_lip'
  | 'jdm_touge_chin_bar';

export type SplitterDesignStyle =
  | 'forged_endplate_wing'
  | 'twin_keel_fang_lip'
  | 'stepped_gt_blade'
  | 'catamaran_canoe_wing'
  | 'body_chin_spoiler'
  | 'triple_strake_diffuser'
  | 'arrow_v_plow'
  | 'chrome_lower_beam'
  | 'luxury_satin_blade'
  | 'suv_aluminum_skid'
  | 'minimal_aero_lip'
  | 'super_gt_winglet_blade'
  | 'luxury_valance_trim'
  | 'jdm_lip_winglets';

export type FrontTrimFinish = 'chrome' | 'dark_chrome' | 'carbon' | 'brushed_alum' | 'body';

export type FrontPowertrainKind =
  | 'petrol'
  | 'diesel'
  | 'turbo'
  | 'v6'
  | 'v8'
  | 'hybrid'
  | 'electric';

export type FrontPerformanceTier = 'touring' | 'sport' | 'track' | 'hyper';

export interface FrontFaceProportions {
  noseShape: FrontFaceShape;
  noseHeightOffsetM: number;
  noseTaper: number;
  cornerPullM: number;
  noseUpperRakeM: number;
  noseUnderRakeM: number;
  fenderCrestBoost: number;
  hoodCrownBoost: number;
  hoodPowExp: number;
  frontApexBiasY: number;
}

export interface FrontGrilleConfig {
  style: GrilleShapeStyle;
  pattern: GrillePatternStyle;
  widthRatio: number;
  heightM: number;
  yOffsetM: number;
  depthM: number;
  finish: FrontTrimFinish;
  accentBars: number;
}

export interface FrontHeadlightConfig {
  style: HeadlightDesignStyle;
  widthM: number;
  heightM: number;
  uFrac: number;
  zOffsetM: number;
  yLiftM: number;
  yawAbs: number;
  pitchScale: number;
  rollAbs: number;
  housingFinish: 'trim' | 'chrome' | 'dark_chrome';
}

export interface FrontHoodConfig {
  style: HoodDesignStyle;
  ventWidthScale: number;
  ventOffsetZ: number;
  hasFenderLouvers?: boolean;
}

export interface FrontIntakeConfig {
  style: IntakeDesignStyle;
  widthRatio: number;
  heightM: number;
  yOffsetM: number;
  finish: FrontTrimFinish;
  hasCanards?: boolean;
}

export interface FrontBumperConfig {
  style: BumperLineStyle;
  browLipM: number;
  chinBridgeM: number;
}

export interface FrontSplitterConfig {
  style: SplitterDesignStyle;
  widthRatio: number;
  depthM: number;
  protrusionM: number;
  finish: FrontTrimFinish;
}

export interface FrontDesignProfile {
  id: string;
  category?: FrontDesignCategory;
  powerHp?: number;
  powertrain: FrontPowertrainKind;
  performanceTier: FrontPerformanceTier;
  hasIntercooler?: boolean;
  hasHybridCoolingDam?: boolean;
  isClosedEvNose?: boolean;
  face: FrontFaceProportions;
  grille: FrontGrilleConfig;
  headlight: FrontHeadlightConfig;
  hood: FrontHoodConfig;
  intake: FrontIntakeConfig;
  bumper: FrontBumperConfig;
  splitter: FrontSplitterConfig;
}

export const CAR_FRONT_PROFILES: Record<CarId, FrontDesignProfile> = {
  bellerive_lumiere: {
    id: 'front_bellerive_lumiere',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'bullnose_fastback',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.86,
      cornerPullM: 0.078,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.78,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'horizon_forged_blade',
      pattern: 'split_wing_blade',
      widthRatio: 1.18,
      heightM: 0.195,
      yOffsetM: 0.026,
      depthM: 0.074,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'lumiere_razor_spear',
      widthM: 0.36,
      heightM: 0.038,
      uFrac: 0.66,
      zOffsetM: 0.08,
      yLiftM: -0.002,
      yawAbs: 0.25,
      pitchScale: 0.42,
      rollAbs: 0.06,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 1.0,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'wing_curtains',
      widthRatio: 0.24,
      heightM: 0.096,
      yOffsetM: -0.018,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.020,
    },
    splitter: {
      style: 'luxury_valance_trim',
      widthRatio: 0.93,
      depthM: 0.19,
      protrusionM: 0.042,
      finish: 'dark_chrome',
    },
  },

  veltari_solen: {
    id: 'front_veltari_solen',
    powertrain: 'turbo',
    performanceTier: 'hyper',
    hasIntercooler: true,
    face: {
      noseShape: 'catamaran_twin_keel',
      noseHeightOffsetM: 0.001,
      noseTaper: 0.74,
      cornerPullM: 0.094,
      noseUpperRakeM: 0.030,
      noseUnderRakeM: 0.025,
      fenderCrestBoost: 0.022,
      hoodCrownBoost: 0.008,
      hoodPowExp: 0.76,
      frontApexBiasY: 0.48,
    },
    grille: {
      style: 'split_prism_catamaran',
      pattern: 'twin_bridge',
      widthRatio: 1.24,
      heightM: 0.168,
      yOffsetM: 0.0,
      depthM: 0.068,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'solen_twin_halo_rings',
      widthM: 0.25,
      heightM: 0.044,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.46,
      rollAbs: 0.05,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'twin_naca_ducts',
      ventWidthScale: 1.04,
      ventOffsetZ: -0.10,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'open_venturi_tunnels',
      widthRatio: 0.48,
      heightM: 0.132,
      yOffsetM: -0.008,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'central_keel_splitter',
      browLipM: 0.012,
      chinBridgeM: 0.034,
    },
    splitter: {
      style: 'catamaran_canoe_wing',
      widthRatio: 0.96,
      depthM: 0.23,
      protrusionM: 0.088,
      finish: 'carbon',
    },
  },

  nordmark_skagen: {
    id: 'front_nordmark_skagen',
    powertrain: 'turbo',
    performanceTier: 'hyper',
    hasIntercooler: true,
    face: {
      noseShape: 'aero_bridge_nose',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.75,
      cornerPullM: 0.096,
      noseUpperRakeM: 0.030,
      noseUnderRakeM: 0.025,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.004,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.49,
    },
    grille: {
      style: 'twin_fang_tunnel',
      pattern: 'aero_teeth',
      widthRatio: 1.32,
      heightM: 0.160,
      yOffsetM: -0.004,
      depthM: 0.070,
      finish: 'carbon',
      accentBars: 4,
    },
    headlight: {
      style: 'skagen_triple_blade_tier',
      widthM: 0.27,
      heightM: 0.044,
      uFrac: 0.65,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.28,
      pitchScale: 0.45,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'deep_s_duct',
      ventWidthScale: 1.20,
      ventOffsetZ: -0.14,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'vertical_air_blades',
      widthRatio: 0.46,
      heightM: 0.148,
      yOffsetM: 0.012,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'twin_cheek_pillars',
      browLipM: 0.014,
      chinBridgeM: 0.026,
    },
    splitter: {
      style: 'triple_strake_diffuser',
      widthRatio: 0.97,
      depthM: 0.24,
      protrusionM: 0.090,
      finish: 'carbon',
    },
  },

  bellerive_couronne: {
    id: 'front_bellerive_couronne',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: false,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'aero_bridge_nose',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.77,
      cornerPullM: 0.092,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.024,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.50,
    },
    grille: {
      style: 'vortex_arch_kite',
      pattern: 'horizontal_louvers',
      widthRatio: 0.46,
      heightM: 0.24,
      yOffsetM: 0.040,
      depthM: 0.068,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'couronne_quad_micro_matrix',
      widthM: 0.26,
      heightM: 0.038,
      uFrac: 0.66,
      zOffsetM: 0.085,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.44,
      rollAbs: 0.06,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'cowl_bridge_extractor',
      ventWidthScale: 1.04,
      ventOffsetZ: -0.08,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'vertical_air_blades',
      widthRatio: 0.54,
      heightM: 0.134,
      yOffsetM: 0.016,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'twin_cheek_pillars',
      browLipM: 0.016,
      chinBridgeM: 0.024,
    },
    splitter: {
      style: 'arrow_v_plow',
      widthRatio: 0.96,
      depthM: 0.22,
      protrusionM: 0.084,
      finish: 'carbon',
    },
  },

  valcaro_breva: {
    id: 'front_valcaro_breva',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: false,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'delta_arrow_wedge',
      noseHeightOffsetM: 0.001,
      noseTaper: 0.71,
      cornerPullM: 0.100,
      noseUpperRakeM: 0.032,
      noseUnderRakeM: 0.026,
      fenderCrestBoost: 0.022,
      hoodCrownBoost: 0.004,
      hoodPowExp: 0.78,
      frontApexBiasY: 0.47,
    },
    grille: {
      style: 'delta_spear_jaw',
      pattern: 'open_venturi',
      widthRatio: 1.24,
      heightM: 0.138,
      yOffsetM: 0.004,
      depthM: 0.068,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'breva_chevron_claw',
      widthM: 0.26,
      heightM: 0.042,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: -0.022,
      yawAbs: 0.27,
      pitchScale: 0.46,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'v_scallop_channel',
      ventWidthScale: 1.08,
      ventOffsetZ: -0.14,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'vertical_fang_dams',
      widthRatio: 0.50,
      heightM: 0.140,
      yOffsetM: 0.004,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'central_keel_splitter',
      browLipM: 0.015,
      chinBridgeM: 0.036,
    },
    splitter: {
      style: 'arrow_v_plow',
      widthRatio: 0.96,
      depthM: 0.23,
      protrusionM: 0.094,
      finish: 'carbon',
    },
  },

  morven_stratum: {
    id: 'front_morven_stratum',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: false,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'low_sling_tunnel',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.70,
      cornerPullM: 0.098,
      noseUpperRakeM: 0.030,
      noseUnderRakeM: 0.026,
      fenderCrestBoost: 0.024,
      hoodCrownBoost: 0.0,
      hoodPowExp: 0.76,
      frontApexBiasY: 0.46,
    },
    grille: {
      style: 'venturi_hammer_slot',
      pattern: 'split_wing_blade',
      widthRatio: 1.22,
      heightM: 0.128,
      yOffsetM: -0.004,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'stratum_orbital_arc',
      widthM: 0.26,
      heightM: 0.046,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.28,
      pitchScale: 0.48,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'cowl_bridge_extractor',
      ventWidthScale: 1.20,
      ventOffsetZ: -0.16,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'open_venturi_tunnels',
      widthRatio: 0.48,
      heightM: 0.132,
      yOffsetM: 0.002,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'twin_cheek_pillars',
      browLipM: 0.010,
      chinBridgeM: 0.030,
    },
    splitter: {
      style: 'catamaran_canoe_wing',
      widthRatio: 0.98,
      depthM: 0.24,
      protrusionM: 0.092,
      finish: 'carbon',
    },
  },

  nordmark_kalmar: {
    id: 'front_nordmark_kalmar',
    powertrain: 'v8',
    performanceTier: 'hyper',
    hasIntercooler: false,
    face: {
      noseShape: 'delta_arrow_wedge',
      noseHeightOffsetM: 0.003,
      noseTaper: 0.76,
      cornerPullM: 0.090,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.024,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.010,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.50,
    },
    grille: {
      style: 'chevron_wing_bridge',
      pattern: 'diamond_lattice',
      widthRatio: 1.16,
      heightM: 0.156,
      yOffsetM: 0.004,
      depthM: 0.064,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'kalmar_cross_x_prism',
      widthM: 0.25,
      heightM: 0.042,
      uFrac: 0.65,
      zOffsetM: 0.085,
      yLiftM: -0.020,
      yawAbs: 0.25,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'v_scallop_channel',
      ventWidthScale: 1.04,
      ventOffsetZ: -0.08,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'open_venturi_tunnels',
      widthRatio: 0.46,
      heightM: 0.128,
      yOffsetM: -0.004,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'central_keel_splitter',
      browLipM: 0.014,
      chinBridgeM: 0.022,
    },
    splitter: {
      style: 'triple_strake_diffuser',
      widthRatio: 0.95,
      depthM: 0.22,
      protrusionM: 0.084,
      finish: 'carbon',
    },
  },

  veltari_astrale: {
    id: 'front_veltari_astrale',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: false,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'razor_needle',
      noseHeightOffsetM: 0.001,
      noseTaper: 0.72,
      cornerPullM: 0.094,
      noseUpperRakeM: 0.030,
      noseUnderRakeM: 0.024,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.006,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.48,
    },
    grille: {
      style: 'concealed_shutter_visor',
      pattern: 'honeycomb_bar',
      widthRatio: 1.14,
      heightM: 0.118,
      yOffsetM: -0.008,
      depthM: 0.060,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'astrale_horizon_visor_bar',
      widthM: 0.34,
      heightM: 0.030,
      uFrac: 0.58,
      zOffsetM: 0.08,
      yLiftM: 0.002,
      yawAbs: 0.20,
      pitchScale: 0.44,
      rollAbs: 0.04,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'twin_naca_ducts',
      ventWidthScale: 1.00,
      ventOffsetZ: -0.06,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'vertical_air_blades',
      widthRatio: 0.44,
      heightM: 0.122,
      yOffsetM: 0.0,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'central_keel_splitter',
      browLipM: 0.010,
      chinBridgeM: 0.020,
    },
    splitter: {
      style: 'catamaran_canoe_wing',
      widthRatio: 0.94,
      depthM: 0.21,
      protrusionM: 0.078,
      finish: 'carbon',
    },
  },

  morven_cairn: {
    id: 'front_morven_cairn',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: true,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'catamaran_twin_keel',
      noseHeightOffsetM: 0.003,
      noseTaper: 0.74,
      cornerPullM: 0.094,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.025,
      fenderCrestBoost: 0.022,
      hoodCrownBoost: 0.006,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.50,
    },
    grille: {
      style: 'triple_cell_turbine',
      pattern: 'honeycomb_bar',
      widthRatio: 1.22,
      heightM: 0.156,
      yOffsetM: 0.002,
      depthM: 0.064,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'cairn_stacked_vertical_pods',
      widthM: 0.17,
      heightM: 0.046,
      uFrac: 0.68,
      zOffsetM: 0.09,
      yLiftM: -0.016,
      yawAbs: 0.26,
      pitchScale: 0.46,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'deep_s_duct',
      ventWidthScale: 1.06,
      ventOffsetZ: -0.08,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'triangular_delta',
      widthRatio: 0.46,
      heightM: 0.136,
      yOffsetM: 0.002,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'twin_cheek_pillars',
      browLipM: 0.014,
      chinBridgeM: 0.026,
    },
    splitter: {
      style: 'triple_strake_diffuser',
      widthRatio: 0.96,
      depthM: 0.23,
      protrusionM: 0.088,
      finish: 'carbon',
    },
  },

  tauern_grat9: {
    id: 'front_tauern_grat9',
    powertrain: 'hybrid',
    performanceTier: 'hyper',
    hasIntercooler: false,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'razor_needle',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.73,
      cornerPullM: 0.094,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.024,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.008,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.50,
    },
    grille: {
      style: 'arrow_split_nostril',
      pattern: 'horizontal_louvers',
      widthRatio: 1.12,
      heightM: 0.130,
      yOffsetM: -0.004,
      depthM: 0.062,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'grat9_swept_drl_blade',
      widthM: 0.26,
      heightM: 0.038,
      uFrac: 0.65,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'v_scallop_channel',
      ventWidthScale: 1.02,
      ventOffsetZ: -0.08,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'vertical_fang_dams',
      widthRatio: 0.46,
      heightM: 0.128,
      yOffsetM: -0.006,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'twin_cheek_pillars',
      browLipM: 0.015,
      chinBridgeM: 0.024,
    },
    splitter: {
      style: 'arrow_v_plow',
      widthRatio: 0.95,
      depthM: 0.22,
      protrusionM: 0.084,
      finish: 'carbon',
    },
  },

  caldera_mojave: {
    id: 'front_caldera_mojave',
    powertrain: 'turbo',
    performanceTier: 'hyper',
    hasIntercooler: true,
    face: {
      noseShape: 'delta_arrow_wedge',
      noseHeightOffsetM: 0.003,
      noseTaper: 0.74,
      cornerPullM: 0.092,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.025,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.010,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.50,
    },
    grille: {
      style: 'scalloped_jet_mouth',
      pattern: 'aero_teeth',
      widthRatio: 1.36,
      heightM: 0.194,
      yOffsetM: 0.0,
      depthM: 0.072,
      finish: 'carbon',
      accentBars: 5,
    },
    headlight: {
      style: 'mojave_split_brow_and_pod',
      widthM: 0.29,
      heightM: 0.034,
      uFrac: 0.66,
      zOffsetM: 0.085,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'deep_s_duct',
      ventWidthScale: 1.16,
      ventOffsetZ: -0.08,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'triangular_delta',
      widthRatio: 0.50,
      heightM: 0.144,
      yOffsetM: 0.004,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'central_keel_splitter',
      browLipM: 0.014,
      chinBridgeM: 0.028,
    },
    splitter: {
      style: 'triple_strake_diffuser',
      widthRatio: 0.97,
      depthM: 0.24,
      protrusionM: 0.092,
      finish: 'carbon',
    },
  },

  veltari_rubino: {
    id: 'front_veltari_rubino',
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_scuderia_beak',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.83,
      cornerPullM: 0.082,
      noseUpperRakeM: 0.025,
      noseUnderRakeM: 0.021,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.53,
    },
    grille: {
      style: 'gt_wide_crescent',
      pattern: 'split_wing_blade',
      widthRatio: 1.34,
      heightM: 0.138,
      yOffsetM: -0.004,
      depthM: 0.066,
      finish: 'body',
      accentBars: 2,
    },
    headlight: {
      style: 'rubino_sleek_eyelid_slit',
      widthM: 0.28,
      heightM: 0.044,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.46,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'twin_louver_extractors',
      ventWidthScale: 1.0,
      ventOffsetZ: -0.14,
    },
    intake: {
      style: 'twin_strake_pockets',
      widthRatio: 0.42,
      heightM: 0.124,
      yOffsetM: -0.006,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'horizontal_aero_whiskers',
      browLipM: 0.012,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'forged_endplate_wing',
      widthRatio: 0.94,
      depthM: 0.21,
      protrusionM: 0.068,
      finish: 'carbon',
    },
  },

  morven_severn: {
    id: 'front_morven_severn',
    powertrain: 'turbo',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'super_scuderia_beak',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.82,
      cornerPullM: 0.082,
      noseUpperRakeM: 0.025,
      noseUnderRakeM: 0.021,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'sculpted_twin_keel',
      pattern: 'twin_bridge',
      widthRatio: 1.24,
      heightM: 0.155,
      yOffsetM: 0.0,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'severn_c_clamp_turbine',
      widthM: 0.26,
      heightM: 0.056,
      uFrac: 0.65,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.25,
      pitchScale: 0.46,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'clamshell_nostrils',
      ventWidthScale: 0.96,
      ventOffsetZ: -0.06,
    },
    intake: {
      style: 'sculpted_gt_cheeks',
      widthRatio: 0.44,
      heightM: 0.132,
      yOffsetM: -0.002,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'super_gt_chin_bridge',
      browLipM: 0.012,
      chinBridgeM: 0.026,
    },
    splitter: {
      style: 'twin_keel_fang_lip',
      widthRatio: 0.94,
      depthM: 0.21,
      protrusionM: 0.070,
      finish: 'carbon',
    },
  },

  tauern_karst6: {
    id: 'front_tauern_karst6',
    powertrain: 'petrol',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_teardrop_canopy',
      noseHeightOffsetM: 0.012,
      noseTaper: 0.84,
      cornerPullM: 0.080,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.010,
      hoodPowExp: 0.86,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'gt_cup_trapezoid',
      pattern: 'honeycomb_bar',
      widthRatio: 1.24,
      heightM: 0.172,
      yOffsetM: -0.006,
      depthM: 0.062,
      finish: 'carbon',
      accentBars: 4,
    },
    headlight: {
      style: 'karst_recessed_round_cowl',
      widthM: 0.22,
      heightM: 0.058,
      uFrac: 0.65,
      zOffsetM: 0.095,
      yLiftM: -0.016,
      yawAbs: 0.24,
      pitchScale: 0.46,
      rollAbs: 0.04,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'twin_louver_extractors',
      ventWidthScale: 1.02,
      ventOffsetZ: -0.14,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'louvered_brake_ducts',
      widthRatio: 0.44,
      heightM: 0.128,
      yOffsetM: -0.008,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'stepped_brow_lip',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'forged_endplate_wing',
      widthRatio: 0.94,
      depthM: 0.22,
      protrusionM: 0.072,
      finish: 'carbon',
    },
  },

  tauern_kamm: {
    id: 'front_tauern_kamm',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'super_teardrop_canopy',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.85,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.019,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'wide_louvre_dam',
      pattern: 'horizontal_louvers',
      widthRatio: 1.16,
      heightM: 0.128,
      yOffsetM: -0.010,
      depthM: 0.058,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'kamm_teardrop_ridge',
      widthM: 0.22,
      heightM: 0.054,
      uFrac: 0.65,
      zOffsetM: 0.095,
      yLiftM: -0.018,
      yawAbs: 0.23,
      pitchScale: 0.46,
      rollAbs: 0.04,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'clamshell_nostrils',
      ventWidthScale: 0.92,
      ventOffsetZ: -0.02,
    },
    intake: {
      style: 'swept_cheek_scoops',
      widthRatio: 0.40,
      heightM: 0.114,
      yOffsetM: -0.012,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'horizontal_aero_whiskers',
      browLipM: 0.010,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'stepped_gt_blade',
      widthRatio: 0.91,
      depthM: 0.19,
      protrusionM: 0.058,
      finish: 'dark_chrome',
    },
  },

  kurogane_raijin: {
    id: 'front_kurogane_raijin',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'super_endurance_blade',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.84,
      cornerPullM: 0.078,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'blade_slot_nose',
      pattern: 'twin_bridge',
      widthRatio: 1.12,
      heightM: 0.136,
      yOffsetM: -0.012,
      depthM: 0.058,
      finish: 'dark_chrome',
      accentBars: 2,
    },
    headlight: {
      style: 'raijin_boomerang_fang',
      widthM: 0.26,
      heightM: 0.056,
      uFrac: 0.65,
      zOffsetM: 0.08,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.44,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'twin_louver_extractors',
      ventWidthScale: 0.92,
      ventOffsetZ: -0.04,
    },
    intake: {
      style: 'swept_cheek_scoops',
      widthRatio: 0.40,
      heightM: 0.120,
      yOffsetM: -0.012,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'super_gt_chin_bridge',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'stepped_gt_blade',
      widthRatio: 0.92,
      depthM: 0.20,
      protrusionM: 0.060,
      finish: 'carbon',
    },
  },

  valcaro_saetta: {
    id: 'front_valcaro_saetta',
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_endurance_blade',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.81,
      cornerPullM: 0.086,
      noseUpperRakeM: 0.026,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.008,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.52,
    },
    grille: {
      style: 'serrated_apex_jaw',
      pattern: 'aero_teeth',
      widthRatio: 1.24,
      heightM: 0.138,
      yOffsetM: 0.0,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'saetta_stepped_lightning',
      widthM: 0.25,
      heightM: 0.054,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.46,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'clamshell_nostrils',
      ventWidthScale: 0.98,
      ventOffsetZ: -0.10,
    },
    intake: {
      style: 'sculpted_gt_cheeks',
      widthRatio: 0.46,
      heightM: 0.134,
      yOffsetM: -0.002,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'super_gt_chin_bridge',
      browLipM: 0.014,
      chinBridgeM: 0.030,
    },
    splitter: {
      style: 'super_gt_winglet_blade',
      widthRatio: 0.95,
      depthM: 0.22,
      protrusionM: 0.078,
      finish: 'carbon',
    },
  },

  caldera_redrock: {
    id: 'front_caldera_redrock',
    powertrain: 'v6',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'super_scuderia_beak',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.82,
      cornerPullM: 0.084,
      noseUpperRakeM: 0.025,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.020,
      hoodCrownBoost: 0.008,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'lm_endurance_mouth',
      pattern: 'open_venturi',
      widthRatio: 1.28,
      heightM: 0.156,
      yOffsetM: -0.004,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 2,
    },
    headlight: {
      style: 'redrock_endurance_quad_stack',
      widthM: 0.24,
      heightM: 0.058,
      uFrac: 0.65,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.25,
      pitchScale: 0.46,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'power_dome',
      ventWidthScale: 1.10,
      ventOffsetZ: -0.14,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'louvered_brake_ducts',
      widthRatio: 0.44,
      heightM: 0.128,
      yOffsetM: -0.004,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'stepped_brow_lip',
      browLipM: 0.015,
      chinBridgeM: 0.022,
    },
    splitter: {
      style: 'super_gt_winglet_blade',
      widthRatio: 0.96,
      depthM: 0.22,
      protrusionM: 0.076,
      finish: 'carbon',
    },
  },

  caldera_riptide: {
    id: 'front_caldera_riptide',
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_gt_widebody_arch',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.86,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.020,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.57,
    },
    grille: {
      style: 'wave_gullwing_grille',
      pattern: 'split_wing_blade',
      widthRatio: 1.24,
      heightM: 0.144,
      yOffsetM: 0.0,
      depthM: 0.066,
      finish: 'dark_chrome',
      accentBars: 2,
    },
    headlight: {
      style: 'riptide_trident_spears',
      widthM: 0.27,
      heightM: 0.052,
      uFrac: 0.65,
      zOffsetM: 0.085,
      yLiftM: 0.004,
      yawAbs: 0.24,
      pitchScale: 0.44,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'dual_muscle_bulges',
      ventWidthScale: 1.04,
      ventOffsetZ: -0.02,
    },
    intake: {
      style: 'twin_strake_pockets',
      widthRatio: 0.46,
      heightM: 0.126,
      yOffsetM: -0.002,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'horizontal_aero_whiskers',
      browLipM: 0.014,
      chinBridgeM: 0.020,
    },
    splitter: {
      style: 'twin_keel_fang_lip',
      widthRatio: 0.94,
      depthM: 0.21,
      protrusionM: 0.070,
      finish: 'carbon',
    },
  },

  eisenhart_sturm: {
    id: 'front_eisenhart_sturm',
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'super_gt_widebody_arch',
      noseHeightOffsetM: 0.010,
      noseTaper: 0.86,
      cornerPullM: 0.074,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.022,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.57,
    },
    grille: {
      style: 'twin_intake_race',
      pattern: 'horizontal_louvers',
      widthRatio: 1.26,
      heightM: 0.21,
      yOffsetM: -0.008,
      depthM: 0.064,
      finish: 'brushed_alum',
      accentBars: 3,
    },
    headlight: {
      style: 'sturm_hex_triple_lens',
      widthM: 0.27,
      heightM: 0.056,
      uFrac: 0.65,
      zOffsetM: 0.075,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.44,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'dual_muscle_bulges',
      ventWidthScale: 1.05,
      ventOffsetZ: -0.04,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'louvered_brake_ducts',
      widthRatio: 0.42,
      heightM: 0.124,
      yOffsetM: -0.010,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'super_gt_chin_bridge',
      browLipM: 0.014,
      chinBridgeM: 0.022,
    },
    splitter: {
      style: 'forged_endplate_wing',
      widthRatio: 0.95,
      depthM: 0.22,
      protrusionM: 0.068,
      finish: 'carbon',
    },
  },

  veltari_svelto: {
    id: 'front_veltari_svelto',
    powertrain: 'v6',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'super_teardrop_canopy',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.83,
      cornerPullM: 0.080,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'pinched_vortex_gt',
      pattern: 'diamond_lattice',
      widthRatio: 1.22,
      heightM: 0.162,
      yOffsetM: -0.002,
      depthM: 0.064,
      finish: 'dark_chrome',
      accentBars: 2,
    },
    headlight: {
      style: 'svelto_slanted_twin_jewels',
      widthM: 0.26,
      heightM: 0.052,
      uFrac: 0.65,
      zOffsetM: 0.085,
      yLiftM: 0.002,
      yawAbs: 0.25,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'power_dome',
      ventWidthScale: 0.95,
      ventOffsetZ: 0.0,
    },
    intake: {
      style: 'swept_cheek_scoops',
      widthRatio: 0.39,
      heightM: 0.118,
      yOffsetM: -0.008,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'stepped_brow_lip',
      browLipM: 0.012,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'stepped_gt_blade',
      widthRatio: 0.92,
      depthM: 0.20,
      protrusionM: 0.058,
      finish: 'carbon',
    },
  },

  margrave_palladian: {
    id: 'front_margrave_palladian',
    powertrain: 'v8',
    performanceTier: 'touring',
    hasIntercooler: true,
    face: {
      noseShape: 'monolith_vertical',
      noseHeightOffsetM: 0.020,
      noseTaper: 0.93,
      cornerPullM: 0.044,
      noseUpperRakeM: 0.018,
      noseUnderRakeM: 0.014,
      fenderCrestBoost: 0.008,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'monolith_waterfall',
      pattern: 'vertical_slats',
      widthRatio: 0.72,
      heightM: 0.40,
      yOffsetM: 0.0,
      depthM: 0.064,
      finish: 'brushed_alum',
      accentBars: 9,
    },
    headlight: {
      style: 'palladian_monolith_frame',
      widthM: 0.30,
      heightM: 0.038,
      uFrac: 0.64,
      zOffsetM: 0.04,
      yLiftM: 0.115,
      yawAbs: 0.06,
      pitchScale: 0.2,
      rollAbs: 0.0,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'luxury_monolith_bonnet',
      ventWidthScale: 0.90,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'stepped_radar_pods',
      widthRatio: 1.36,
      heightM: 0.070,
      yOffsetM: 0.052,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.010,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'luxury_satin_blade',
      widthRatio: 0.88,
      depthM: 0.16,
      protrusionM: 0.026,
      finish: 'brushed_alum',
    },
  },

  margrave_nocturne: {
    id: 'front_margrave_nocturne',
    powertrain: 'v8',
    performanceTier: 'touring',
    hasIntercooler: true,
    face: {
      noseShape: 'broad_sculpted_saloon',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.89,
      cornerPullM: 0.062,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'illuminated_piano_grille',
      pattern: 'vertical_slats',
      widthRatio: 0.84,
      heightM: 0.34,
      yOffsetM: -0.02,
      depthM: 0.062,
      finish: 'dark_chrome',
      accentBars: 7,
    },
    headlight: {
      style: 'nocturne_split_twin_slit',
      widthM: 0.30,
      heightM: 0.034,
      uFrac: 0.65,
      zOffsetM: 0.06,
      yLiftM: 0.004,
      yawAbs: 0.12,
      pitchScale: 0.38,
      rollAbs: 0.01,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 0.90,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'flush_side_slots',
      widthRatio: 0.32,
      heightM: 0.074,
      yOffsetM: -0.014,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.012,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.90,
      depthM: 0.17,
      protrusionM: 0.034,
      finish: 'dark_chrome',
    },
  },

  margrave_bastion: {
    id: 'front_margrave_bastion',
    powertrain: 'v8',
    performanceTier: 'touring',
    hasIntercooler: true,
    face: {
      noseShape: 'fortress_prow',
      noseHeightOffsetM: 0.022,
      noseTaper: 0.92,
      cornerPullM: 0.048,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.014,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.86,
      frontApexBiasY: 0.58,
    },
    grille: {
      style: 'bastion_armor_portico',
      pattern: 'vertical_slats',
      widthRatio: 0.86,
      heightM: 0.42,
      yOffsetM: 0.0,
      depthM: 0.068,
      finish: 'brushed_alum',
      accentBars: 7,
    },
    headlight: {
      style: 'bastion_armor_quad_bracket',
      widthM: 0.29,
      heightM: 0.042,
      uFrac: 0.66,
      zOffsetM: 0.04,
      yLiftM: 0.008,
      yawAbs: 0.08,
      pitchScale: 0.35,
      rollAbs: 0.0,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'luxury_monolith_bonnet',
      ventWidthScale: 1.0,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'luxury_satin_curtains',
      widthRatio: 0.34,
      heightM: 0.098,
      yOffsetM: 0.010,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_clean_apron',
      browLipM: 0.014,
      chinBridgeM: 0.022,
    },
    splitter: {
      style: 'suv_aluminum_skid',
      widthRatio: 0.88,
      depthM: 0.18,
      protrusionM: 0.032,
      finish: 'brushed_alum',
    },
  },

  eisenhart_archon: {
    id: 'front_eisenhart_archon',
    powertrain: 'v8',
    performanceTier: 'touring',
    hasIntercooler: true,
    face: {
      noseShape: 'broad_sculpted_saloon',
      noseHeightOffsetM: 0.014,
      noseTaper: 0.88,
      cornerPullM: 0.066,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'stepped_cathedral_frame',
      pattern: 'horizontal_louvers',
      widthRatio: 0.84,
      heightM: 0.28,
      yOffsetM: 0.0,
      depthM: 0.062,
      finish: 'dark_chrome',
      accentBars: 5,
    },
    headlight: {
      style: 'archon_double_l_crystal',
      widthM: 0.32,
      heightM: 0.036,
      uFrac: 0.65,
      zOffsetM: 0.07,
      yLiftM: 0.004,
      yawAbs: 0.14,
      pitchScale: 0.40,
      rollAbs: 0.02,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'luxury_silk_contour',
      ventWidthScale: 0.94,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'stepped_radar_pods',
      widthRatio: 0.34,
      heightM: 0.084,
      yOffsetM: -0.008,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'luxury_satin_blade',
      widthRatio: 0.88,
      depthM: 0.17,
      protrusionM: 0.034,
      finish: 'dark_chrome',
    },
  },

  eisenhart_colossus: {
    id: 'front_eisenhart_colossus',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'fortress_prow',
      noseHeightOffsetM: 0.020,
      noseTaper: 0.91,
      cornerPullM: 0.056,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'colossus_rib_shield',
      pattern: 'twin_bridge',
      widthRatio: 1.06,
      heightM: 0.31,
      yOffsetM: 0.01,
      depthM: 0.066,
      finish: 'brushed_alum',
      accentBars: 4,
    },
    headlight: {
      style: 'colossus_stacked_suv_cubes',
      widthM: 0.30,
      heightM: 0.042,
      uFrac: 0.66,
      zOffsetM: 0.05,
      yLiftM: -0.008,
      yawAbs: 0.10,
      pitchScale: 0.38,
      rollAbs: 0.01,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'luxury_monolith_bonnet',
      ventWidthScale: 1.02,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'stepped_radar_pods',
      widthRatio: 1.44,
      heightM: 0.078,
      yOffsetM: 0.055,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_clean_apron',
      browLipM: 0.014,
      chinBridgeM: 0.022,
    },
    splitter: {
      style: 'suv_aluminum_skid',
      widthRatio: 0.90,
      depthM: 0.18,
      protrusionM: 0.036,
      finish: 'brushed_alum',
    },
  },

  margrave_belgravia: {
    id: 'front_margrave_belgravia',
    powertrain: 'hybrid',
    performanceTier: 'sport',
    hasIntercooler: true,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'broad_sculpted_saloon',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.88,
      cornerPullM: 0.068,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'belgravia_crown_mesh',
      pattern: 'diamond_lattice',
      widthRatio: 0.92,
      heightM: 0.25,
      yOffsetM: 0.0,
      depthM: 0.064,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'belgravia_twin_oval_halos',
      widthM: 0.30,
      heightM: 0.040,
      uFrac: 0.62,
      zOffsetM: 0.085,
      yLiftM: -0.014,
      yawAbs: 0.18,
      pitchScale: 0.44,
      rollAbs: 0.02,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'luxury_silk_contour',
      ventWidthScale: 0.92,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'flush_side_slots',
      widthRatio: 0.32,
      heightM: 0.084,
      yOffsetM: -0.008,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.012,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'luxury_satin_blade',
      widthRatio: 0.89,
      depthM: 0.18,
      protrusionM: 0.036,
      finish: 'brushed_alum',
    },
  },

  margrave_savile: {
    id: 'front_margrave_savile',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'monolith_vertical',
      noseHeightOffsetM: 0.014,
      noseTaper: 0.90,
      cornerPullM: 0.058,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'savile_crosshatch_crest',
      pattern: 'diamond_lattice',
      widthRatio: 0.96,
      heightM: 0.28,
      yOffsetM: 0.005,
      depthM: 0.066,
      finish: 'brushed_alum',
      accentBars: 4,
    },
    headlight: {
      style: 'savile_stepped_halo_quad',
      widthM: 0.30,
      heightM: 0.040,
      uFrac: 0.62,
      zOffsetM: 0.075,
      yLiftM: -0.014,
      yawAbs: 0.14,
      pitchScale: 0.40,
      rollAbs: 0.02,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 1.0,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'stepped_radar_pods',
      widthRatio: 0.34,
      heightM: 0.090,
      yOffsetM: 0.0,
      finish: 'brushed_alum',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_clean_apron',
      browLipM: 0.014,
      chinBridgeM: 0.020,
    },
    splitter: {
      style: 'suv_aluminum_skid',
      widthRatio: 0.89,
      depthM: 0.18,
      protrusionM: 0.036,
      finish: 'brushed_alum',
    },
  },

  margrave_henley: {
    id: 'front_margrave_henley',
    powertrain: 'hybrid',
    performanceTier: 'sport',
    hasIntercooler: true,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'bullnose_fastback',
      noseHeightOffsetM: 0.010,
      noseTaper: 0.86,
      cornerPullM: 0.072,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.019,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'henley_gt_oval',
      pattern: 'split_wing_blade',
      widthRatio: 0.96,
      heightM: 0.21,
      yOffsetM: -0.006,
      depthM: 0.064,
      finish: 'dark_chrome',
      accentBars: 2,
    },
    headlight: {
      style: 'henley_single_crystal_ring',
      widthM: 0.26,
      heightM: 0.038,
      uFrac: 0.62,
      zOffsetM: 0.085,
      yLiftM: -0.014,
      yawAbs: 0.20,
      pitchScale: 0.42,
      rollAbs: 0.02,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'coach_crest_crease',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'wing_curtains',
      widthRatio: 0.26,
      heightM: 0.086,
      yOffsetM: -0.010,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.012,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'luxury_valance_trim',
      widthRatio: 0.91,
      depthM: 0.19,
      protrusionM: 0.040,
      finish: 'dark_chrome',
    },
  },

  morven_cambria: {
    id: 'front_morven_cambria',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'bullnose_fastback',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.87,
      cornerPullM: 0.074,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.019,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'cambria_horizon_vane',
      pattern: 'horizontal_louvers',
      widthRatio: 1.18,
      heightM: 0.20,
      yOffsetM: 0.0,
      depthM: 0.064,
      finish: 'brushed_alum',
      accentBars: 4,
    },
    headlight: {
      style: 'cambria_wing_orb_blade',
      widthM: 0.30,
      heightM: 0.036,
      uFrac: 0.65,
      zOffsetM: 0.08,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.42,
      rollAbs: 0.03,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'coach_crest_crease',
      ventWidthScale: 0.98,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'luxury_satin_curtains',
      widthRatio: 0.27,
      heightM: 0.084,
      yOffsetM: -0.012,
      finish: 'brushed_alum',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'luxury_satin_blade',
      widthRatio: 0.92,
      depthM: 0.18,
      protrusionM: 0.038,
      finish: 'brushed_alum',
    },
  },

  veltari_lario: {
    id: 'front_veltari_lario',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.85,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'lario_body_slat',
      pattern: 'horizontal_louvers',
      widthRatio: 1.12,
      heightM: 0.156,
      yOffsetM: 0.0,
      depthM: 0.060,
      finish: 'body',
      accentBars: 3,
    },
    headlight: {
      style: 'lario_central_spear_eye',
      widthM: 0.30,
      heightM: 0.032,
      uFrac: 0.66,
      zOffsetM: 0.08,
      yLiftM: -0.002,
      yawAbs: 0.22,
      pitchScale: 0.40,
      rollAbs: 0.03,
      housingFinish: 'trim',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 0.90,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'flush_side_slots',
      widthRatio: 0.26,
      heightM: 0.084,
      yOffsetM: -0.010,
      finish: 'body',
      hasCanards: false,
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.010,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'luxury_valance_trim',
      widthRatio: 0.91,
      depthM: 0.18,
      protrusionM: 0.038,
      finish: 'body',
    },
  },

  tauern_brenner: {
    id: 'front_tauern_brenner',
    powertrain: 'hybrid',
    performanceTier: 'sport',
    hasIntercooler: true,
    hasHybridCoolingDam: true,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.85,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.019,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.010,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'brenner_shield_visor',
      pattern: 'honeycomb_bar',
      widthRatio: 0.98,
      heightM: 0.150,
      yOffsetM: -0.006,
      depthM: 0.058,
      finish: 'brushed_alum',
      accentBars: 2,
    },
    headlight: {
      style: 'brenner_dual_edge_louver',
      widthM: 0.29,
      heightM: 0.034,
      uFrac: 0.65,
      zOffsetM: 0.085,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.40,
      rollAbs: 0.03,
      housingFinish: 'trim',
    },
    hood: {
      style: 'luxury_silk_contour',
      ventWidthScale: 0.92,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'wing_curtains',
      widthRatio: 0.32,
      heightM: 0.092,
      yOffsetM: -0.010,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.012,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.91,
      depthM: 0.18,
      protrusionM: 0.038,
      finish: 'dark_chrome',
    },
  },

  eisenhart_greif: {
    id: 'front_eisenhart_greif',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.010,
      noseTaper: 0.87,
      cornerPullM: 0.072,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'greif_twin_octa',
      pattern: 'vertical_slats',
      widthRatio: 0.96,
      heightM: 0.23,
      yOffsetM: 0.012,
      depthM: 0.064,
      finish: 'dark_chrome',
      accentBars: 4,
    },
    headlight: {
      style: 'greif_u_cradle_twin_pod',
      widthM: 0.31,
      heightM: 0.038,
      uFrac: 0.67,
      zOffsetM: 0.075,
      yLiftM: -0.002,
      yawAbs: 0.22,
      pitchScale: 0.40,
      rollAbs: 0.04,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'coach_crest_crease',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'luxury_satin_curtains',
      widthRatio: 0.30,
      heightM: 0.094,
      yOffsetM: -0.008,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.92,
      depthM: 0.18,
      protrusionM: 0.040,
      finish: 'dark_chrome',
    },
  },

  kurogane_akira: {
    id: 'front_kurogane_akira',
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.012,
      noseTaper: 0.86,
      cornerPullM: 0.074,
      noseUpperRakeM: 0.023,
      noseUnderRakeM: 0.019,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'akira_hex_turbine',
      pattern: 'horizontal_louvers',
      widthRatio: 1.02,
      heightM: 0.25,
      yOffsetM: 0.008,
      depthM: 0.062,
      finish: 'dark_chrome',
      accentBars: 4,
    },
    headlight: {
      style: 'akira_triple_prism_brow',
      widthM: 0.28,
      heightM: 0.034,
      uFrac: 0.66,
      zOffsetM: 0.08,
      yLiftM: -0.002,
      yawAbs: 0.22,
      pitchScale: 0.42,
      rollAbs: 0.03,
      housingFinish: 'trim',
    },
    hood: {
      style: 'coach_crest_crease',
      ventWidthScale: 0.94,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'luxury_satin_curtains',
      widthRatio: 0.28,
      heightM: 0.098,
      yOffsetM: -0.010,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'luxury_valance_trim',
      widthRatio: 0.92,
      depthM: 0.18,
      protrusionM: 0.040,
      finish: 'dark_chrome',
    },
  },

  asagiri_hakone_lt: {
    id: 'front_asagiri_hakone_lt',
    powertrain: 'petrol',
    performanceTier: 'touring',
    hasIntercooler: false,
    face: {
      noseShape: 'jdm_box_flare_dam',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.80,
      cornerPullM: 0.068,
      noseUpperRakeM: 0.026,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.008,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'hakone_slat_visor',
      pattern: 'honeycomb_bar',
      widthRatio: 0.84,
      heightM: 0.132,
      yOffsetM: 0.010,
      depthM: 0.054,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'hakone_semi_popup',
      widthM: 0.22,
      heightM: 0.052,
      uFrac: 0.68,
      zOffsetM: 0.085,
      yLiftM: 0.002,
      yawAbs: 0.14,
      pitchScale: 0.38,
      rollAbs: 0.02,
      housingFinish: 'trim',
    },
    hood: {
      style: 'triple_gill_slits',
      ventWidthScale: 0.86,
      ventOffsetZ: 0.04,
    },
    intake: {
      style: 'hex_fog_clusters',
      widthRatio: 0.28,
      heightM: 0.082,
      yOffsetM: -0.020,
      finish: 'dark_chrome',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_touge_chin_bar',
      browLipM: 0.014,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'body_chin_spoiler',
      widthRatio: 0.91,
      depthM: 0.17,
      protrusionM: 0.042,
      finish: 'dark_chrome',
    },
  },

  tatsumi_suisei_r: {
    id: 'front_tatsumi_suisei_r',
    powertrain: 'turbo',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_widebody_drift_prow',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.81,
      cornerPullM: 0.080,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'suisei_oval_intercooler',
      pattern: 'open_venturi',
      widthRatio: 1.14,
      heightM: 0.228,
      yOffsetM: 0.008,
      depthM: 0.064,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'suisei_quad_orb_pod',
      widthM: 0.25,
      heightM: 0.056,
      uFrac: 0.66,
      zOffsetM: 0.08,
      yLiftM: -0.002,
      yawAbs: 0.24,
      pitchScale: 0.42,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'touge_offset_vents',
      ventWidthScale: 0.98,
      ventOffsetZ: -0.02,
    },
    intake: {
      style: 'drift_fmic_wing_ducts',
      widthRatio: 0.32,
      heightM: 0.104,
      yOffsetM: -0.010,
      finish: 'dark_chrome',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_drift_canard_lip',
      browLipM: 0.012,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.94,
      depthM: 0.20,
      protrusionM: 0.056,
      finish: 'carbon',
    },
  },

  shiden_kaze_r2: {
    id: 'front_shiden_kaze_r2',
    powertrain: 'turbo',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_shark_touge',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.79,
      cornerPullM: 0.084,
      noseUpperRakeM: 0.026,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.78,
      frontApexBiasY: 0.52,
    },
    grille: {
      style: 'kaze_smile_intake',
      pattern: 'honeycomb_bar',
      widthRatio: 1.16,
      heightM: 0.194,
      yOffsetM: -0.002,
      depthM: 0.062,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'kaze_sleek_projector_bar',
      widthM: 0.25,
      heightM: 0.048,
      uFrac: 0.67,
      zOffsetM: 0.08,
      yLiftM: -0.002,
      yawAbs: 0.26,
      pitchScale: 0.45,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'touge_offset_vents',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'diagonal_turbo_scoops',
      widthRatio: 0.34,
      heightM: 0.104,
      yOffsetM: -0.010,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_drift_canard_lip',
      browLipM: 0.012,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.96,
      depthM: 0.21,
      protrusionM: 0.062,
      finish: 'carbon',
    },
  },

  asagiri_hayate_drift: {
    id: 'front_asagiri_hayate_drift',
    powertrain: 'turbo',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_widebody_drift_prow',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.81,
      cornerPullM: 0.082,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'hayate_drift_mouth',
      pattern: 'open_venturi',
      widthRatio: 1.26,
      heightM: 0.250,
      yOffsetM: 0.006,
      depthM: 0.068,
      finish: 'brushed_alum',
      accentBars: 3,
    },
    headlight: {
      style: 'hayate_triple_slant_led',
      widthM: 0.25,
      heightM: 0.052,
      uFrac: 0.66,
      zOffsetM: 0.075,
      yLiftM: 0.0,
      yawAbs: 0.28,
      pitchScale: 0.46,
      rollAbs: 0.08,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'touge_offset_vents',
      ventWidthScale: 1.08,
      ventOffsetZ: 0.02,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'drift_fmic_wing_ducts',
      widthRatio: 0.36,
      heightM: 0.120,
      yOffsetM: -0.008,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_drift_canard_lip',
      browLipM: 0.016,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.98,
      depthM: 0.22,
      protrusionM: 0.072,
      finish: 'carbon',
    },
  },

  kurogane_raiju_awd: {
    id: 'front_kurogane_raiju_awd',
    powertrain: 'turbo',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_widebody_drift_prow',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.84,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.58,
    },
    grille: {
      style: 'raiju_split_intercooler',
      pattern: 'honeycomb_bar',
      widthRatio: 1.14,
      heightM: 0.244,
      yOffsetM: 0.010,
      depthM: 0.064,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'raiju_twin_blade_quad',
      widthM: 0.24,
      heightM: 0.056,
      uFrac: 0.66,
      zOffsetM: 0.075,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.42,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'triple_gill_slits',
      ventWidthScale: 1.02,
      ventOffsetZ: 0.0,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'drift_fmic_wing_ducts',
      widthRatio: 0.34,
      heightM: 0.114,
      yOffsetM: -0.012,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_drift_canard_lip',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.95,
      depthM: 0.21,
      protrusionM: 0.062,
      finish: 'carbon',
    },
  },

  hoshino_arashi_b4: {
    id: 'front_hoshino_arashi_b4',
    powertrain: 'turbo',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_rally_hood_brow',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.86,
      cornerPullM: 0.070,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.024,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'arashi_rally_hex',
      pattern: 'honeycomb_bar',
      widthRatio: 1.12,
      heightM: 0.228,
      yOffsetM: 0.008,
      depthM: 0.062,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'arashi_c_clamp_rally',
      widthM: 0.25,
      heightM: 0.058,
      uFrac: 0.66,
      zOffsetM: 0.075,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.40,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'boxer_top_scoop',
      ventWidthScale: 1.14,
      ventOffsetZ: -0.06,
    },
    intake: {
      style: 'rally_fog_bezels',
      widthRatio: 0.34,
      heightM: 0.118,
      yOffsetM: -0.018,
      finish: 'dark_chrome',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_touge_chin_bar',
      browLipM: 0.016,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'body_chin_spoiler',
      widthRatio: 0.92,
      depthM: 0.18,
      protrusionM: 0.048,
      finish: 'carbon',
    },
  },

  tatsumi_rekka_rs: {
    id: 'front_tatsumi_rekka_rs',
    powertrain: 'turbo',
    performanceTier: 'track',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_shark_touge',
      noseHeightOffsetM: 0.004,
      noseTaper: 0.85,
      cornerPullM: 0.074,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.85,
      frontApexBiasY: 0.58,
    },
    grille: {
      style: 'rekka_trapezoid_dam',
      pattern: 'honeycomb_bar',
      widthRatio: 1.14,
      heightM: 0.255,
      yOffsetM: 0.006,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 4,
    },
    headlight: {
      style: 'rekka_shark_slit_brow',
      widthM: 0.26,
      heightM: 0.052,
      uFrac: 0.65,
      zOffsetM: 0.075,
      yLiftM: 0.004,
      yawAbs: 0.24,
      pitchScale: 0.40,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'boxer_top_scoop',
      ventWidthScale: 1.0,
      ventOffsetZ: -0.04,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'diagonal_turbo_scoops',
      widthRatio: 0.34,
      heightM: 0.114,
      yOffsetM: -0.014,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_touge_chin_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.93,
      depthM: 0.19,
      protrusionM: 0.056,
      finish: 'carbon',
    },
  },

  shiden_hibiki_cs: {
    id: 'front_shiden_hibiki_cs',
    powertrain: 'petrol',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'jdm_box_flare_dam',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.86,
      cornerPullM: 0.068,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.55,
    },
    grille: {
      style: 'hibiki_mesh_brow',
      pattern: 'honeycomb_bar',
      widthRatio: 0.96,
      heightM: 0.144,
      yOffsetM: 0.006,
      depthM: 0.054,
      finish: 'dark_chrome',
      accentBars: 4,
    },
    headlight: {
      style: 'hibiki_crystal_block',
      widthM: 0.24,
      heightM: 0.056,
      uFrac: 0.66,
      zOffsetM: 0.075,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.42,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'triple_gill_slits',
      ventWidthScale: 0.90,
      ventOffsetZ: 0.02,
    },
    intake: {
      style: 'hex_fog_clusters',
      widthRatio: 0.28,
      heightM: 0.090,
      yOffsetM: -0.020,
      finish: 'dark_chrome',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_touge_chin_bar',
      browLipM: 0.012,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'body_chin_spoiler',
      widthRatio: 0.90,
      depthM: 0.17,
      protrusionM: 0.044,
      finish: 'dark_chrome',
    },
  },

  hoshino_kurokaze_4w: {
    id: 'front_hoshino_kurokaze_4w',
    powertrain: 'turbo',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'jdm_rally_hood_brow',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.87,
      cornerPullM: 0.070,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.018,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'kurokaze_box_dam',
      pattern: 'honeycomb_bar',
      widthRatio: 1.14,
      heightM: 0.230,
      yOffsetM: -0.004,
      depthM: 0.064,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'kurokaze_tri_slash_eye',
      widthM: 0.24,
      heightM: 0.056,
      uFrac: 0.66,
      zOffsetM: 0.075,
      yLiftM: 0.004,
      yawAbs: 0.24,
      pitchScale: 0.42,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'boxer_top_scoop',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: true,
    },
    intake: {
      style: 'rally_fog_bezels',
      widthRatio: 0.31,
      heightM: 0.114,
      yOffsetM: -0.014,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_touge_chin_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'jdm_lip_winglets',
      widthRatio: 0.94,
      depthM: 0.19,
      protrusionM: 0.052,
      finish: 'carbon',
    },
  },

  tatsumi_sora_m: {
    id: 'front_tatsumi_sora_m',
    powertrain: 'v6',
    performanceTier: 'sport',
    hasIntercooler: false,
    face: {
      noseShape: 'jdm_shark_touge',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.80,
      cornerPullM: 0.082,
      noseUpperRakeM: 0.026,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.78,
      frontApexBiasY: 0.52,
    },
    grille: {
      style: 'sora_wide_blade',
      pattern: 'honeycomb_bar',
      widthRatio: 1.12,
      heightM: 0.165,
      yOffsetM: 0.004,
      depthM: 0.058,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'sora_flush_ribbon_lens',
      widthM: 0.25,
      heightM: 0.044,
      uFrac: 0.65,
      zOffsetM: 0.08,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'triple_gill_slits',
      ventWidthScale: 0.92,
      ventOffsetZ: 0.02,
    },
    intake: {
      style: 'hex_fog_clusters',
      widthRatio: 0.30,
      heightM: 0.090,
      yOffsetM: -0.014,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'jdm_drift_canard_lip',
      browLipM: 0.012,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'body_chin_spoiler',
      widthRatio: 0.93,
      depthM: 0.19,
      protrusionM: 0.050,
      finish: 'carbon',
    },
  },
};

export const TRAFFIC_FRONT_PROFILES: Record<string, FrontDesignProfile> = {
  exec_sedan_silver: {
    id: 'front_traffic_exec_sedan_silver',
    category: 'Traffic',
    powerHp: 280,
    powertrain: 'turbo',
    performanceTier: 'touring',
    hasIntercooler: true,
    face: {
      noseShape: 'broad_sculpted_saloon',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.87,
      cornerPullM: 0.070,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.016,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'touring_hex_slat',
      pattern: 'horizontal_louvers',
      widthRatio: 1.00,
      heightM: 0.21,
      yOffsetM: 0.02,
      depthM: 0.060,
      finish: 'chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'archon_double_l_crystal',
      widthM: 0.27,
      heightM: 0.064,
      uFrac: 0.65,
      zOffsetM: 0.075,
      yLiftM: 0.002,
      yawAbs: 0.22,
      pitchScale: 0.42,
      rollAbs: 0.04,
      housingFinish: 'chrome',
    },
    hood: {
      style: 'center_spine_ridge',
      ventWidthScale: 0.90,
      ventOffsetZ: 0.0,
    },
    intake: {
      style: 'stepped_radar_pods',
      widthRatio: 1.02,
      heightM: 0.088,
      yOffsetM: -0.01,
      finish: 'dark_chrome',
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.010,
      chinBridgeM: 0.014,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.88,
      depthM: 0.16,
      protrusionM: 0.032,
      finish: 'dark_chrome',
    },
  },
  luxury_suv_obsidian: {
    id: 'front_traffic_luxury_suv_obsidian',
    category: 'Traffic',
    powerHp: 340,
    powertrain: 'diesel',
    performanceTier: 'touring',
    hasIntercooler: true,
    hasHybridCoolingDam: false,
    isClosedEvNose: false,
    face: {
      noseShape: 'fortress_prow',
      noseHeightOffsetM: 0.020,
      noseTaper: 0.91,
      cornerPullM: 0.050,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.014,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.024,
      hoodPowExp: 0.88,
      frontApexBiasY: 0.58,
    },
    grille: {
      style: 'estate_twin_bar',
      pattern: 'twin_bridge',
      widthRatio: 1.06,
      heightM: 0.25,
      yOffsetM: 0.04,
      depthM: 0.062,
      finish: 'dark_chrome',
      accentBars: 3,
    },
    headlight: {
      style: 'bastion_armor_quad_bracket',
      widthM: 0.27,
      heightM: 0.094,
      uFrac: 0.66,
      zOffsetM: 0.045,
      yLiftM: 0.008,
      yawAbs: 0.09,
      pitchScale: 0.35,
      rollAbs: 0.0,
      housingFinish: 'dark_chrome',
    },
    hood: {
      style: 'armored_plateau_ribs',
      ventWidthScale: 1.04,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'executive_chromed_curtains',
      widthRatio: 0.34,
      heightM: 0.104,
      yOffsetM: 0.008,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'armored_skid_frame',
      browLipM: 0.016,
      chinBridgeM: 0.028,
    },
    splitter: {
      style: 'suv_aluminum_skid',
      widthRatio: 0.88,
      depthM: 0.18,
      protrusionM: 0.032,
      finish: 'brushed_alum',
    },
  },
  suv_pearl: {
    id: 'front_traffic_suv_pearl',
    category: 'Traffic',
    powerHp: 480,
    powertrain: 'electric',
    performanceTier: 'sport',
    isClosedEvNose: true,
    hasIntercooler: false,
    hasHybridCoolingDam: false,
    face: {
      noseShape: 'aero_bridge_nose',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.86,
      cornerPullM: 0.072,
      noseUpperRakeM: 0.020,
      noseUnderRakeM: 0.016,
      fenderCrestBoost: 0.012,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'aero_crossover_slot',
      pattern: 'honeycomb_bar',
      widthRatio: 0.82,
      heightM: 0.082,
      yOffsetM: -0.06,
      depthM: 0.040,
      finish: 'brushed_alum',
      accentBars: 1,
    },
    headlight: {
      style: 'brenner_dual_edge_louver',
      widthM: 0.26,
      heightM: 0.054,
      uFrac: 0.65,
      zOffsetM: 0.082,
      yLiftM: -0.010,
      yawAbs: 0.23,
      pitchScale: 0.42,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 0.80,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'flush_side_slots',
      widthRatio: 0.24,
      heightM: 0.064,
      yOffsetM: -0.024,
      finish: 'body',
      hasCanards: false,
    },
    bumper: {
      style: 'clean_wrap',
      browLipM: 0.008,
      chinBridgeM: 0.012,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.88,
      depthM: 0.14,
      protrusionM: 0.026,
      finish: 'body',
    },
  },
  sedan_emerald: {
    id: 'front_traffic_sedan_emerald',
    category: 'Traffic',
    powerHp: 215,
    powertrain: 'petrol',
    performanceTier: 'touring',
    hasIntercooler: false,
    hasHybridCoolingDam: false,
    isClosedEvNose: false,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.006,
      noseTaper: 0.88,
      cornerPullM: 0.066,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.018,
      fenderCrestBoost: 0.014,
      hoodCrownBoost: 0.014,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.54,
    },
    grille: {
      style: 'atelier_crown_arch',
      pattern: 'vertical_slats',
      widthRatio: 0.84,
      heightM: 0.20,
      yOffsetM: 0.02,
      depthM: 0.054,
      finish: 'chrome',
      accentBars: 5,
    },
    headlight: {
      style: 'cambria_wing_orb_blade',
      widthM: 0.28,
      heightM: 0.066,
      uFrac: 0.65,
      zOffsetM: 0.08,
      yLiftM: 0.002,
      yawAbs: 0.23,
      pitchScale: 0.44,
      rollAbs: 0.04,
      housingFinish: 'chrome',
    },
    hood: {
      style: 'smooth_crest',
      ventWidthScale: 0.84,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'flush_side_slots',
      widthRatio: 0.26,
      heightM: 0.074,
      yOffsetM: -0.018,
      finish: 'dark_chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.010,
      chinBridgeM: 0.016,
    },
    splitter: {
      style: 'chrome_lower_beam',
      widthRatio: 0.88,
      depthM: 0.16,
      protrusionM: 0.032,
      finish: 'chrome',
    },
  },
  exotic_supercar_rosso: {
    id: 'front_traffic_exotic_supercar_rosso',
    category: 'Traffic',
    powerHp: 825,
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_scuderia_beak',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.80,
      cornerPullM: 0.085,
      noseUpperRakeM: 0.026,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.012,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.53,
    },
    grille: {
      style: 'gt_wide_crescent',
      pattern: 'split_wing_blade',
      widthRatio: 1.32,
      heightM: 0.136,
      yOffsetM: -0.002,
      depthM: 0.066,
      finish: 'body',
      accentBars: 2,
    },
    headlight: {
      style: 'rubino_sleek_eyelid_slit',
      widthM: 0.27,
      heightM: 0.046,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.46,
      rollAbs: 0.04,
      housingFinish: 'trim',
    },
    hood: {
      style: 'twin_louver_extractors',
      ventWidthScale: 1.02,
      ventOffsetZ: -0.14,
    },
    intake: {
      style: 'twin_strake_pockets',
      widthRatio: 0.34,
      heightM: 0.106,
      yOffsetM: -0.004,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'horizontal_aero_whiskers',
      browLipM: 0.012,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'forged_endplate_wing',
      widthRatio: 0.94,
      depthM: 0.21,
      protrusionM: 0.072,
      finish: 'carbon',
    },
  },
  gt_coupe_sapphire: {
    id: 'front_traffic_gt_coupe_sapphire',
    category: 'Traffic',
    powerHp: 625,
    powertrain: 'v8',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'luxury_coach_crest',
      noseHeightOffsetM: 0.010,
      noseTaper: 0.86,
      cornerPullM: 0.073,
      noseUpperRakeM: 0.022,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.020,
      hoodPowExp: 0.84,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'greif_twin_octa',
      pattern: 'vertical_slats',
      widthRatio: 0.98,
      heightM: 0.236,
      yOffsetM: 0.010,
      depthM: 0.064,
      finish: 'chrome',
      accentBars: 4,
    },
    headlight: {
      style: 'greif_u_cradle_twin_pod',
      widthM: 0.30,
      heightM: 0.072,
      uFrac: 0.67,
      zOffsetM: 0.075,
      yLiftM: -0.002,
      yawAbs: 0.24,
      pitchScale: 0.42,
      rollAbs: 0.06,
      housingFinish: 'trim',
    },
    hood: {
      style: 'coach_crest_crease',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'executive_chromed_curtains',
      widthRatio: 0.32,
      heightM: 0.098,
      yOffsetM: -0.008,
      finish: 'chrome',
      hasCanards: false,
    },
    bumper: {
      style: 'luxury_valance_bar',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'minimal_aero_lip',
      widthRatio: 0.92,
      depthM: 0.18,
      protrusionM: 0.042,
      finish: 'dark_chrome',
    },
  },
  supercar_amber: {
    id: 'front_traffic_supercar_amber',
    category: 'Traffic',
    powerHp: 645,
    powertrain: 'v8',
    performanceTier: 'track',
    hasIntercooler: false,
    face: {
      noseShape: 'super_endurance_blade',
      noseHeightOffsetM: 0.002,
      noseTaper: 0.78,
      cornerPullM: 0.090,
      noseUpperRakeM: 0.028,
      noseUnderRakeM: 0.022,
      fenderCrestBoost: 0.018,
      hoodCrownBoost: 0.006,
      hoodPowExp: 0.82,
      frontApexBiasY: 0.52,
    },
    grille: {
      style: 'serrated_apex_jaw',
      pattern: 'aero_teeth',
      widthRatio: 1.22,
      heightM: 0.136,
      yOffsetM: 0.004,
      depthM: 0.066,
      finish: 'carbon',
      accentBars: 3,
    },
    headlight: {
      style: 'saetta_stepped_lightning',
      widthM: 0.24,
      heightM: 0.072,
      uFrac: 0.64,
      zOffsetM: 0.09,
      yLiftM: 0.002,
      yawAbs: 0.26,
      pitchScale: 0.46,
      rollAbs: 0.05,
      housingFinish: 'trim',
    },
    hood: {
      style: 'clamshell_nostrils',
      ventWidthScale: 0.98,
      ventOffsetZ: -0.10,
    },
    intake: {
      style: 'sculpted_gt_cheeks',
      widthRatio: 0.42,
      heightM: 0.122,
      yOffsetM: 0.004,
      finish: 'carbon',
      hasCanards: true,
    },
    bumper: {
      style: 'super_gt_chin_bridge',
      browLipM: 0.014,
      chinBridgeM: 0.028,
    },
    splitter: {
      style: 'super_gt_winglet_blade',
      widthRatio: 0.95,
      depthM: 0.22,
      protrusionM: 0.080,
      finish: 'carbon',
    },
  },
  coupe_graphite: {
    id: 'front_traffic_coupe_graphite',
    category: 'Traffic',
    powerHp: 510,
    powertrain: 'v6',
    performanceTier: 'sport',
    hasIntercooler: true,
    face: {
      noseShape: 'bullnose_fastback',
      noseHeightOffsetM: 0.008,
      noseTaper: 0.85,
      cornerPullM: 0.076,
      noseUpperRakeM: 0.024,
      noseUnderRakeM: 0.020,
      fenderCrestBoost: 0.016,
      hoodCrownBoost: 0.020,
      hoodPowExp: 0.80,
      frontApexBiasY: 0.56,
    },
    grille: {
      style: 'cambria_horizon_vane',
      pattern: 'horizontal_louvers',
      widthRatio: 1.14,
      heightM: 0.20,
      yOffsetM: 0.0,
      depthM: 0.064,
      finish: 'chrome',
      accentBars: 4,
    },
    headlight: {
      style: 'svelto_slanted_twin_jewels',
      widthM: 0.27,
      heightM: 0.064,
      uFrac: 0.65,
      zOffsetM: 0.082,
      yLiftM: 0.002,
      yawAbs: 0.24,
      pitchScale: 0.44,
      rollAbs: 0.05,
      housingFinish: 'chrome',
    },
    hood: {
      style: 'power_dome',
      ventWidthScale: 0.96,
      ventOffsetZ: 0.0,
      hasFenderLouvers: false,
    },
    intake: {
      style: 'swept_cheek_scoops',
      widthRatio: 0.30,
      heightM: 0.092,
      yOffsetM: -0.010,
      finish: 'carbon',
      hasCanards: false,
    },
    bumper: {
      style: 'stepped_brow_lip',
      browLipM: 0.014,
      chinBridgeM: 0.018,
    },
    splitter: {
      style: 'stepped_gt_blade',
      widthRatio: 0.92,
      depthM: 0.19,
      protrusionM: 0.052,
      finish: 'carbon',
    },
  },
};

function hashSeedFNV1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function calibrateProfileByEngineAndCategory(
  profile: FrontDesignProfile,
  category: FrontDesignCategory,
  powerHp: number
): void {
  profile.category = category;
  profile.powerHp = powerHp;

  const rng = createMulberry32(
    hashSeedFNV1a(`${profile.id}|${category}|${profile.powertrain}|${powerHp}`)
  );
  const jitter = (range: number) => (rng() * 2 - 1) * range;
  const powerNorm = clampVal((powerHp - 200) / 1300, 0, 1);

  const isEv = Boolean(profile.isClosedEvNose) || profile.powertrain === 'electric';
  const isTurbo = profile.powertrain === 'turbo';
  const isDiesel = profile.powertrain === 'diesel';
  const isHybrid = profile.powertrain === 'hybrid';
  const isV8 = profile.powertrain === 'v8';
  const isV6 = profile.powertrain === 'v6';

  if (isEv) {
    profile.isClosedEvNose = true;
    profile.hasIntercooler = false;
    profile.hasHybridCoolingDam = false;
    profile.hood.hasFenderLouvers = false;
    profile.intake.hasCanards = false;
    profile.grille.widthRatio = round3(clampVal(profile.grille.widthRatio * (0.96 + jitter(0.05)), 0.72, 0.88));
    profile.grille.heightM = round3(clampVal(profile.grille.heightM * (0.96 + jitter(0.06)), 0.056, 0.088));
    profile.grille.yOffsetM = round3(Math.min(-0.055, profile.grille.yOffsetM + jitter(0.004)));
    profile.intake.widthRatio = round3(clampVal(profile.intake.widthRatio * (0.95 + jitter(0.06)), 0.20, 0.28));
    profile.intake.heightM = round3(clampVal(profile.intake.heightM * (0.95 + jitter(0.06)), 0.052, 0.076));
    profile.face.noseTaper = round3(clampVal(profile.face.noseTaper + jitter(0.012), 0.78, 0.90));
    profile.splitter.protrusionM = round3(clampVal(profile.splitter.protrusionM + jitter(0.004), 0.022, 0.036));
    return;
  }

  // Category-calibrated seeded adjustment for Hypercar, Supercar, Luxury, JDM
  if (category === 'Luxury') {
    profile.hood.hasFenderLouvers = false;
    profile.intake.hasCanards = false;
    // Enforce chrome-free satin/dark/brushed finishes on Luxury
    if (profile.grille.finish === 'chrome') profile.grille.finish = 'dark_chrome';
    if (profile.intake.finish === 'chrome') profile.intake.finish = 'dark_chrome';
    if (profile.splitter.finish === 'chrome') profile.splitter.finish = 'brushed_alum';
    if (profile.headlight.housingFinish === 'chrome') {
      profile.headlight.housingFinish = 'dark_chrome';
    }
    profile.headlight.heightM = round3(clampVal(profile.headlight.heightM, 0.028, 0.044));
    profile.face.noseHeightOffsetM = round3(
      Math.max(0.004, profile.face.noseHeightOffsetM + jitter(0.002))
    );
    profile.face.noseTaper = round3(clampVal(profile.face.noseTaper + jitter(0.012), 0.84, 0.94));
    profile.face.cornerPullM = round3(clampVal(profile.face.cornerPullM + jitter(0.004), 0.042, 0.082));
    profile.splitter.protrusionM = round3(
      clampVal(profile.splitter.protrusionM * 0.94 + jitter(0.003), 0.024, 0.044)
    );
  } else if (category === 'Hypercar') {
    profile.hood.hasFenderLouvers = true;
    profile.intake.hasCanards = true;
    if (profile.grille.finish === 'chrome') profile.grille.finish = 'carbon';
    if (profile.headlight.housingFinish === 'chrome') {
      profile.headlight.housingFinish = 'dark_chrome';
    }
    profile.headlight.heightM = round3(clampVal(profile.headlight.heightM, 0.028, 0.048));
    profile.face.noseHeightOffsetM = round3(
      clampVal(profile.face.noseHeightOffsetM + jitter(0.001), 0.001, 0.005)
    );
    profile.face.noseTaper = round3(clampVal(profile.face.noseTaper + jitter(0.010), 0.68, 0.78));
    profile.face.cornerPullM = round3(clampVal(profile.face.cornerPullM + jitter(0.003), 0.088, 0.104));
    profile.headlight.yawAbs = round3(clampVal(profile.headlight.yawAbs + jitter(0.014), 0.18, 0.32));
    profile.splitter.finish = 'carbon';
    profile.splitter.protrusionM = round3(
      clampVal(profile.splitter.protrusionM * (1.03 + powerNorm * 0.08) + jitter(0.003), 0.074, 0.104)
    );
  } else if (category === 'Supercar') {
    if (profile.grille.finish === 'chrome') profile.grille.finish = 'dark_chrome';
    if (profile.headlight.housingFinish === 'chrome') {
      profile.headlight.housingFinish = 'dark_chrome';
    }
    profile.headlight.heightM = round3(clampVal(profile.headlight.heightM, 0.040, 0.060));
    profile.face.noseHeightOffsetM = round3(
      Math.max(0.001, profile.face.noseHeightOffsetM + jitter(0.002))
    );
    profile.face.noseTaper = round3(clampVal(profile.face.noseTaper + jitter(0.012), 0.80, 0.88));
    profile.face.cornerPullM = round3(clampVal(profile.face.cornerPullM + jitter(0.003), 0.072, 0.089));
    profile.headlight.yawAbs = round3(clampVal(profile.headlight.yawAbs + jitter(0.014), 0.20, 0.30));
    profile.splitter.protrusionM = round3(
      clampVal(profile.splitter.protrusionM * (1.0 + powerNorm * 0.06) + jitter(0.003), 0.054, 0.086)
    );
  } else if (category === 'JDM') {
    profile.intake.hasCanards = true;
    profile.headlight.heightM = round3(clampVal(profile.headlight.heightM, 0.042, 0.060));
    profile.face.noseHeightOffsetM = round3(
      Math.max(0.001, profile.face.noseHeightOffsetM + jitter(0.0015))
    );
    profile.face.noseTaper = round3(clampVal(profile.face.noseTaper + jitter(0.012), 0.78, 0.89));
    profile.face.cornerPullM = round3(clampVal(profile.face.cornerPullM + Math.max(0, jitter(0.004)), 0.066, 0.090));
    profile.headlight.yawAbs = round3(clampVal(profile.headlight.yawAbs + jitter(0.014), 0.12, 0.30));
    profile.splitter.protrusionM = round3(
      clampVal(profile.splitter.protrusionM * (1.0 + powerNorm * 0.08) + jitter(0.004), 0.038, 0.082)
    );
  }

  // Engine-type & performance cooling calibration
  const grilleWidthScale = isTurbo
    ? 1.05 + powerNorm * 0.08
    : isV8
      ? 1.02 + powerNorm * 0.06
      : isV6
        ? 1.01 + powerNorm * 0.05
        : isHybrid
          ? 1.0 + powerNorm * 0.04
          : isDiesel
            ? 1.04
            : 0.95 + powerNorm * 0.12;
  const grilleHeightScale = isTurbo
    ? 1.04 + powerNorm * 0.08
    : isV8
      ? 1.02 + powerNorm * 0.05
      : isV6
        ? 1.01 + powerNorm * 0.05
        : isHybrid
          ? 0.99 + powerNorm * 0.04
          : isDiesel
            ? 1.05
            : 0.94 + powerNorm * 0.12;

  const isSplitNarrowHybrid = profile.id === 'front_bellerive_couronne';
  const minGrilleW = isSplitNarrowHybrid ? 0.42 : 0.72;
  profile.grille.widthRatio = round3(
    clampVal(profile.grille.widthRatio * (grilleWidthScale + jitter(0.018)), minGrilleW, 1.44)
  );
  profile.grille.heightM = round3(
    clampVal(
      profile.grille.heightM * (grilleHeightScale + jitter(0.022)),
      0.102,
      category === 'Luxury' ? 0.46 : 0.28
    )
  );
  profile.grille.yOffsetM = round3(clampVal(profile.grille.yOffsetM + jitter(0.003), -0.028, 0.052));

  const intakeScale = isTurbo
    ? 1.06 + powerNorm * 0.10
    : isV8
      ? 1.03 + powerNorm * 0.07
      : isV6
        ? 1.03 + powerNorm * 0.06
        : isHybrid
          ? 1.01 + powerNorm * 0.05
          : isDiesel
            ? 1.02
            : 0.92 + powerNorm * 0.14;

  if (profile.intake.style !== 'stepped_radar_pods') {
    profile.intake.widthRatio = round3(
      clampVal(profile.intake.widthRatio * (intakeScale + jitter(0.025)), 0.22, 0.56)
    );
  }
  profile.intake.heightM = round3(
    clampVal(profile.intake.heightM * (intakeScale + jitter(0.025)), 0.068, 0.165)
  );
  profile.intake.yOffsetM = round3(clampVal(profile.intake.yOffsetM + jitter(0.003), -0.030, 0.060));

  profile.hood.ventWidthScale = round3(
    clampVal(
      profile.hood.ventWidthScale * ((isTurbo || isV8 ? 1.03 : 0.98) + powerNorm * 0.08 + jitter(0.02)),
      0.78,
      1.28
    )
  );
  profile.hood.ventOffsetZ = round3(clampVal(profile.hood.ventOffsetZ + jitter(0.012), -0.18, 0.06));

  if (isV8) {
    profile.face.hoodCrownBoost = round3(clampVal(profile.face.hoodCrownBoost + 0.003 + jitter(0.002), 0.006, 0.032));
  } else if (isV6) {
    profile.face.fenderCrestBoost = round3(clampVal(profile.face.fenderCrestBoost + 0.002 + jitter(0.0015), 0.012, 0.026));
  }

  profile.face.noseUpperRakeM = round3(clampVal(profile.face.noseUpperRakeM + jitter(0.0015), 0.016, 0.034));
  profile.face.noseUnderRakeM = round3(clampVal(profile.face.noseUnderRakeM + jitter(0.0015), 0.012, 0.028));
  profile.headlight.uFrac = round3(clampVal(profile.headlight.uFrac + jitter(0.008), 0.56, 0.70));
  profile.headlight.zOffsetM = round3(clampVal(profile.headlight.zOffsetM + jitter(0.004), 0.035, 0.105));
  profile.bumper.browLipM = round3(clampVal(profile.bumper.browLipM + jitter(0.0015), 0.008, 0.022));
  profile.bumper.chinBridgeM = round3(clampVal(profile.bumper.chinBridgeM + jitter(0.002), 0.010, 0.040));
  profile.splitter.depthM = round3(clampVal(profile.splitter.depthM + jitter(0.008), 0.14, 0.25));
}

(function initializeCalibratedFrontProfiles() {
  for (const carId of Object.keys(CAR_FRONT_PROFILES) as CarId[]) {
    const preset = CAR_PRESETS[carId];
    calibrateProfileByEngineAndCategory(
      CAR_FRONT_PROFILES[carId],
      preset.category,
      preset.powerHp
    );
  }
  for (const trafficId of Object.keys(TRAFFIC_FRONT_PROFILES)) {
    const profile = TRAFFIC_FRONT_PROFILES[trafficId];
    calibrateProfileByEngineAndCategory(
      profile,
      profile.category ?? 'Traffic',
      profile.powerHp ?? 350
    );
  }
})();

function cloneFrontProfile(profile: FrontDesignProfile): FrontDesignProfile {
  return {
    ...profile,
    face: {...profile.face},
    grille: {...profile.grille},
    headlight: {...profile.headlight},
    hood: {...profile.hood},
    intake: {...profile.intake},
    bumper: {...profile.bumper},
    splitter: {...profile.splitter},
  };
}

export function resolveFrontDesignProfileForOption(
  baseProfile: FrontDesignProfile,
  option: CarDesignOption
): FrontDesignProfile {
  const p = cloneFrontProfile(baseProfile);
  p.id = `${baseProfile.id}__v_${option}`;

  if (option === 'sporty') {
    p.category =
      baseProfile.category === 'JDM'
        ? 'JDM'
        : baseProfile.category === 'Hypercar'
          ? 'Hypercar'
          : 'Supercar';
    p.performanceTier = 'sport';
    p.face.noseTaper = round3(clampVal(baseProfile.face.noseTaper * 0.92, 0.72, 0.91));
    p.face.noseHeightOffsetM = round3(clampVal(baseProfile.face.noseHeightOffsetM * 0.60, 0.0, 0.034));
    p.face.cornerPullM = round3(clampVal(baseProfile.face.cornerPullM + 0.014, 0.032, 0.14));
    p.face.hoodCrownBoost = round3(clampVal(baseProfile.face.hoodCrownBoost + 0.005, 0.010, 0.034));
    p.grille.pattern = baseProfile.category === 'JDM' ? 'honeycomb_bar' : 'aero_teeth';
    p.grille.finish = 'dark_chrome';
    p.grille.widthRatio = round3(clampVal(baseProfile.grille.widthRatio * 1.04, 0.42, 1.44));
    p.grille.heightM = round3(clampVal(baseProfile.grille.heightM * 0.96, 0.088, 0.36));
    p.grille.accentBars = Math.max(2, baseProfile.grille.accentBars);
    p.headlight.heightM = round3(clampVal(baseProfile.headlight.heightM * 0.92, 0.024, 0.064));
    p.headlight.housingFinish = 'dark_chrome';
    p.hood.style =
      baseProfile.category === 'Luxury' ||
      baseProfile.hood.style === 'smooth_crest' ||
      baseProfile.hood.style === 'coach_crest_crease' ||
      baseProfile.hood.style === 'luxury_silk_contour' ||
      baseProfile.hood.style === 'luxury_monolith_bonnet'
        ? 'power_dome'
        : baseProfile.hood.style === 'deep_s_duct' ||
            baseProfile.hood.style === 'cowl_bridge_extractor'
          ? 'twin_louver_extractors'
          : baseProfile.hood.style;
    p.hood.ventWidthScale = round3(clampVal(baseProfile.hood.ventWidthScale * 1.04, 0.84, 1.24));
    p.hood.hasFenderLouvers = false;
    p.intake.style = baseProfile.category === 'JDM' ? 'swept_cheek_scoops' : 'sculpted_gt_cheeks';
    p.intake.widthRatio = round3(clampVal(baseProfile.intake.widthRatio * 1.08, 0.28, 0.56));
    p.intake.heightM = round3(clampVal(baseProfile.intake.heightM * 1.05, 0.074, 0.165));
    p.intake.hasCanards = false;
    p.intake.finish = 'dark_chrome';
    p.bumper.style = 'super_gt_chin_bridge';
    p.bumper.browLipM = round3(clampVal(baseProfile.bumper.browLipM + 0.003, 0.010, 0.022));
    p.splitter.style = 'super_gt_winglet_blade';
    p.splitter.finish = 'dark_chrome';
    p.splitter.widthRatio = round3(clampVal(Math.max(baseProfile.splitter.widthRatio, 0.96), 0.94, 1.04));
    p.splitter.protrusionM = round3(clampVal(Math.max(baseProfile.splitter.protrusionM * 1.12, 0.084), 0.078, 0.128));
    return p;
  }

  if (option === 'aggressive') {
    p.category = baseProfile.category === 'JDM' ? 'JDM' : 'Hypercar';
    p.performanceTier = 'hyper';
    p.face.noseTaper = round3(clampVal(baseProfile.face.noseTaper * 0.84, 0.68, 0.87));
    p.face.noseHeightOffsetM = 0;
    p.face.cornerPullM = round3(clampVal(baseProfile.face.cornerPullM + 0.028, 0.045, 0.165));
    p.face.hoodCrownBoost = round3(clampVal(baseProfile.face.hoodCrownBoost + 0.009, 0.014, 0.036));
    p.face.fenderCrestBoost = round3(clampVal(baseProfile.face.fenderCrestBoost + 0.006, 0.014, 0.030));
    p.grille.pattern = 'open_venturi';
    p.grille.finish = 'carbon';
    p.grille.widthRatio = round3(clampVal(baseProfile.grille.widthRatio * 1.12, 0.46, 1.46));
    p.grille.heightM = round3(clampVal(baseProfile.grille.heightM * 1.12, 0.105, 0.42));
    p.grille.accentBars = 0;
    p.headlight.heightM = round3(clampVal(baseProfile.headlight.heightM * 0.72, 0.020, 0.048));
    p.headlight.rollAbs = round3(clampVal(baseProfile.headlight.rollAbs + 0.09, 0.06, 0.34));
    p.headlight.housingFinish = 'dark_chrome';
    p.hood.style = baseProfile.category === 'JDM' ? 'cowl_bridge_extractor' : 'deep_s_duct';
    p.hood.ventWidthScale = round3(clampVal(baseProfile.hood.ventWidthScale * 1.18, 0.96, 1.32));
    p.hood.hasFenderLouvers = true;
    p.intake.style = 'open_venturi_tunnels';
    p.intake.widthRatio = round3(clampVal(baseProfile.intake.widthRatio * 1.24, 0.35, 0.58));
    p.intake.heightM = round3(clampVal(baseProfile.intake.heightM * 1.18, 0.096, 0.175));
    p.intake.hasCanards = true;
    p.intake.finish = 'carbon';
    p.bumper.style = 'jdm_drift_canard_lip';
    p.bumper.chinBridgeM = round3(clampVal(baseProfile.bumper.chinBridgeM + 0.008, 0.016, 0.042));
    p.bumper.browLipM = round3(clampVal(baseProfile.bumper.browLipM + 0.006, 0.012, 0.026));
    p.splitter.style = 'forged_endplate_wing';
    p.splitter.finish = 'carbon';
    p.splitter.widthRatio = 1.05;
    p.splitter.protrusionM = round3(clampVal(Math.max(baseProfile.splitter.protrusionM * 1.48, 0.125), 0.120, 0.168));
    p.splitter.depthM = round3(clampVal(baseProfile.splitter.depthM + 0.030, 0.18, 0.27));
    return p;
  }

  // Luxury front: smooth chrome-free bonnet, slim horizontal LED feel, satin bar & refined valance
  p.category = 'Luxury';
  p.performanceTier = 'touring';
  p.face.noseTaper = round3(clampVal(Math.max(baseProfile.face.noseTaper, 0.86), 0.86, 0.97));
  p.face.noseHeightOffsetM = round3(clampVal(Math.max(baseProfile.face.noseHeightOffsetM, 0.014), 0.014, 0.046));
  p.face.cornerPullM = round3(clampVal(baseProfile.face.cornerPullM * 0.78, 0.025, 0.092));
  p.face.hoodCrownBoost = round3(clampVal(baseProfile.face.hoodCrownBoost * 0.72, 0.006, 0.018));
  p.grille.pattern = 'horizontal_louvers';
  p.grille.finish = 'brushed_alum';
  p.grille.accentBars = 3;
  p.grille.widthRatio = round3(clampVal(baseProfile.grille.widthRatio * 0.94, 0.42, 1.38));
  p.grille.heightM = round3(clampVal(baseProfile.grille.heightM * 0.90, 0.085, 0.36));
  p.headlight.heightM = round3(clampVal(baseProfile.headlight.heightM * 0.84, 0.023, 0.044));
  p.headlight.rollAbs = round3(clampVal(baseProfile.headlight.rollAbs * 0.45, 0.01, 0.09));
  p.headlight.housingFinish = 'dark_chrome';
  p.hood.style = 'luxury_silk_contour';
  p.hood.ventWidthScale = 0.80;
  p.hood.hasFenderLouvers = false;
  p.intake.style = 'luxury_satin_curtains';
  p.intake.widthRatio = round3(clampVal(baseProfile.intake.widthRatio * 0.80, 0.22, 0.38));
  p.intake.heightM = round3(clampVal(baseProfile.intake.heightM * 0.84, 0.068, 0.122));
  p.intake.hasCanards = false;
  p.intake.finish = 'brushed_alum';
  p.bumper.style = 'luxury_valance_bar';
  p.bumper.browLipM = 0.008;
  p.bumper.chinBridgeM = 0.011;
  p.splitter.style = 'luxury_satin_blade';
  p.splitter.finish = 'brushed_alum';
  p.splitter.widthRatio = round3(clampVal(baseProfile.splitter.widthRatio * 0.95, 0.90, 0.99));
  p.splitter.protrusionM = round3(clampVal(baseProfile.splitter.protrusionM * 0.72, 0.036, 0.068));
  return p;
}

export function resolveFrontDesignProfile(spec: {
  id?: string;
  carId?: string;
  frontDesignId?: string;
  style?: string;
  frontVariant?: CarDesignOption;
}): FrontDesignProfile {
  const key = spec.frontDesignId ?? spec.carId;
  let base: FrontDesignProfile;
  if (key && key in CAR_FRONT_PROFILES) {
    base = CAR_FRONT_PROFILES[key as CarId];
  } else if (spec.id && spec.id in TRAFFIC_FRONT_PROFILES) {
    base = TRAFFIC_FRONT_PROFILES[spec.id];
  } else if (spec.style === 'suv') {
    base = CAR_FRONT_PROFILES.margrave_bastion;
  } else if (spec.style === 'sedan') {
    base = CAR_FRONT_PROFILES.eisenhart_archon;
  } else if (spec.style === 'coupe') {
    base = CAR_FRONT_PROFILES.morven_cambria;
  } else {
    base = CAR_FRONT_PROFILES.valcaro_breva;
  }

  if (spec.frontVariant) {
    return resolveFrontDesignProfileForOption(base, spec.frontVariant);
  }
  return base;
}

export function getFrontDesignSignature(profile: FrontDesignProfile): string {
  const f = profile.face;
  const g = profile.grille;
  const h = profile.headlight;
  const hd = profile.hood;
  const i = profile.intake;
  const b = profile.bumper;
  const s = profile.splitter;
  return [
    profile.id,
    profile.category ?? 'unknown',
    profile.powerHp ?? 0,
    profile.powertrain,
    profile.performanceTier,
    profile.hasIntercooler ? 'ic1' : 'ic0',
    profile.hasHybridCoolingDam ? 'hy1' : 'hy0',
    profile.isClosedEvNose ? 'ev1' : 'ev0',
    f.noseShape,
    f.noseHeightOffsetM.toFixed(3),
    f.noseTaper.toFixed(3),
    f.cornerPullM.toFixed(3),
    g.style,
    g.pattern,
    g.finish,
    g.widthRatio.toFixed(3),
    g.heightM.toFixed(3),
    h.style,
    h.heightM.toFixed(3),
    h.rollAbs.toFixed(3),
    hd.style,
    hd.ventWidthScale.toFixed(3),
    hd.hasFenderLouvers ? '1' : '0',
    i.style,
    i.widthRatio.toFixed(3),
    i.heightM.toFixed(3),
    i.hasCanards ? '1' : '0',
    b.style,
    s.style,
    s.finish,
    s.protrusionM.toFixed(3),
  ].join(':');
}
