export type ProcessType = 'linfan' | 'tanfan';

export type BatchStatus = 'soaking' | 'pre-fermenting' | 'post-fermenting' | 'aging' | 'completed';

export type WineType = 'yuanhong' | 'jiafan' | 'shanniang' | 'xiangxue' | 'custom';

export type AlertType = 'overheat' | 'undercool' | 'rapid_rise' | 'acid_spoilage' | 'sweet_stagnation';

export type AlertSeverity = 'warning' | 'critical';

export interface RiceBatch {
  id: string;
  vatNumber: string;
  riceVariety: string;
  soakingHours: number;
  yeastDosage: number;
  wheatQuDosage: number;
  envTemp: number;
  processType: ProcessType;
  initialMashTemp: number;
  waterAmount: number;
  estimatedPreFermDays: number;
  createdAt: string;
  status: BatchStatus;
  riceWeight: number;
  recipeId?: string;
}

export interface MashTempRecord {
  id: string;
  batchId: string;
  timestamp: string;
  temperature: number;
  sugarContent: number;
  acidity: number;
}

export interface RakingRecord {
  id: string;
  batchId: string;
  timestamp: string;
  rakingNumber: number;
  tempBeforeRaking: number;
  tempAfterRaking: number;
}

export interface AlertRecord {
  id: string;
  batchId: string;
  timestamp: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  resolved: boolean;
}

export interface AgingSimulation {
  years: number;
  color: number;
  aroma: number;
  taste: number;
  mellowness: number;
}

export interface BlendingDesign {
  id: string;
  name: string;
  components: BlendingComponent[];
  estimatedABV: number;
  estimatedAcidity: number;
  createdAt: string;
}

export interface BlendingComponent {
  batchId: string;
  ratio: number;
}

export interface Recipe {
  id: string;
  name: string;
  wineType: WineType;
  riceVariety: string;
  soakingHours: number;
  yeastDosage: number;
  wheatQuDosage: number;
  processType: ProcessType;
  envTemp: number;
  tempCurve: TempCurvePoint[];
  rakingStrategy: string;
  notes: string;
  createdAt: string;
}

export interface TempCurvePoint {
  day: number;
  temp: number;
}

export interface ProcessArchive {
  batchId: string;
  events: ArchiveEvent[];
}

export interface ArchiveEvent {
  timestamp: string;
  type: 'created' | 'raking' | 'temp_record' | 'alert' | 'status_change' | 'blending' | 'aging';
  description: string;
}

export const RICE_VARIETIES = [
  '金坛糯米',
  '绍兴糯米',
  '太湖糯米',
  '粳糯米',
  '籼糯米',
  '圆糯米',
  '长糯米',
];

export const WINE_TYPE_LABELS: Record<WineType, string> = {
  yuanhong: '元红酒',
  jiafan: '加饭酒',
  shanniang: '善酿酒',
  xiangxue: '香雪酒',
  custom: '自定义',
};

export const PROCESS_TYPE_LABELS: Record<ProcessType, string> = {
  linfan: '淋饭工艺',
  tanfan: '摊饭工艺',
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  soaking: '浸米中',
  'pre-fermenting': '前发酵',
  'post-fermenting': '后发酵',
  aging: '陈酿中',
  completed: '已完成',
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  overheat: '醪温超上限',
  undercool: '醪温过低',
  rapid_rise: '升温过快',
  acid_spoilage: '酸败征兆',
  sweet_stagnation: '甜腻倾向',
};
