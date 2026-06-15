import type { ProcessType, TempCurvePoint, AgingSimulation, BatchStatus } from '@/types';

export function calcInitialMashTemp(processType: ProcessType, envTemp: number): number {
  if (processType === 'linfan') {
    const riceTemp = 32;
    return Math.round((riceTemp * 0.6 + envTemp * 0.2 + 28 * 0.2) * 10) / 10;
  }
  const riceTemp = 62;
  return Math.round((riceTemp * 0.5 + envTemp * 0.15 + 20 * 0.35) * 10) / 10;
}

export function calcWaterAmount(riceWeight: number, processType: ProcessType): number {
  const ratio = processType === 'linfan' ? 1.2 : 1.5;
  return Math.round(riceWeight * ratio * 10) / 10;
}

export function calcEstimatedPreFermDays(processType: ProcessType, envTemp: number): number {
  const base = processType === 'linfan' ? 7 : 8;
  const tempFactor = envTemp < 15 ? 2 : envTemp > 25 ? -1 : 0;
  return base + tempFactor;
}

export function generateTempCurve(
  processType: ProcessType,
  initialTemp: number,
  envTemp: number,
  preFermDays: number
): TempCurvePoint[] {
  const curve: TempCurvePoint[] = [];
  const peakTemp = processType === 'linfan' ? 36 : 38;
  const peakDay = processType === 'linfan' ? 2.5 : 3;
  const totalDays = preFermDays + 25;

  for (let day = 0; day <= totalDays; day += 0.5) {
    let temp: number;
    if (day <= peakDay) {
      const progress = day / peakDay;
      temp = initialTemp + (peakTemp - initialTemp) * Math.sin(progress * Math.PI / 2);
    } else if (day <= preFermDays) {
      const progress = (day - peakDay) / (preFermDays - peakDay);
      temp = peakTemp - (peakTemp - (envTemp + 10)) * progress;
    } else {
      const postFermProgress = (day - preFermDays) / (totalDays - preFermDays);
      temp = (envTemp + 10) - ((envTemp + 10) - envTemp) * postFermProgress;
    }
    curve.push({ day: Math.round(day * 10) / 10, temp: Math.round(temp * 10) / 10 });
  }
  return curve;
}

export function calcRakingTiming(
  curve: TempCurvePoint[],
  processType: ProcessType
): { day: number; temp: number }[] {
  const peakTemp = processType === 'linfan' ? 36 : 38;
  const timings: { day: number; temp: number }[] = [];

  for (const point of curve) {
    if (point.temp >= peakTemp - 2 && point.temp <= peakTemp + 2 && point.day <= 7) {
      if (!timings.length || point.day - timings[timings.length - 1].day >= 1) {
        timings.push({ day: point.day, temp: point.temp });
      }
    }
  }

  let rakingNum = timings.length + 1;
  for (let day = 1; day <= 7; day++) {
    const dayPoint = curve.find(p => Math.abs(p.day - day) < 0.3);
    if (dayPoint && dayPoint.temp >= peakTemp - 5 && rakingNum <= 8) {
      const alreadyExists = timings.some(t => Math.abs(t.day - day) < 0.8);
      if (!alreadyExists) {
        timings.push({ day, temp: dayPoint.temp });
        rakingNum++;
      }
    }
  }

  return timings.sort((a, b) => a.day - b.day);
}

export function calcSugarAcidRatio(sugarContent: number, acidity: number): number {
  if (acidity <= 0) return 999;
  return Math.round((sugarContent / acidity) * 10) / 10;
}

export function identifyDeviation(sugarAcidRatio: number): 'normal' | 'sweet' | 'sour' {
  if (sugarAcidRatio > 30) return 'sweet';
  if (sugarAcidRatio < 8) return 'sour';
  return 'normal';
}

export function calcFermentationProgress(
  createdAt: string,
  status: BatchStatus,
  preFermDays: number
): { preFermProgress: number; postFermProgress: number; overallProgress: number } {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  const elapsedDays = (now - created) / (1000 * 60 * 60 * 24);
  const totalDays = preFermDays + 25;

  const preFermProgress = Math.min(100, Math.round((elapsedDays / preFermDays) * 100));
  const postFermProgress = elapsedDays > preFermDays
    ? Math.min(100, Math.round(((elapsedDays - preFermDays) / 25) * 100))
    : 0;
  const overallProgress = Math.min(100, Math.round((elapsedDays / totalDays) * 100));

  return { preFermProgress, postFermProgress, overallProgress };
}

export function estimateABV(
  initialSugar: number,
  currentSugar: number
): number {
  const sugarConsumed = Math.max(0, initialSugar - currentSugar);
  return Math.round(sugarConsumed * 0.55 * 10) / 10;
}

export function estimateAcidityProgress(
  daysElapsed: number,
  envTemp: number
): number {
  const baseAcidity = 0.3;
  const growth = baseAcidity + (0.15 * Math.log(1 + daysElapsed)) * (1 + (envTemp - 20) * 0.02);
  return Math.round(Math.max(0.3, growth) * 100) / 100;
}

export function checkRakingFrequency(
  rakingCount: number,
  daysElapsed: number
): { adequate: boolean; advice: string } {
  let expectedMin: number;
  let period: string;

  if (daysElapsed <= 3) {
    expectedMin = Math.floor(daysElapsed * 2);
    period = '前3天';
  } else if (daysElapsed <= 7) {
    expectedMin = 6 + Math.floor((daysElapsed - 3) * 1);
    period = '前7天';
  } else {
    expectedMin = 10;
    period = '发酵全程';
  }

  if (rakingCount < expectedMin * 0.5) {
    return {
      adequate: false,
      advice: `${period}建议至少开耙${expectedMin}次，当前仅${rakingCount}次，供氧不足可能影响菌相，建议增加开耙频次`
    };
  }
  if (rakingCount < expectedMin) {
    return {
      adequate: true,
      advice: `${period}建议开耙${expectedMin}次，当前${rakingCount}次，可适当增加以促进供氧降温`
    };
  }
  return {
    adequate: true,
    advice: `开耙频次充足（${rakingCount}次），供氧与降温效果良好`
  };
}

export function simulateAging(years: number): AgingSimulation {
  const maxColor = 95;
  const maxAroma = 90;
  const maxTaste = 92;
  const maxMellowness = 88;

  return {
    years,
    color: Math.round(Math.min(maxColor, 15 + years * 12 + (years <= 3 ? years * 5 : 15)) * 10) / 10,
    aroma: Math.round(Math.min(maxAroma, 20 + 35 * (1 - Math.exp(-years / 3))) * 10) / 10,
    taste: Math.round(Math.min(maxTaste, 25 + 30 * (1 - Math.exp(-(years - 1) / 3))) * 10) / 10,
    mellowness: Math.round(Math.min(maxMellowness, 15 + 55 * Math.log(1 + years * 0.8)) * 10) / 10,
  };
}

export function generateAgingCurveData(): AgingSimulation[] {
  const data: AgingSimulation[] = [];
  for (let y = 0; y <= 20; y += 0.5) {
    data.push(simulateAging(y));
  }
  return data;
}

export function calcBlendingResult(
  components: { batchId: string; ratio: number; abv: number; acidity: number }[]
): { estimatedABV: number; estimatedAcidity: number } {
  const totalRatio = components.reduce((sum, c) => sum + c.ratio, 0);
  if (totalRatio === 0) return { estimatedABV: 0, estimatedAcidity: 0 };

  const estimatedABV = Math.round(
    components.reduce((sum, c) => sum + c.abv * (c.ratio / totalRatio), 0) * 10
  ) / 10;
  const estimatedAcidity = Math.round(
    components.reduce((sum, c) => sum + c.acidity * (c.ratio / totalRatio), 0) * 100
  ) / 100;

  return { estimatedABV, estimatedAcidity };
}

export function checkTempAlert(
  currentTemp: number,
  targetTemp: number,
  prevTemp: number | null,
  sugarAcidRatio: number | null
): { type: 'overheat' | 'undercool' | 'rapid_rise' | 'acid_spoilage' | 'sweet_stagnation'; severity: 'warning' | 'critical'; message: string } | null {
  if (currentTemp > targetTemp + 5) {
    return {
      type: 'overheat',
      severity: currentTemp > targetTemp + 8 ? 'critical' : 'warning',
      message: `醪温${currentTemp}℃超出设定${targetTemp}℃达${(currentTemp - targetTemp).toFixed(1)}℃，请立即开耙散热`
    };
  }
  if (currentTemp < targetTemp - 5) {
    return {
      type: 'undercool',
      severity: currentTemp < targetTemp - 10 ? 'critical' : 'warning',
      message: `醪温${currentTemp}℃低于设定${targetTemp}℃达${(targetTemp - currentTemp).toFixed(1)}℃，发酵可能停滞`
    };
  }
  if (prevTemp !== null && currentTemp - prevTemp > 3) {
    return {
      type: 'rapid_rise',
      severity: 'warning',
      message: `醪温升温${(currentTemp - prevTemp).toFixed(1)}℃/次，速率过快，建议开耙控温`
    };
  }
  if (sugarAcidRatio !== null && sugarAcidRatio < 8) {
    return {
      type: 'acid_spoilage',
      severity: sugarAcidRatio < 5 ? 'critical' : 'warning',
      message: `糖酸比${sugarAcidRatio}偏低，存在酸败风险，请检查发酵状况`
    };
  }
  if (sugarAcidRatio !== null && sugarAcidRatio > 30) {
    return {
      type: 'sweet_stagnation',
      severity: sugarAcidRatio > 40 ? 'critical' : 'warning',
      message: `糖酸比${sugarAcidRatio}偏高，糖化过快或发酵不足，酒体偏甜腻`
    };
  }
  return null;
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

export function getNextVatNumber(existingBatches: { vatNumber: string }[]): string {
  const nums = existingBatches
    .map(b => parseInt(b.vatNumber.replace(/\D/g, ''), 10))
    .filter(n => !isNaN(n));
  const maxNum = nums.length ? Math.max(...nums) : 0;
  return `缸${String(maxNum + 1).padStart(3, '0')}`;
}
