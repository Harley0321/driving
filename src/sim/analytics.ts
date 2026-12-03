import type {
  CarId,
  ControlInputs,
  DrivetrainState,
  DrivingEventLog,
  Gear,
  RaceDifficulty,
  RaceModeId,
  RaceStandingEntry,
  ScenarioId,
  SessionReport,
  WeatherId,
} from '../types';
import {CAR_PRESETS, DEFAULT_CAR_ID, GEAR_LABELS, SCENARIO_PRESETS} from '../constants';
import {LapTelemetryRecorder} from './lapTelemetry';

export class SessionAnalytics {
  private carId: CarId = DEFAULT_CAR_ID;
  private scenarioId: ScenarioId = 'tutorial';
  private weatherId: WeatherId = 'clear';
  private durationSec = 0;
  private maxSpeedKmh = 0;
  private stalls = 0;
  private grinds = 0;
  private perfectShifts = 0;
  private goodShifts = 0;
  private roughShifts = 0;
  private absEvents = 0;
  private speedingSeconds = 0;
  private redLightViolations = 0;
  private stopSignViolations = 0;
  private collisions = 0;
  private laneObstructions = 0;
  private clutchRideSeconds = 0;
  private optimalRpmSeconds = 0;
  private drivingSeconds = 0;
  private overRevSeconds = 0;
  private luggingSeconds = 0;
  private fuelSamplesSum = 0;
  private fuelSamplesCount = 0;
  private biteHoldSuccesses = 0;
  private absCooldown = 0;
  private speedingCooldown = 0;
  private prevStalled = false;
  private prevGear: Gear = 0;
  private events: DrivingEventLog[] = [];
  private lapTelemetry = new LapTelemetryRecorder();
  private raceSummary: {
    trackName: string;
    modeId?: RaceModeId;
    modeName?: string;
    difficulty?: RaceDifficulty;
    position: number;
    totalCars: number;
    bestLapSec: number | null;
    lapsCompleted: number;
    winnerName?: string | null;
    winnerCarName?: string | null;
    winnerIsPlayer?: boolean;
    raceFailed?: boolean;
    failReason?: string | null;
    totalRaceTimeSec?: number;
    standings?: RaceStandingEntry[];
    rewardsCredits?: number;
    trophyEarned?: boolean;
    isNewRecord?: boolean;
    driftScore?: number;
    peakTrapSpeedKmh?: number;
    dragReactionSec?: number | null;
    dragLaunchGrade?: string | null;
    seriesRound?: number;
    seriesTotalRounds?: number;
    seriesPoints?: number;
    seriesChampion?: boolean;
  } | null = null;

  reset(scenarioId: ScenarioId, weatherId: WeatherId, carId: CarId = this.carId): void {
    this.carId = carId;
    this.scenarioId = scenarioId;
    this.weatherId = weatherId;
    this.durationSec = 0;
    this.maxSpeedKmh = 0;
    this.stalls = 0;
    this.grinds = 0;
    this.perfectShifts = 0;
    this.goodShifts = 0;
    this.roughShifts = 0;
    this.absEvents = 0;
    this.speedingSeconds = 0;
    this.redLightViolations = 0;
    this.stopSignViolations = 0;
    this.collisions = 0;
    this.laneObstructions = 0;
    this.clutchRideSeconds = 0;
    this.optimalRpmSeconds = 0;
    this.drivingSeconds = 0;
    this.overRevSeconds = 0;
    this.luggingSeconds = 0;
    this.fuelSamplesSum = 0;
    this.fuelSamplesCount = 0;
    this.biteHoldSuccesses = 0;
    this.absCooldown = 0;
    this.speedingCooldown = 0;
    this.prevStalled = false;
    this.prevGear = 0;
    this.events = [];
    this.lapTelemetry.reset();
    this.raceSummary = null;
  }

  setRaceSummary(
    summary: {
      trackName: string;
      modeId?: RaceModeId;
      modeName?: string;
      difficulty?: RaceDifficulty;
      position: number;
      totalCars: number;
      bestLapSec: number | null;
      lapsCompleted: number;
      winnerName?: string | null;
      winnerCarName?: string | null;
      winnerIsPlayer?: boolean;
      raceFailed?: boolean;
      failReason?: string | null;
      totalRaceTimeSec?: number;
      standings?: RaceStandingEntry[];
      rewardsCredits?: number;
      trophyEarned?: boolean;
      isNewRecord?: boolean;
      driftScore?: number;
      peakTrapSpeedKmh?: number;
      dragReactionSec?: number | null;
      dragLaunchGrade?: string | null;
      seriesRound?: number;
      seriesTotalRounds?: number;
      seriesPoints?: number;
      seriesChampion?: boolean;
    } | null
  ): void {
    this.raceSummary = summary;
  }

  setContext(scenarioId: ScenarioId, weatherId: WeatherId, carId: CarId = this.carId): void {
    this.carId = carId;
    this.scenarioId = scenarioId;
    this.weatherId = weatherId;
  }

  recordRedLightViolation(): void {
    this.redLightViolations += 1;
    this.log('red_light', 'Crossed intersection on a red traffic signal.');
  }

  recordStopSignViolation(): void {
    this.stopSignViolations += 1;
    this.log('stop_sign', 'Rolled past a STOP sign without coming to a complete stop.');
  }

  recordCollision(): void {
    this.collisions += 1;
    this.log('collision', 'Contact with traffic or road barrier.');
  }

  recordLaneObstruction(vehicleName = 'Nearby traffic'): void {
    this.laneObstructions += 1;
    this.log('lane_obstruction', `${vehicleName} honked — lane obstructed or blocked.`);
  }

  recordBiteHoldSuccess(): void {
    this.biteHoldSuccesses += 1;
    this.log('bite_hold', 'Controlled clutch smoothly at the biting point.');
  }

  update(
    dt: number,
    state: DrivetrainState,
    inputs: ControlInputs,
    currentLap = 1
  ): void {
    this.durationSec += dt;
    this.lapTelemetry.record(
      dt,
      currentLap,
      inputs.throttle,
      inputs.brake,
      state.gear,
      state.speedKmh
    );
    this.absCooldown = Math.max(0, this.absCooldown - dt);
    this.speedingCooldown = Math.max(0, this.speedingCooldown - dt);

    if (state.speedKmh > this.maxSpeedKmh) {
      this.maxSpeedKmh = state.speedKmh;
    }

    // Stall detection edge
    if (state.stalled && !this.prevStalled) {
      this.stalls += 1;
      this.log(
        'stall',
        `Stalled in ${GEAR_LABELS[state.gear]} gear — depress clutch earlier or add gentle throttle.`
      );
    }
    this.prevStalled = state.stalled;

    // Shift quality events
    if (state.lastShiftQuality === 'grind') {
      this.grinds += 1;
      this.log('grind', 'Gear grind: depress clutch fully before selecting a gear.');
    } else if (state.lastShiftQuality === 'perfect') {
      this.perfectShifts += 1;
      this.log(
        'shift_perfect',
        `Rev-matched shift ${GEAR_LABELS[this.prevGear]} → ${GEAR_LABELS[state.gear]}.`
      );
    } else if (state.lastShiftQuality === 'good') {
      this.goodShifts += 1;
      this.log(
        'shift_good',
        `Clean shift ${GEAR_LABELS[this.prevGear]} → ${GEAR_LABELS[state.gear]}.`
      );
    } else if (state.lastShiftQuality === 'rough') {
      this.roughShifts += 1;
      this.log(
        'shift_rough',
        `RPM mismatch on shift to ${GEAR_LABELS[state.gear]} — match revs or ease clutch.`
      );
    }
    this.prevGear = state.gear;

    // ABS trigger
    if (state.absActive && this.absCooldown <= 0) {
      this.absEvents += 1;
      this.absCooldown = 2.0;
      this.log('abs_trigger', 'ABS engaged under heavy braking.');
    }

    // Active driving efficiency metrics
    const car = CAR_PRESETS[this.carId];
    if (state.engineRunning && state.speedKmh > 3) {
      this.drivingSeconds += dt;
      if (state.rpm >= car.optimalRpmLow && state.rpm <= car.optimalRpmHigh && state.gear >= 1) {
        this.optimalRpmSeconds += dt;
      }
      if (state.rpm > car.redlineRpm - 300) {
        this.overRevSeconds += dt;
      }
      if (state.isLugging) {
        this.luggingSeconds += dt;
      }
      if (state.fuelRateL100Km > 0) {
        this.fuelSamplesSum += state.fuelRateL100Km;
        this.fuelSamplesCount += 1;
      }
      // Riding the clutch at cruising speed (> 20 km/h with partial clutch)
      if (
        state.speedKmh > 20 &&
        state.clutchEngagement > 0.15 &&
        state.clutchEngagement < 0.85
      ) {
        this.clutchRideSeconds += dt;
      }
    }

    // Speed limit tracking (disabled on race circuits where flat-out pace is expected)
    if (this.scenarioId !== 'race') {
      const speedLimit = SCENARIO_PRESETS[this.scenarioId].speedLimitKmh;
      if (state.speedKmh > speedLimit + 6) {
        this.speedingSeconds += dt;
        if (this.speedingCooldown <= 0) {
          this.speedingCooldown = 5.0;
          this.log(
            'speeding',
            `Exceeded ${speedLimit} km/h zone (${Math.round(state.speedKmh)} km/h).`
          );
        }
      }
    }
  }

  private log(type: DrivingEventLog['type'], detail: string): void {
    this.events.unshift({
      timestampSec: Math.round(this.durationSec * 10) / 10,
      type,
      detail,
    });
    if (this.events.length > 18) {
      this.events.pop();
    }
  }

  getLiveScores(): {
    clutchSmoothnessScore: number;
    shiftQualityScore: number;
    ecoEfficiencyScore: number;
    trafficSafetyScore: number;
    overallScore: number;
  } {
    const clutchPenalty =
      this.stalls * 12 +
      Math.min(30, this.clutchRideSeconds * 4) +
      this.roughShifts * 5;
    const clutchBonus = Math.min(8, this.biteHoldSuccesses * 3);
    const clutchSmoothnessScore = Math.round(
      Math.min(100, Math.max(0, 100 - clutchPenalty + clutchBonus))
    );

    const totalShifts =
      this.perfectShifts + this.goodShifts + this.roughShifts + this.grinds;
    let shiftQualityScore = 100;
    if (totalShifts > 0) {
      const weighted =
        this.perfectShifts * 100 +
        this.goodShifts * 86 +
        this.roughShifts * 52 +
        this.grinds * 15;
      shiftQualityScore = Math.round(weighted / totalShifts);
    }

    let ecoEfficiencyScore = 92;
    if (this.drivingSeconds > 2) {
      const optimalRatio = this.optimalRpmSeconds / this.drivingSeconds;
      const overRevPenalty = Math.min(35, (this.overRevSeconds / this.drivingSeconds) * 90);
      const lugPenalty = Math.min(25, (this.luggingSeconds / this.drivingSeconds) * 70);
      ecoEfficiencyScore = Math.round(
        Math.min(100, Math.max(0, 55 + optimalRatio * 45 - overRevPenalty - lugPenalty))
      );
    }

    const safetyPenalty =
      this.redLightViolations * 20 +
      this.stopSignViolations * 15 +
      this.collisions * 25 +
      Math.min(18, this.laneObstructions * 4) +
      this.absEvents * 5 +
      Math.min(30, this.speedingSeconds * 2.5);
    const trafficSafetyScore = Math.round(
      Math.min(100, Math.max(0, 100 - safetyPenalty))
    );

    const overallScore = Math.round(
      clutchSmoothnessScore * 0.3 +
        shiftQualityScore * 0.25 +
        ecoEfficiencyScore * 0.2 +
        trafficSafetyScore * 0.25
    );

    return {
      clutchSmoothnessScore,
      shiftQualityScore,
      ecoEfficiencyScore,
      trafficSafetyScore,
      overallScore,
    };
  }

  buildReport(distanceM: number): SessionReport {
    const scores = this.getLiveScores();
    const totalShifts =
      this.perfectShifts + this.goodShifts + this.roughShifts + this.grinds;
    const avgFuelL100Km =
      this.fuelSamplesCount > 0
        ? Math.round((this.fuelSamplesSum / this.fuelSamplesCount) * 10) / 10
        : 0;

    let grade: SessionReport['grade'] = 'D';
    if (scores.overallScore >= 92) grade = 'S';
    else if (scores.overallScore >= 82) grade = 'A';
    else if (scores.overallScore >= 70) grade = 'B';
    else if (scores.overallScore >= 55) grade = 'C';

    const coachingTips: string[] = [];
    if (this.stalls > 0) {
      coachingTips.push(
        `Engine stalled ${this.stalls} time(s). Pause briefly in the 35–58% clutch bite zone with light throttle (1,300 RPM) before releasing fully.`
      );
    }
    if (this.grinds > 0) {
      coachingTips.push(
        `Detected ${this.grinds} gear grind(s). Always push the clutch pedal past 60% before moving the H-shifter.`
      );
    }
    if (this.roughShifts > 1) {
      coachingTips.push(
        'Multiple rough shifts detected. On downshifts, briefly blip the throttle while the clutch is depressed to rev-match.'
      );
    }
    if (this.clutchRideSeconds > 3) {
      coachingTips.push(
        'Avoid resting on partial clutch engagement above 20 km/h—fully release the pedal between shifts to reduce wear.'
      );
    }
    if (this.absEvents > 0) {
      coachingTips.push(
        `ABS activated ${this.absEvents} time(s). Begin braking earlier and downshift progressively in ${this.weatherId} conditions.`
      );
    }
    if (this.redLightViolations > 0) {
      coachingTips.push(
        `Crossed ${this.redLightViolations} red signal(s). Depress the clutch as you roll to a complete stop behind the white line.`
      );
    }
    if (this.stopSignViolations > 0) {
      coachingTips.push(
        `Rolled through ${this.stopSignViolations} STOP sign(s). Come to a complete halt behind the white line and yield before proceeding.`
      );
    }
    if (this.laneObstructions >= 2) {
      coachingTips.push(
        'Traffic honked while your lane was obstructed. Launch promptly on green lights and pull clear of active lanes if stopped.'
      );
    }
    if (scores.ecoEfficiencyScore < 75) {
      coachingTips.push(
        'Shift up between 2,200–2,800 RPM to stay inside the optimal torque & fuel efficiency band.'
      );
    }
    if (coachingTips.length === 0) {
      coachingTips.push(
        'Superb manual control: crisp clutch bite-point launches, clean rev-matched shifts, and disciplined traffic awareness.'
      );
    }

    return {
      carId: this.carId,
      carName: CAR_PRESETS[this.carId].name,
      scenarioId: this.scenarioId,
      weatherId: this.weatherId,
      durationSec: Math.round(this.durationSec),
      distanceKm: Math.round((distanceM / 1000) * 100) / 100,
      overallScore: scores.overallScore,
      grade,
      clutchSmoothnessScore: scores.clutchSmoothnessScore,
      shiftQualityScore: scores.shiftQualityScore,
      ecoEfficiencyScore: scores.ecoEfficiencyScore,
      trafficSafetyScore: scores.trafficSafetyScore,
      stalls: this.stalls,
      grinds: this.grinds,
      perfectShifts: this.perfectShifts,
      roughShifts: this.roughShifts,
      totalShifts,
      absEvents: this.absEvents,
      speedingSeconds: Math.round(this.speedingSeconds),
      redLightViolations: this.redLightViolations,
      stopSignViolations: this.stopSignViolations,
      collisions: this.collisions,
      avgFuelL100Km,
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      ...(this.scenarioId === 'race' && this.raceSummary
        ? {
            raceTrackName: this.raceSummary.trackName,
            raceModeId: this.raceSummary.modeId,
            raceModeName: this.raceSummary.modeName,
            raceDifficulty: this.raceSummary.difficulty,
            racePosition: this.raceSummary.position,
            raceTotalCars: this.raceSummary.totalCars,
            raceBestLapSec: this.raceSummary.bestLapSec,
            raceLapsCompleted: this.raceSummary.lapsCompleted,
            raceWinnerName: this.raceSummary.winnerName ?? undefined,
            raceWinnerCarName: this.raceSummary.winnerCarName ?? undefined,
            raceWinnerIsPlayer: this.raceSummary.winnerIsPlayer,
            raceFailed: this.raceSummary.raceFailed,
            raceFailReason: this.raceSummary.failReason,
            raceTotalTimeSec: this.raceSummary.totalRaceTimeSec,
            raceStandings: this.raceSummary.standings,
            raceRewardsCredits: this.raceSummary.rewardsCredits,
            raceTrophyEarned: this.raceSummary.trophyEarned,
            raceIsNewRecord: this.raceSummary.isNewRecord,
            raceDriftScore: this.raceSummary.driftScore,
            racePeakTrapSpeedKmh: this.raceSummary.peakTrapSpeedKmh,
            raceDragReactionSec: this.raceSummary.dragReactionSec,
            raceDragLaunchGrade: this.raceSummary.dragLaunchGrade,
            raceSeriesRound: this.raceSummary.seriesRound,
            raceSeriesTotalRounds: this.raceSummary.seriesTotalRounds,
            raceSeriesPoints: this.raceSummary.seriesPoints,
            raceSeriesChampion: this.raceSummary.seriesChampion,
          }
        : {}),
      lapTelemetry: this.lapTelemetry.buildSeries(),
      coachingTips,
      recentEvents: [...this.events],
    };
  }
}
