import {CAR_PRESETS} from '../constants';
import type {CarId} from '../types';
import type {CarDesignOption} from '../sim/carCustomization';

export type RearDesignCategory = 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM' | 'Traffic';

export type RearBodyStanceStyle =
  | 'hyper_wide_venturi'
  | 'hyper_aero_buttress'
  | 'hyper_ground_tunnel'
  | 'super_curved_haunch'
  | 'super_sculpted_gt'
  | 'super_low_teardrop'
  | 'jdm_compact_widebody'
  | 'jdm_touge_stance'
  | 'jdm_hatch_tuner'
  | 'luxury_poised_saloon'
  | 'luxury_smooth_gt'
  | 'luxury_clean_estate';

export type RearTaillightStyle =
  // Hypercar (10)
  | 'solen_stacked_prism_slots'
  | 'skagen_triple_blade_fins'
  | 'couronne_floating_horizon_blades'
  | 'breva_chevron_claw_tails'
  | 'stratum_curved_laser_ribbon'
  | 'kalmar_crosshair_hex_slit'
  | 'astrale_orbital_ring_blade'
  | 'cairn_twin_turret_blades'
  | 'grat9_swept_aero_visor'
  | 'mojave_tri_spear_pods'
  // Supercar (10)
  | 'rubino_curved_cowl_bar'
  | 'severn_mesh_floating_blade'
  | 'karst_sculpted_quad_slots'
  | 'kamm_kammback_halo_arc'
  | 'raijin_swept_katana_curve'
  | 'saetta_twin_crescent_claws'
  | 'redrock_endurance_ribbon'
  | 'riptide_wave_blade_twin'
  | 'sturm_hex_jewel_cluster'
  | 'svelto_teardrop_sleek_bar'
  // JDM (10)
  | 'hakone_retro_slat_bars'
  | 'suisei_quad_round_halos'
  | 'kaze_triple_rotary_bar'
  | 'hayate_drift_c_claws'
  | 'raiju_awd_twin_rings'
  | 'arashi_box_rally_brackets'
  | 'rekka_tarmac_stepped_bars'
  | 'hibiki_hatch_l_blades'
  | 'kurokaze_slash_hatch_pods'
  | 'sora_mid_twin_bezel_bars'
  // Luxury (14 - slim full-width LED light bars)
  | 'lumiere_floating_horizon_bar'
  | 'palladian_monolith_silk_bar'
  | 'nocturne_smoked_stealth_bar'
  | 'bastion_fortress_pillar_bar'
  | 'archon_arch_jewel_bar'
  | 'colossus_suv_horizon_bar'
  | 'belgravia_coach_oval_bar'
  | 'savile_estate_stepped_bar'
  | 'henley_coupe_twin_thread'
  | 'cambria_feather_wing_bar'
  | 'lario_flush_silk_ribbon'
  | 'brenner_saloon_crystal_bar'
  | 'greif_fastback_razor_bar'
  | 'akira_zen_horizon_bar';

export type RearDiffuserStyle =
  | 'hyper_venturi_six_blade'
  | 'hyper_twin_tunnel_carbon'
  | 'hyper_center_keel_diffuser'
  | 'hyper_f1_rainlight_tunnel'
  | 'super_curved_five_fin'
  | 'super_sculpted_winglet_diffuser'
  | 'super_clean_strake_apron'
  | 'jdm_honeycomb_twin_fin'
  | 'jdm_honeycomb_spats_diffuser'
  | 'jdm_honeycomb_rally_apron'
  | 'luxury_smooth_valance'
  | 'luxury_satin_diffuser_trim'
  | 'luxury_clean_enclosed_apron';

export type RearExhaustStyle =
  | 'hyper_central_quad_cluster'
  | 'hyper_central_hex_cannons'
  | 'hyper_central_megaphone'
  | 'hyper_highmount_quad_pods'
  | 'hyper_wide_quad_titanium'
  | 'super_outboard_quad_round'
  | 'super_center_quad_cluster'
  | 'super_trapezoid_quad_pods'
  | 'super_staggered_quad_tips'
  | 'jdm_single_ti_cannon'
  | 'jdm_angled_single_cannon'
  | 'jdm_quad_tuner_tips'
  | 'jdm_quad_burnt_cannons'
  | 'luxury_dual_satin_ovals'
  | 'luxury_dual_trapezoid_integrated'
  | 'luxury_hidden_clean_valance';

export type RearWingArchitecture =
  | 'hyper_active_twin_actuator'
  | 'hyper_swan_neck_endurance'
  | 'hyper_dual_plane_track'
  | 'hyper_twin_fin_airbrake'
  | 'super_compact_active_wing'
  | 'super_compact_swan_club'
  | 'super_sculpted_ducktail'
  | 'jdm_tuner_ducktail'
  | 'jdm_gt_drift_with_ducktail'
  | 'jdm_rally_wing_with_lip'
  | 'jdm_hatch_roof_spoiler'
  | 'luxury_flush_integrated_lip'
  | 'luxury_lumiere_active_lip'
  | 'luxury_clean_boot_crease';

export type RearTrimFinish = 'carbon' | 'dark_chrome' | 'brushed_alum' | 'body';

export interface RearDesignProfile {
  id: string;
  category: RearDesignCategory;
  powerHp: number;
  stance: {
    style: RearBodyStanceStyle;
    rearWidthBoost: number; // Extra rear haunch flare scale
    rearTailTaper: number; // 0.72..0.95 plan-view rear tip width ratio
    tailHeightScale: number; // 0.70..1.00 rear deck height multiplier
    cornerSweepM: number; // Outer rear corner wrap-in curvature
  };
  taillight: {
    style: RearTaillightStyle;
    widthRatio: number; // Relative to rear halfW
    heightM: number;
    yOffsetM: number;
    hasFullWidthLightBar: boolean;
    lightBarThicknessM: number;
    housingFinish: RearTrimFinish;
  };
  diffuser: {
    style: RearDiffuserStyle;
    widthRatio: number;
    heightM: number;
    finCount: number;
    hasHoneycombMesh: boolean;
    hasCenterRainLight: boolean;
    hasDeckLouvers: boolean;
    finish: RearTrimFinish;
  };
  exhaust: {
    style: RearExhaustStyle;
    tipRadiusM: number;
    yLiftM: number;
    isHidden: boolean;
    isQuad: boolean;
    isSingleLarge: boolean;
    isCentral: boolean;
    tipFinish: RearTrimFinish;
  };
  wing: {
    architecture: RearWingArchitecture;
    spanRatio: number;
    chordM: number;
    heightOffsetM: number;
    finish: RearTrimFinish;
  };
}

export const CAR_REAR_PROFILES: Record<CarId, RearDesignProfile> = {
  // =========================================================================
  // HYPERCARS (10): Extremely wide rear, large active rear wing, aggressive
  // carbon diffuser, huge central/quad exhausts, sharp LED taillights & aero
  // =========================================================================
  veltari_solen: {
    id: 'rear_veltari_solen',
    category: 'Hypercar',
    powerHp: 870,
    stance: {
      style: 'hyper_wide_venturi',
      rearWidthBoost: 0.088,
      rearTailTaper: 0.86,
      tailHeightScale: 0.76,
      cornerSweepM: 0.068,
    },
    taillight: {
      style: 'solen_stacked_prism_slots',
      widthRatio: 0.44,
      heightM: 0.042,
      yOffsetM: 0.0,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_f1_rainlight_tunnel',
      widthRatio: 1.76,
      heightM: 0.165,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_quad_cluster',
      tipRadiusM: 0.042,
      yLiftM: 0.25,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.94,
      chordM: 0.28,
      heightOffsetM: 0.19,
      finish: 'carbon',
    },
  },

  nordmark_skagen: {
    id: 'rear_nordmark_skagen',
    category: 'Hypercar',
    powerHp: 1480,
    stance: {
      style: 'hyper_aero_buttress',
      rearWidthBoost: 0.082,
      rearTailTaper: 0.82,
      tailHeightScale: 0.78,
      cornerSweepM: 0.074,
    },
    taillight: {
      style: 'skagen_triple_blade_fins',
      widthRatio: 0.42,
      heightM: 0.044,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_twin_tunnel_carbon',
      widthRatio: 1.78,
      heightM: 0.172,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_megaphone',
      tipRadiusM: 0.056,
      yLiftM: 0.14,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_twin_fin_airbrake',
      spanRatio: 1.88,
      chordM: 0.26,
      heightOffsetM: 0.20,
      finish: 'carbon',
    },
  },

  bellerive_couronne: {
    id: 'rear_bellerive_couronne',
    category: 'Hypercar',
    powerHp: 1640,
    stance: {
      style: 'hyper_aero_buttress',
      rearWidthBoost: 0.092,
      rearTailTaper: 0.88,
      tailHeightScale: 0.77,
      cornerSweepM: 0.064,
    },
    taillight: {
      style: 'couronne_floating_horizon_blades',
      widthRatio: 0.48,
      heightM: 0.036,
      yOffsetM: 0.012,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_venturi_six_blade',
      widthRatio: 1.80,
      heightM: 0.176,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_wide_quad_titanium',
      tipRadiusM: 0.044,
      yLiftM: 0.06,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.98,
      chordM: 0.29,
      heightOffsetM: 0.21,
      finish: 'carbon',
    },
  },

  valcaro_breva: {
    id: 'rear_valcaro_breva',
    category: 'Hypercar',
    powerHp: 1025,
    stance: {
      style: 'hyper_wide_venturi',
      rearWidthBoost: 0.086,
      rearTailTaper: 0.85,
      tailHeightScale: 0.76,
      cornerSweepM: 0.072,
    },
    taillight: {
      style: 'breva_chevron_claw_tails',
      widthRatio: 0.42,
      heightM: 0.046,
      yOffsetM: 0.004,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_center_keel_diffuser',
      widthRatio: 1.76,
      heightM: 0.170,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_highmount_quad_pods',
      tipRadiusM: 0.044,
      yLiftM: 0.26,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.96,
      chordM: 0.28,
      heightOffsetM: 0.18,
      finish: 'carbon',
    },
  },

  morven_stratum: {
    id: 'rear_morven_stratum',
    category: 'Hypercar',
    powerHp: 1140,
    stance: {
      style: 'hyper_ground_tunnel',
      rearWidthBoost: 0.104,
      rearTailTaper: 0.80,
      tailHeightScale: 0.71,
      cornerSweepM: 0.078,
    },
    taillight: {
      style: 'stratum_curved_laser_ribbon',
      widthRatio: 0.46,
      heightM: 0.030,
      yOffsetM: -0.016,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_twin_tunnel_carbon',
      widthRatio: 1.82,
      heightM: 0.184,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_megaphone',
      tipRadiusM: 0.058,
      yLiftM: 0.24,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_swan_neck_endurance',
      spanRatio: 2.02,
      chordM: 0.30,
      heightOffsetM: 0.25,
      finish: 'carbon',
    },
  },

  nordmark_kalmar: {
    id: 'rear_nordmark_kalmar',
    category: 'Hypercar',
    powerHp: 685,
    stance: {
      style: 'hyper_ground_tunnel',
      rearWidthBoost: 0.080,
      rearTailTaper: 0.83,
      tailHeightScale: 0.75,
      cornerSweepM: 0.068,
    },
    taillight: {
      style: 'kalmar_crosshair_hex_slit',
      widthRatio: 0.44,
      heightM: 0.036,
      yOffsetM: 0.004,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_f1_rainlight_tunnel',
      widthRatio: 1.74,
      heightM: 0.162,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_hex_cannons',
      tipRadiusM: 0.048,
      yLiftM: 0.23,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.92,
      chordM: 0.25,
      heightOffsetM: 0.17,
      finish: 'carbon',
    },
  },

  veltari_astrale: {
    id: 'rear_veltari_astrale',
    category: 'Hypercar',
    powerHp: 1120,
    stance: {
      style: 'hyper_wide_venturi',
      rearWidthBoost: 0.088,
      rearTailTaper: 0.84,
      tailHeightScale: 0.76,
      cornerSweepM: 0.070,
    },
    taillight: {
      style: 'astrale_orbital_ring_blade',
      widthRatio: 0.46,
      heightM: 0.038,
      yOffsetM: 0.006,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_venturi_six_blade',
      widthRatio: 1.78,
      heightM: 0.168,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_quad_cluster',
      tipRadiusM: 0.042,
      yLiftM: 0.22,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.96,
      chordM: 0.27,
      heightOffsetM: 0.19,
      finish: 'carbon',
    },
  },

  morven_cairn: {
    id: 'rear_morven_cairn',
    category: 'Hypercar',
    powerHp: 1180,
    stance: {
      style: 'hyper_aero_buttress',
      rearWidthBoost: 0.090,
      rearTailTaper: 0.85,
      tailHeightScale: 0.76,
      cornerSweepM: 0.068,
    },
    taillight: {
      style: 'cairn_twin_turret_blades',
      widthRatio: 0.42,
      heightM: 0.044,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_center_keel_diffuser',
      widthRatio: 1.76,
      heightM: 0.172,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_central_hex_cannons',
      tipRadiusM: 0.050,
      yLiftM: 0.23,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_active_twin_actuator',
      spanRatio: 1.96,
      chordM: 0.28,
      heightOffsetM: 0.20,
      finish: 'carbon',
    },
  },

  tauern_grat9: {
    id: 'rear_tauern_grat9',
    category: 'Hypercar',
    powerHp: 940,
    stance: {
      style: 'hyper_wide_venturi',
      rearWidthBoost: 0.086,
      rearTailTaper: 0.86,
      tailHeightScale: 0.77,
      cornerSweepM: 0.064,
    },
    taillight: {
      style: 'grat9_swept_aero_visor',
      widthRatio: 0.48,
      heightM: 0.036,
      yOffsetM: 0.014,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_twin_tunnel_carbon',
      widthRatio: 1.76,
      heightM: 0.166,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_wide_quad_titanium',
      tipRadiusM: 0.044,
      yLiftM: 0.03,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_swan_neck_endurance',
      spanRatio: 2.00,
      chordM: 0.29,
      heightOffsetM: 0.24,
      finish: 'carbon',
    },
  },

  caldera_mojave: {
    id: 'rear_caldera_mojave',
    category: 'Hypercar',
    powerHp: 1240,
    stance: {
      style: 'hyper_ground_tunnel',
      rearWidthBoost: 0.094,
      rearTailTaper: 0.84,
      tailHeightScale: 0.75,
      cornerSweepM: 0.072,
    },
    taillight: {
      style: 'mojave_tri_spear_pods',
      widthRatio: 0.44,
      heightM: 0.042,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'carbon',
    },
    diffuser: {
      style: 'hyper_f1_rainlight_tunnel',
      widthRatio: 1.80,
      heightM: 0.174,
      finCount: 6,
      hasHoneycombMesh: false,
      hasCenterRainLight: true,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'hyper_highmount_quad_pods',
      tipRadiusM: 0.044,
      yLiftM: 0.24,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'hyper_dual_plane_track',
      spanRatio: 2.02,
      chordM: 0.30,
      heightOffsetM: 0.26,
      finish: 'carbon',
    },
  },

  // =========================================================================
  // SUPERCARS (10): Low wide rear, sculpted curved body, sleek LED taillights,
  // sporty rear diffuser, quad exhausts, small rear wing or ducktail spoiler
  // =========================================================================
  veltari_rubino: {
    id: 'rear_veltari_rubino',
    category: 'Supercar',
    powerHp: 825,
    stance: {
      style: 'super_curved_haunch',
      rearWidthBoost: 0.068,
      rearTailTaper: 0.85,
      tailHeightScale: 0.78,
      cornerSweepM: 0.060,
    },
    taillight: {
      style: 'rubino_curved_cowl_bar',
      widthRatio: 0.44,
      heightM: 0.036,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_curved_five_fin',
      widthRatio: 1.66,
      heightM: 0.132,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_center_quad_cluster',
      tipRadiusM: 0.038,
      yLiftM: 0.22,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_sculpted_ducktail',
      spanRatio: 1.48,
      chordM: 0.11,
      heightOffsetM: 0.028,
      finish: 'body',
    },
  },

  morven_severn: {
    id: 'rear_morven_severn',
    category: 'Supercar',
    powerHp: 745,
    stance: {
      style: 'super_low_teardrop',
      rearWidthBoost: 0.064,
      rearTailTaper: 0.84,
      tailHeightScale: 0.77,
      cornerSweepM: 0.064,
    },
    taillight: {
      style: 'severn_mesh_floating_blade',
      widthRatio: 0.42,
      heightM: 0.034,
      yOffsetM: 0.016,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_sculpted_winglet_diffuser',
      widthRatio: 1.64,
      heightM: 0.128,
      finCount: 4,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_trapezoid_quad_pods',
      tipRadiusM: 0.038,
      yLiftM: 0.20,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_active_wing',
      spanRatio: 1.66,
      chordM: 0.19,
      heightOffsetM: 0.10,
      finish: 'carbon',
    },
  },

  tauern_karst6: {
    id: 'rear_tauern_karst6',
    category: 'Supercar',
    powerHp: 545,
    stance: {
      style: 'super_sculpted_gt',
      rearWidthBoost: 0.066,
      rearTailTaper: 0.86,
      tailHeightScale: 0.81,
      cornerSweepM: 0.056,
    },
    taillight: {
      style: 'karst_sculpted_quad_slots',
      widthRatio: 0.44,
      heightM: 0.036,
      yOffsetM: 0.012,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_clean_strake_apron',
      widthRatio: 1.62,
      heightM: 0.124,
      finCount: 4,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'dark_chrome',
    },
    exhaust: {
      style: 'super_outboard_quad_round',
      tipRadiusM: 0.038,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_swan_club',
      spanRatio: 1.74,
      chordM: 0.22,
      heightOffsetM: 0.15,
      finish: 'carbon',
    },
  },

  tauern_kamm: {
    id: 'rear_tauern_kamm',
    category: 'Supercar',
    powerHp: 620,
    stance: {
      style: 'super_low_teardrop',
      rearWidthBoost: 0.062,
      rearTailTaper: 0.84,
      tailHeightScale: 0.79,
      cornerSweepM: 0.060,
    },
    taillight: {
      style: 'kamm_kammback_halo_arc',
      widthRatio: 0.42,
      heightM: 0.044,
      yOffsetM: 0.006,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_curved_five_fin',
      widthRatio: 1.62,
      heightM: 0.122,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_outboard_quad_round',
      tipRadiusM: 0.037,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_sculpted_ducktail',
      spanRatio: 1.46,
      chordM: 0.10,
      heightOffsetM: 0.024,
      finish: 'body',
    },
  },

  kurogane_raijin: {
    id: 'rear_kurogane_raijin',
    category: 'Supercar',
    powerHp: 690,
    stance: {
      style: 'super_sculpted_gt',
      rearWidthBoost: 0.064,
      rearTailTaper: 0.86,
      tailHeightScale: 0.82,
      cornerSweepM: 0.056,
    },
    taillight: {
      style: 'raijin_swept_katana_curve',
      widthRatio: 0.44,
      heightM: 0.040,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_sculpted_winglet_diffuser',
      widthRatio: 1.66,
      heightM: 0.130,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_trapezoid_quad_pods',
      tipRadiusM: 0.038,
      yLiftM: 0.03,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_sculpted_ducktail',
      spanRatio: 1.50,
      chordM: 0.11,
      heightOffsetM: 0.028,
      finish: 'body',
    },
  },

  valcaro_saetta: {
    id: 'rear_valcaro_saetta',
    category: 'Supercar',
    powerHp: 645,
    stance: {
      style: 'super_curved_haunch',
      rearWidthBoost: 0.068,
      rearTailTaper: 0.85,
      tailHeightScale: 0.77,
      cornerSweepM: 0.062,
    },
    taillight: {
      style: 'saetta_twin_crescent_claws',
      widthRatio: 0.42,
      heightM: 0.042,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_curved_five_fin',
      widthRatio: 1.68,
      heightM: 0.134,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: true,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_center_quad_cluster',
      tipRadiusM: 0.037,
      yLiftM: 0.21,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_swan_club',
      spanRatio: 1.72,
      chordM: 0.20,
      heightOffsetM: 0.13,
      finish: 'carbon',
    },
  },

  caldera_redrock: {
    id: 'rear_caldera_redrock',
    category: 'Supercar',
    powerHp: 685,
    stance: {
      style: 'super_curved_haunch',
      rearWidthBoost: 0.066,
      rearTailTaper: 0.86,
      tailHeightScale: 0.78,
      cornerSweepM: 0.058,
    },
    taillight: {
      style: 'redrock_endurance_ribbon',
      widthRatio: 0.46,
      heightM: 0.036,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_clean_strake_apron',
      widthRatio: 1.66,
      heightM: 0.128,
      finCount: 4,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_staggered_quad_tips',
      tipRadiusM: 0.038,
      yLiftM: 0.02,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_active_wing',
      spanRatio: 1.68,
      chordM: 0.19,
      heightOffsetM: 0.10,
      finish: 'carbon',
    },
  },

  caldera_riptide: {
    id: 'rear_caldera_riptide',
    category: 'Supercar',
    powerHp: 715,
    stance: {
      style: 'super_low_teardrop',
      rearWidthBoost: 0.064,
      rearTailTaper: 0.85,
      tailHeightScale: 0.77,
      cornerSweepM: 0.062,
    },
    taillight: {
      style: 'riptide_wave_blade_twin',
      widthRatio: 0.44,
      heightM: 0.038,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_sculpted_winglet_diffuser',
      widthRatio: 1.68,
      heightM: 0.130,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_center_quad_cluster',
      tipRadiusM: 0.038,
      yLiftM: 0.02,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_swan_club',
      spanRatio: 1.70,
      chordM: 0.20,
      heightOffsetM: 0.12,
      finish: 'carbon',
    },
  },

  eisenhart_sturm: {
    id: 'rear_eisenhart_sturm',
    category: 'Supercar',
    powerHp: 615,
    stance: {
      style: 'super_sculpted_gt',
      rearWidthBoost: 0.068,
      rearTailTaper: 0.87,
      tailHeightScale: 0.82,
      cornerSweepM: 0.056,
    },
    taillight: {
      style: 'sturm_hex_jewel_cluster',
      widthRatio: 0.42,
      heightM: 0.044,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_curved_five_fin',
      widthRatio: 1.66,
      heightM: 0.128,
      finCount: 5,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_outboard_quad_round',
      tipRadiusM: 0.039,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_compact_swan_club',
      spanRatio: 1.74,
      chordM: 0.21,
      heightOffsetM: 0.14,
      finish: 'carbon',
    },
  },

  veltari_svelto: {
    id: 'rear_veltari_svelto',
    category: 'Supercar',
    powerHp: 640,
    stance: {
      style: 'super_low_teardrop',
      rearWidthBoost: 0.062,
      rearTailTaper: 0.84,
      tailHeightScale: 0.78,
      cornerSweepM: 0.062,
    },
    taillight: {
      style: 'svelto_teardrop_sleek_bar',
      widthRatio: 0.44,
      heightM: 0.036,
      yOffsetM: 0.010,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'super_clean_strake_apron',
      widthRatio: 1.62,
      heightM: 0.120,
      finCount: 4,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'super_staggered_quad_tips',
      tipRadiusM: 0.038,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'super_sculpted_ducktail',
      spanRatio: 1.48,
      chordM: 0.10,
      heightOffsetM: 0.026,
      finish: 'body',
    },
  },

  // =========================================================================
  // JDM (10): Compact aggressive rear, angular LED taillights, honeycomb
  // diffuser, large single or quad exhausts, ducktail spoiler & tuner details
  // =========================================================================
  asagiri_hakone_lt: {
    id: 'rear_asagiri_hakone_lt',
    category: 'JDM',
    powerHp: 215,
    stance: {
      style: 'jdm_touge_stance',
      rearWidthBoost: 0.034,
      rearTailTaper: 0.88,
      tailHeightScale: 0.85,
      cornerSweepM: 0.040,
    },
    taillight: {
      style: 'hakone_retro_slat_bars',
      widthRatio: 0.44,
      heightM: 0.056,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_spats_diffuser',
      widthRatio: 1.56,
      heightM: 0.115,
      finCount: 3,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'dark_chrome',
    },
    exhaust: {
      style: 'jdm_angled_single_cannon',
      tipRadiusM: 0.056,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.52,
      chordM: 0.11,
      heightOffsetM: 0.030,
      finish: 'body',
    },
  },

  tatsumi_suisei_r: {
    id: 'rear_tatsumi_suisei_r',
    category: 'JDM',
    powerHp: 390,
    stance: {
      style: 'jdm_compact_widebody',
      rearWidthBoost: 0.052,
      rearTailTaper: 0.89,
      tailHeightScale: 0.85,
      cornerSweepM: 0.044,
    },
    taillight: {
      style: 'suisei_quad_round_halos',
      widthRatio: 0.44,
      heightM: 0.058,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_twin_fin',
      widthRatio: 1.62,
      heightM: 0.124,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_quad_burnt_cannons',
      tipRadiusM: 0.044,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.56,
      chordM: 0.12,
      heightOffsetM: 0.034,
      finish: 'body',
    },
  },

  shiden_kaze_r2: {
    id: 'rear_shiden_kaze_r2',
    category: 'JDM',
    powerHp: 315,
    stance: {
      style: 'jdm_touge_stance',
      rearWidthBoost: 0.044,
      rearTailTaper: 0.86,
      tailHeightScale: 0.83,
      cornerSweepM: 0.050,
    },
    taillight: {
      style: 'kaze_triple_rotary_bar',
      widthRatio: 0.46,
      heightM: 0.050,
      yOffsetM: 0.006,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_spats_diffuser',
      widthRatio: 1.60,
      heightM: 0.120,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_single_ti_cannon',
      tipRadiusM: 0.058,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.54,
      chordM: 0.12,
      heightOffsetM: 0.034,
      finish: 'body',
    },
  },

  asagiri_hayate_drift: {
    id: 'rear_asagiri_hayate_drift',
    category: 'JDM',
    powerHp: 465,
    stance: {
      style: 'jdm_compact_widebody',
      rearWidthBoost: 0.072,
      rearTailTaper: 0.89,
      tailHeightScale: 0.84,
      cornerSweepM: 0.044,
    },
    taillight: {
      style: 'hayate_drift_c_claws',
      widthRatio: 0.45,
      heightM: 0.054,
      yOffsetM: 0.006,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_spats_diffuser',
      widthRatio: 1.68,
      heightM: 0.130,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_angled_single_cannon',
      tipRadiusM: 0.060,
      yLiftM: 0.015,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_gt_drift_with_ducktail',
      spanRatio: 1.98,
      chordM: 0.27,
      heightOffsetM: 0.22,
      finish: 'carbon',
    },
  },

  kurogane_raiju_awd: {
    id: 'rear_kurogane_raiju_awd',
    category: 'JDM',
    powerHp: 565,
    stance: {
      style: 'jdm_compact_widebody',
      rearWidthBoost: 0.062,
      rearTailTaper: 0.90,
      tailHeightScale: 0.85,
      cornerSweepM: 0.042,
    },
    taillight: {
      style: 'raiju_awd_twin_rings',
      widthRatio: 0.44,
      heightM: 0.060,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_twin_fin',
      widthRatio: 1.66,
      heightM: 0.132,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_quad_burnt_cannons',
      tipRadiusM: 0.045,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.56,
      chordM: 0.12,
      heightOffsetM: 0.036,
      finish: 'body',
    },
  },

  hoshino_arashi_b4: {
    id: 'rear_hoshino_arashi_b4',
    category: 'JDM',
    powerHp: 325,
    stance: {
      style: 'jdm_touge_stance',
      rearWidthBoost: 0.046,
      rearTailTaper: 0.90,
      tailHeightScale: 0.90,
      cornerSweepM: 0.038,
    },
    taillight: {
      style: 'arashi_box_rally_brackets',
      widthRatio: 0.42,
      heightM: 0.062,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_rally_apron',
      widthRatio: 1.58,
      heightM: 0.124,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'dark_chrome',
    },
    exhaust: {
      style: 'jdm_single_ti_cannon',
      tipRadiusM: 0.056,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.52,
      chordM: 0.12,
      heightOffsetM: 0.034,
      finish: 'body',
    },
  },

  tatsumi_rekka_rs: {
    id: 'rear_tatsumi_rekka_rs',
    category: 'JDM',
    powerHp: 350,
    stance: {
      style: 'jdm_compact_widebody',
      rearWidthBoost: 0.056,
      rearTailTaper: 0.90,
      tailHeightScale: 0.90,
      cornerSweepM: 0.038,
    },
    taillight: {
      style: 'rekka_tarmac_stepped_bars',
      widthRatio: 0.44,
      heightM: 0.058,
      yOffsetM: 0.008,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_rally_apron',
      widthRatio: 1.60,
      heightM: 0.126,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_quad_tuner_tips',
      tipRadiusM: 0.042,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_rally_wing_with_lip',
      spanRatio: 1.78,
      chordM: 0.24,
      heightOffsetM: 0.18,
      finish: 'carbon',
    },
  },

  shiden_hibiki_cs: {
    id: 'rear_shiden_hibiki_cs',
    category: 'JDM',
    powerHp: 275,
    stance: {
      style: 'jdm_hatch_tuner',
      rearWidthBoost: 0.044,
      rearTailTaper: 0.92,
      tailHeightScale: 0.93,
      cornerSweepM: 0.034,
    },
    taillight: {
      style: 'hibiki_hatch_l_blades',
      widthRatio: 0.40,
      heightM: 0.062,
      yOffsetM: 0.032,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_twin_fin',
      widthRatio: 1.56,
      heightM: 0.120,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'dark_chrome',
    },
    exhaust: {
      style: 'jdm_quad_tuner_tips',
      tipRadiusM: 0.040,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_hatch_roof_spoiler',
      spanRatio: 1.44,
      chordM: 0.22,
      heightOffsetM: 0.02,
      finish: 'dark_chrome',
    },
  },

  hoshino_kurokaze_4w: {
    id: 'rear_hoshino_kurokaze_4w',
    category: 'JDM',
    powerHp: 300,
    stance: {
      style: 'jdm_hatch_tuner',
      rearWidthBoost: 0.056,
      rearTailTaper: 0.92,
      tailHeightScale: 0.93,
      cornerSweepM: 0.036,
    },
    taillight: {
      style: 'kurokaze_slash_hatch_pods',
      widthRatio: 0.42,
      heightM: 0.064,
      yOffsetM: 0.032,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_rally_apron',
      widthRatio: 1.60,
      heightM: 0.126,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_quad_burnt_cannons',
      tipRadiusM: 0.042,
      yLiftM: 0.01,
      isHidden: false,
      isQuad: true,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_hatch_roof_spoiler',
      spanRatio: 1.46,
      chordM: 0.22,
      heightOffsetM: 0.02,
      finish: 'carbon',
    },
  },

  tatsumi_sora_m: {
    id: 'rear_tatsumi_sora_m',
    category: 'JDM',
    powerHp: 345,
    stance: {
      style: 'jdm_touge_stance',
      rearWidthBoost: 0.048,
      rearTailTaper: 0.86,
      tailHeightScale: 0.80,
      cornerSweepM: 0.048,
    },
    taillight: {
      style: 'sora_mid_twin_bezel_bars',
      widthRatio: 0.44,
      heightM: 0.052,
      yOffsetM: 0.004,
      hasFullWidthLightBar: false,
      lightBarThicknessM: 0.0,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'jdm_honeycomb_spats_diffuser',
      widthRatio: 1.60,
      heightM: 0.122,
      finCount: 4,
      hasHoneycombMesh: true,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'jdm_single_ti_cannon',
      tipRadiusM: 0.056,
      yLiftM: 0.08,
      isHidden: false,
      isQuad: false,
      isSingleLarge: true,
      isCentral: true,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'jdm_tuner_ducktail',
      spanRatio: 1.50,
      chordM: 0.11,
      heightOffsetM: 0.030,
      finish: 'body',
    },
  },

  // =========================================================================
  // LUXURY (14): Smooth elegant rear, slim full-width LED light bar, refined
  // chrome-free trim, clean bumper, subtle integrated spoiler, dual/hidden exhausts
  // =========================================================================
  bellerive_lumiere: {
    id: 'rear_bellerive_lumiere',
    category: 'Luxury',
    powerHp: 830,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.068,
      rearTailTaper: 0.86,
      tailHeightScale: 0.88,
      cornerSweepM: 0.054,
    },
    taillight: {
      style: 'lumiere_floating_horizon_bar',
      widthRatio: 0.78,
      heightM: 0.022,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.014,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_satin_diffuser_trim',
      widthRatio: 1.62,
      heightM: 0.095,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'carbon',
    },
    exhaust: {
      style: 'luxury_dual_trapezoid_integrated',
      tipRadiusM: 0.042,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_lumiere_active_lip',
      spanRatio: 1.50,
      chordM: 0.15,
      heightOffsetM: 0.036,
      finish: 'body',
    },
  },

  margrave_palladian: {
    id: 'rear_margrave_palladian',
    category: 'Luxury',
    powerHp: 565,
    stance: {
      style: 'luxury_poised_saloon',
      rearWidthBoost: 0.028,
      rearTailTaper: 0.88,
      tailHeightScale: 0.90,
      cornerSweepM: 0.044,
    },
    taillight: {
      style: 'palladian_monolith_silk_bar',
      widthRatio: 0.76,
      heightM: 0.024,
      yOffsetM: 0.012,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.015,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_clean_enclosed_apron',
      widthRatio: 1.54,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_hidden_clean_valance',
      tipRadiusM: 0.036,
      yLiftM: 0.0,
      isHidden: true,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'dark_chrome',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.32,
      chordM: 0.06,
      heightOffsetM: 0.008,
      finish: 'body',
    },
  },

  margrave_nocturne: {
    id: 'rear_margrave_nocturne',
    category: 'Luxury',
    powerHp: 620,
    stance: {
      style: 'luxury_poised_saloon',
      rearWidthBoost: 0.030,
      rearTailTaper: 0.88,
      tailHeightScale: 0.90,
      cornerSweepM: 0.044,
    },
    taillight: {
      style: 'nocturne_smoked_stealth_bar',
      widthRatio: 0.76,
      heightM: 0.020,
      yOffsetM: 0.012,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.013,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_smooth_valance',
      widthRatio: 1.54,
      heightM: 0.090,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'dark_chrome',
    },
    exhaust: {
      style: 'luxury_hidden_clean_valance',
      tipRadiusM: 0.036,
      yLiftM: 0.0,
      isHidden: true,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'dark_chrome',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.32,
      chordM: 0.06,
      heightOffsetM: 0.008,
      finish: 'body',
    },
  },

  margrave_bastion: {
    id: 'rear_margrave_bastion',
    category: 'Luxury',
    powerHp: 600,
    stance: {
      style: 'luxury_clean_estate',
      rearWidthBoost: 0.030,
      rearTailTaper: 0.90,
      tailHeightScale: 0.95,
      cornerSweepM: 0.040,
    },
    taillight: {
      style: 'bastion_fortress_pillar_bar',
      widthRatio: 0.78,
      heightM: 0.024,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.016,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_satin_diffuser_trim',
      widthRatio: 1.56,
      heightM: 0.092,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_trapezoid_integrated',
      tipRadiusM: 0.044,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.34,
      chordM: 0.08,
      heightOffsetM: 0.010,
      finish: 'body',
    },
  },

  eisenhart_archon: {
    id: 'rear_eisenhart_archon',
    category: 'Luxury',
    powerHp: 625,
    stance: {
      style: 'luxury_poised_saloon',
      rearWidthBoost: 0.028,
      rearTailTaper: 0.87,
      tailHeightScale: 0.90,
      cornerSweepM: 0.046,
    },
    taillight: {
      style: 'archon_arch_jewel_bar',
      widthRatio: 0.76,
      heightM: 0.022,
      yOffsetM: 0.012,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.014,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_clean_enclosed_apron',
      widthRatio: 1.54,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_hidden_clean_valance',
      tipRadiusM: 0.036,
      yLiftM: 0.0,
      isHidden: true,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'dark_chrome',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.32,
      chordM: 0.06,
      heightOffsetM: 0.008,
      finish: 'body',
    },
  },

  eisenhart_colossus: {
    id: 'rear_eisenhart_colossus',
    category: 'Luxury',
    powerHp: 575,
    stance: {
      style: 'luxury_clean_estate',
      rearWidthBoost: 0.032,
      rearTailTaper: 0.90,
      tailHeightScale: 0.98,
      cornerSweepM: 0.040,
    },
    taillight: {
      style: 'colossus_suv_horizon_bar',
      widthRatio: 0.78,
      heightM: 0.024,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.016,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_clean_enclosed_apron',
      widthRatio: 1.56,
      heightM: 0.094,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_hidden_clean_valance',
      tipRadiusM: 0.038,
      yLiftM: 0.0,
      isHidden: true,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'dark_chrome',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.34,
      chordM: 0.08,
      heightOffsetM: 0.010,
      finish: 'body',
    },
  },

  margrave_belgravia: {
    id: 'rear_margrave_belgravia',
    category: 'Luxury',
    powerHp: 545,
    stance: {
      style: 'luxury_poised_saloon',
      rearWidthBoost: 0.038,
      rearTailTaper: 0.87,
      tailHeightScale: 0.90,
      cornerSweepM: 0.048,
    },
    taillight: {
      style: 'belgravia_coach_oval_bar',
      widthRatio: 0.76,
      heightM: 0.022,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.014,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_smooth_valance',
      widthRatio: 1.54,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_satin_ovals',
      tipRadiusM: 0.044,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.32,
      chordM: 0.06,
      heightOffsetM: 0.008,
      finish: 'body',
    },
  },

  margrave_savile: {
    id: 'rear_margrave_savile',
    category: 'Luxury',
    powerHp: 645,
    stance: {
      style: 'luxury_clean_estate',
      rearWidthBoost: 0.032,
      rearTailTaper: 0.90,
      tailHeightScale: 0.97,
      cornerSweepM: 0.042,
    },
    taillight: {
      style: 'savile_estate_stepped_bar',
      widthRatio: 0.78,
      heightM: 0.024,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.015,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_satin_diffuser_trim',
      widthRatio: 1.56,
      heightM: 0.092,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_hidden_clean_valance',
      tipRadiusM: 0.038,
      yLiftM: 0.0,
      isHidden: true,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'dark_chrome',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.34,
      chordM: 0.08,
      heightOffsetM: 0.010,
      finish: 'body',
    },
  },

  margrave_henley: {
    id: 'rear_margrave_henley',
    category: 'Luxury',
    powerHp: 665,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.046,
      rearTailTaper: 0.85,
      tailHeightScale: 0.84,
      cornerSweepM: 0.052,
    },
    taillight: {
      style: 'henley_coupe_twin_thread',
      widthRatio: 0.76,
      heightM: 0.020,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.013,
      housingFinish: 'brushed_alum',
    },
    diffuser: {
      style: 'luxury_smooth_valance',
      widthRatio: 1.54,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_satin_ovals',
      tipRadiusM: 0.044,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_flush_integrated_lip',
      spanRatio: 1.36,
      chordM: 0.07,
      heightOffsetM: 0.014,
      finish: 'body',
    },
  },

  morven_cambria: {
    id: 'rear_morven_cambria',
    category: 'Luxury',
    powerHp: 510,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.046,
      rearTailTaper: 0.85,
      tailHeightScale: 0.84,
      cornerSweepM: 0.052,
    },
    taillight: {
      style: 'cambria_feather_wing_bar',
      widthRatio: 0.78,
      heightM: 0.020,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.013,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_satin_diffuser_trim',
      widthRatio: 1.56,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_trapezoid_integrated',
      tipRadiusM: 0.042,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_flush_integrated_lip',
      spanRatio: 1.38,
      chordM: 0.07,
      heightOffsetM: 0.014,
      finish: 'body',
    },
  },

  veltari_lario: {
    id: 'rear_veltari_lario',
    category: 'Luxury',
    powerHp: 625,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.044,
      rearTailTaper: 0.85,
      tailHeightScale: 0.84,
      cornerSweepM: 0.054,
    },
    taillight: {
      style: 'lario_flush_silk_ribbon',
      widthRatio: 0.76,
      heightM: 0.020,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.013,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_smooth_valance',
      widthRatio: 1.52,
      heightM: 0.086,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_satin_ovals',
      tipRadiusM: 0.042,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_flush_integrated_lip',
      spanRatio: 1.36,
      chordM: 0.07,
      heightOffsetM: 0.014,
      finish: 'body',
    },
  },

  tauern_brenner: {
    id: 'rear_tauern_brenner',
    category: 'Luxury',
    powerHp: 745,
    stance: {
      style: 'luxury_poised_saloon',
      rearWidthBoost: 0.036,
      rearTailTaper: 0.88,
      tailHeightScale: 0.89,
      cornerSweepM: 0.046,
    },
    taillight: {
      style: 'brenner_saloon_crystal_bar',
      widthRatio: 0.78,
      heightM: 0.022,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.014,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_satin_diffuser_trim',
      widthRatio: 1.56,
      heightM: 0.090,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_trapezoid_integrated',
      tipRadiusM: 0.044,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_clean_boot_crease',
      spanRatio: 1.34,
      chordM: 0.07,
      heightOffsetM: 0.010,
      finish: 'body',
    },
  },

  eisenhart_greif: {
    id: 'rear_eisenhart_greif',
    category: 'Luxury',
    powerHp: 625,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.042,
      rearTailTaper: 0.86,
      tailHeightScale: 0.84,
      cornerSweepM: 0.050,
    },
    taillight: {
      style: 'greif_fastback_razor_bar',
      widthRatio: 0.76,
      heightM: 0.021,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.014,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_smooth_valance',
      widthRatio: 1.54,
      heightM: 0.088,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_trapezoid_integrated',
      tipRadiusM: 0.042,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_flush_integrated_lip',
      spanRatio: 1.36,
      chordM: 0.07,
      heightOffsetM: 0.014,
      finish: 'body',
    },
  },

  kurogane_akira: {
    id: 'rear_kurogane_akira',
    category: 'Luxury',
    powerHp: 490,
    stance: {
      style: 'luxury_smooth_gt',
      rearWidthBoost: 0.042,
      rearTailTaper: 0.86,
      tailHeightScale: 0.84,
      cornerSweepM: 0.050,
    },
    taillight: {
      style: 'akira_zen_horizon_bar',
      widthRatio: 0.76,
      heightM: 0.019,
      yOffsetM: 0.010,
      hasFullWidthLightBar: true,
      lightBarThicknessM: 0.012,
      housingFinish: 'dark_chrome',
    },
    diffuser: {
      style: 'luxury_clean_enclosed_apron',
      widthRatio: 1.54,
      heightM: 0.086,
      finCount: 0,
      hasHoneycombMesh: false,
      hasCenterRainLight: false,
      hasDeckLouvers: false,
      finish: 'brushed_alum',
    },
    exhaust: {
      style: 'luxury_dual_satin_ovals',
      tipRadiusM: 0.041,
      yLiftM: 0.0,
      isHidden: false,
      isQuad: false,
      isSingleLarge: false,
      isCentral: false,
      tipFinish: 'brushed_alum',
    },
    wing: {
      architecture: 'luxury_flush_integrated_lip',
      spanRatio: 1.36,
      chordM: 0.07,
      heightOffsetM: 0.014,
      finish: 'body',
    },
  },
};

for (const [id, preset] of Object.entries(CAR_PRESETS)) {
  const rear = CAR_REAR_PROFILES[id as CarId];
  if (rear) {
    rear.category = preset.category as RearDesignCategory;
    rear.powerHp = preset.powerHp;
  }
}

export const TRAFFIC_REAR_PROFILES: Record<string, RearDesignProfile> = {
  exec_sedan_silver: {
    ...CAR_REAR_PROFILES.tauern_brenner,
    id: 'traffic_rear_exec_sedan',
    category: 'Luxury',
    powerHp: 280,
  },
  luxury_suv_obsidian: {
    ...CAR_REAR_PROFILES.margrave_bastion,
    id: 'traffic_rear_luxury_suv',
    category: 'Luxury',
    powerHp: 340,
  },
  exotic_supercar_rosso: {
    ...CAR_REAR_PROFILES.veltari_rubino,
    id: 'traffic_rear_supercar_rosso',
    category: 'Supercar',
    powerHp: 825,
  },
  gt_coupe_sapphire: {
    ...CAR_REAR_PROFILES.eisenhart_greif,
    id: 'traffic_rear_gt_sapphire',
    category: 'Luxury',
    powerHp: 625,
  },
  suv_pearl: {
    ...CAR_REAR_PROFILES.eisenhart_colossus,
    id: 'traffic_rear_suv_pearl',
    category: 'Luxury',
    powerHp: 480,
  },
  sedan_emerald: {
    ...CAR_REAR_PROFILES.margrave_palladian,
    id: 'traffic_rear_sedan_emerald',
    category: 'Luxury',
    powerHp: 215,
  },
  supercar_amber: {
    ...CAR_REAR_PROFILES.valcaro_saetta,
    id: 'traffic_rear_supercar_amber',
    category: 'Supercar',
    powerHp: 645,
  },
  coupe_graphite: {
    ...CAR_REAR_PROFILES.morven_cambria,
    id: 'traffic_rear_coupe_graphite',
    category: 'Luxury',
    powerHp: 510,
  },
};

function clampRear(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundRear3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function cloneRearProfile(profile: RearDesignProfile): RearDesignProfile {
  return {
    ...profile,
    stance: {...profile.stance},
    taillight: {...profile.taillight},
    diffuser: {...profile.diffuser},
    exhaust: {...profile.exhaust},
    wing: {...profile.wing},
  };
}

export function resolveRearDesignProfileForOption(
  baseProfile: RearDesignProfile,
  option: CarDesignOption
): RearDesignProfile {
  const p = cloneRearProfile(baseProfile);
  p.id = `${baseProfile.id}__v_${option}`;

  if (option === 'sporty') {
    p.category = baseProfile.category === 'JDM' ? 'JDM' : 'Supercar';
    p.stance.rearWidthBoost = roundRear3(clampRear(baseProfile.stance.rearWidthBoost * 1.05, 0.032, 0.078));
    p.stance.rearTailTaper = roundRear3(clampRear(baseProfile.stance.rearTailTaper * 0.96, 0.78, 0.91));
    p.taillight.hasFullWidthLightBar = false;
    p.taillight.lightBarThicknessM = 0.0;
    p.taillight.housingFinish = 'dark_chrome';
    p.diffuser.style =
      baseProfile.category === 'JDM' ? 'jdm_honeycomb_twin_fin' : 'super_curved_five_fin';
    p.diffuser.widthRatio = roundRear3(clampRear(baseProfile.diffuser.widthRatio * 1.02, 1.54, 1.74));
    p.diffuser.heightM = roundRear3(clampRear(Math.max(baseProfile.diffuser.heightM, 0.115), 0.105, 0.145));
    p.diffuser.finCount = 5;
    p.diffuser.hasHoneycombMesh = baseProfile.category === 'JDM';
    p.diffuser.hasCenterRainLight = false;
    p.diffuser.hasDeckLouvers = baseProfile.category !== 'Luxury';
    p.diffuser.finish = 'dark_chrome';
    p.exhaust.style = 'super_outboard_quad_round';
    p.exhaust.tipRadiusM = roundRear3(clampRear(baseProfile.exhaust.tipRadiusM, 0.035, 0.044));
    p.exhaust.yLiftM = 0.0;
    p.exhaust.isHidden = false;
    p.exhaust.isQuad = true;
    p.exhaust.isSingleLarge = false;
    p.exhaust.isCentral = false;
    p.exhaust.tipFinish = 'brushed_alum';
    p.wing.architecture =
      baseProfile.wing.architecture === 'jdm_hatch_roof_spoiler'
        ? 'jdm_hatch_roof_spoiler'
        : 'super_sculpted_ducktail';
    p.wing.spanRatio = 1.54;
    p.wing.chordM = 0.14;
    p.wing.heightOffsetM = 0.036;
    p.wing.finish = 'body';
    return p;
  }

  if (option === 'aggressive') {
    p.category = 'Hypercar';
    p.stance.rearWidthBoost = roundRear3(clampRear(Math.max(baseProfile.stance.rearWidthBoost * 1.24, 0.068), 0.068, 0.105));
    p.stance.rearTailTaper = roundRear3(clampRear(baseProfile.stance.rearTailTaper * 0.92, 0.75, 0.88));
    p.taillight.hasFullWidthLightBar = false;
    p.taillight.lightBarThicknessM = 0.0;
    p.taillight.housingFinish = 'carbon';
    p.diffuser.style = 'hyper_f1_rainlight_tunnel';
    p.diffuser.widthRatio = roundRear3(clampRear(Math.max(baseProfile.diffuser.widthRatio, 1.72), 1.68, 1.84));
    p.diffuser.heightM = roundRear3(clampRear(Math.max(baseProfile.diffuser.heightM * 1.20, 0.155), 0.150, 0.185));
    p.diffuser.finCount = 6;
    p.diffuser.hasHoneycombMesh = false;
    p.diffuser.hasCenterRainLight = true;
    p.diffuser.hasDeckLouvers = true;
    p.diffuser.finish = 'carbon';
    p.exhaust.style = 'hyper_wide_quad_titanium';
    p.exhaust.tipRadiusM = 0.046;
    p.exhaust.yLiftM = 0.02;
    p.exhaust.isHidden = false;
    p.exhaust.isQuad = true;
    p.exhaust.isSingleLarge = false;
    p.exhaust.isCentral = false;
    p.exhaust.tipFinish = 'carbon';
    p.wing.architecture = 'hyper_dual_plane_track';
    p.wing.spanRatio = 1.94;
    p.wing.chordM = 0.28;
    p.wing.heightOffsetM = 0.20;
    p.wing.finish = 'carbon';
    return p;
  }

  // Luxury rear: slim continuous horizontal LED light bar, smooth valance, dual satin tips, integrated boot lip
  p.category = 'Luxury';
  p.stance.rearWidthBoost = roundRear3(clampRear(baseProfile.stance.rearWidthBoost * 0.76, 0.018, 0.046));
  p.stance.rearTailTaper = roundRear3(clampRear(Math.max(baseProfile.stance.rearTailTaper, 0.86), 0.86, 0.94));
  p.taillight.hasFullWidthLightBar = true;
  p.taillight.lightBarThicknessM = 0.012;
  p.taillight.housingFinish = 'dark_chrome';
  p.diffuser.style = 'luxury_smooth_valance';
  p.diffuser.widthRatio = roundRear3(clampRear(baseProfile.diffuser.widthRatio * 0.94, 1.44, 1.68));
  p.diffuser.heightM = 0.092;
  p.diffuser.finCount = 0;
  p.diffuser.hasHoneycombMesh = false;
  p.diffuser.hasCenterRainLight = false;
  p.diffuser.hasDeckLouvers = false;
  p.diffuser.finish = 'brushed_alum';
  p.exhaust.style = 'luxury_dual_trapezoid_integrated';
  p.exhaust.tipRadiusM = 0.040;
  p.exhaust.yLiftM = 0.0;
  p.exhaust.isHidden = false;
  p.exhaust.isQuad = false;
  p.exhaust.isSingleLarge = false;
  p.exhaust.isCentral = false;
  p.exhaust.tipFinish = 'brushed_alum';
  p.wing.architecture = 'luxury_flush_integrated_lip';
  p.wing.spanRatio = 1.38;
  p.wing.chordM = 0.07;
  p.wing.heightOffsetM = 0.014;
  p.wing.finish = 'body';
  return p;
}

export function resolveRearDesignProfile(spec: {
  id?: string;
  carId?: string;
  frontDesignId?: string;
  style?: string;
  rearVariant?: CarDesignOption;
}): RearDesignProfile {
  const key = spec.frontDesignId ?? spec.carId;
  let base: RearDesignProfile;
  if (key && key in CAR_REAR_PROFILES) {
    base = CAR_REAR_PROFILES[key as CarId];
  } else if (spec.id && spec.id in TRAFFIC_REAR_PROFILES) {
    base = TRAFFIC_REAR_PROFILES[spec.id];
  } else if (spec.style === 'suv') {
    base = CAR_REAR_PROFILES.margrave_bastion;
  } else if (spec.style === 'sedan') {
    base = CAR_REAR_PROFILES.eisenhart_archon;
  } else if (spec.style === 'coupe') {
    base = CAR_REAR_PROFILES.morven_cambria;
  } else if (spec.style === 'hatchback') {
    base = CAR_REAR_PROFILES.shiden_hibiki_cs;
  } else {
    base = CAR_REAR_PROFILES.valcaro_breva;
  }

  if (spec.rearVariant) {
    return resolveRearDesignProfileForOption(base, spec.rearVariant);
  }
  return base;
}

export function getRearDesignSignature(profile: RearDesignProfile): string {
  return [
    profile.id,
    profile.category,
    profile.stance.style,
    profile.stance.rearWidthBoost.toFixed(3),
    profile.taillight.style,
    profile.taillight.hasFullWidthLightBar ? 'lb1' : 'lb0',
    profile.taillight.lightBarThicknessM.toFixed(3),
    profile.diffuser.style,
    String(profile.diffuser.finCount),
    profile.diffuser.hasHoneycombMesh ? 'hc1' : 'hc0',
    profile.diffuser.hasCenterRainLight ? 'rl1' : 'rl0',
    profile.diffuser.finish,
    profile.exhaust.style,
    profile.exhaust.isHidden ? 'hd1' : 'hd0',
    profile.exhaust.isQuad ? 'q1' : 'q0',
    profile.exhaust.tipFinish,
    profile.wing.architecture,
    profile.wing.spanRatio.toFixed(3),
    profile.wing.finish,
  ].join(':');
}

export function listAllPlayableCarRearIds(): CarId[] {
  return Object.keys(CAR_PRESETS) as CarId[];
}
