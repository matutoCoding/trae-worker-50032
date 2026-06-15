import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  RiceBatch,
  MashTempRecord,
  RakingRecord,
  AlertRecord,
  BlendingDesign,
  Recipe,
  ProcessArchive,
  ArchiveEvent,
} from '@/types';
import {
  calcInitialMashTemp,
  calcWaterAmount,
  calcEstimatedPreFermDays,
  generateTempCurve,
  generateId,
  getNextVatNumber,
  checkTempAlert,
  calcSugarAcidRatio,
} from '@/utils/calculations';

interface BrewStore {
  batches: RiceBatch[];
  tempRecords: MashTempRecord[];
  rakingRecords: RakingRecord[];
  alerts: AlertRecord[];
  blends: BlendingDesign[];
  recipes: Recipe[];
  archives: ProcessArchive[];
  selectedBatchId: string | null;
  activeAlerts: AlertRecord[];

  addBatch: (batch: Omit<RiceBatch, 'id' | 'vatNumber' | 'initialMashTemp' | 'waterAmount' | 'estimatedPreFermDays' | 'createdAt'>) => RiceBatch;
  updateBatchStatus: (batchId: string, status: RiceBatch['status']) => void;
  deleteBatch: (batchId: string) => void;
  selectBatch: (batchId: string | null) => void;

  addTempRecord: (record: Omit<MashTempRecord, 'id'>) => void;
  addRakingRecord: (record: Omit<RakingRecord, 'id'>) => void;

  resolveAlert: (alertId: string) => void;
  refreshAlerts: () => void;

  addBlend: (blend: Omit<BlendingDesign, 'id' | 'createdAt'>) => void;
  deleteBlend: (blendId: string) => void;

  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt'>) => void;
  updateRecipe: (recipeId: string, recipe: Partial<Recipe>) => void;
  deleteRecipe: (recipeId: string) => void;

  addArchiveEvent: (batchId: string, event: Omit<ArchiveEvent, 'timestamp'>) => void;

  getBatchById: (id: string) => RiceBatch | undefined;
  getTempRecordsForBatch: (batchId: string) => MashTempRecord[];
  getRakingRecordsForBatch: (batchId: string) => RakingRecord[];
  getAlertsForBatch: (batchId: string) => AlertRecord[];
  getArchiveForBatch: (batchId: string) => ProcessArchive | undefined;
  getTempCurveForBatch: (batchId: string) => { day: number; temp: number }[];
}

export const useBrewStore = create<BrewStore>()(
  persist(
    (set, get) => ({
      batches: [],
      tempRecords: [],
      rakingRecords: [],
      alerts: [],
      blends: [],
      recipes: [],
      archives: [],
      selectedBatchId: null,
      activeAlerts: [],

      addBatch: (batchData) => {
        const id = generateId();
        const vatNumber = getNextVatNumber(get().batches);
        const initialMashTemp = calcInitialMashTemp(batchData.processType, batchData.envTemp);
        const waterAmount = calcWaterAmount(batchData.riceWeight, batchData.processType);
        const estimatedPreFermDays = calcEstimatedPreFermDays(batchData.processType, batchData.envTemp);
        const createdAt = new Date().toISOString();

        const batch: RiceBatch = {
          ...batchData,
          id,
          vatNumber,
          initialMashTemp,
          waterAmount,
          estimatedPreFermDays,
          createdAt,
        };

        set((state) => ({
          batches: [...state.batches, batch],
          archives: [...state.archives, { batchId: id, events: [{ timestamp: createdAt, type: 'created', description: `创建酿造批次 ${vatNumber}，工艺：${batchData.processType === 'linfan' ? '淋饭' : '摊饭'}` }] }],
        }));

        return batch;
      },

      updateBatchStatus: (batchId, status) => {
        set((state) => ({
          batches: state.batches.map((b) => b.id === batchId ? { ...b, status } : b),
          archives: state.archives.map((a) => a.batchId === batchId ? {
            ...a,
            events: [...a.events, { timestamp: new Date().toISOString(), type: 'status_change' as const, description: `状态变更为：${status}` }]
          } : a),
        }));
      },

      deleteBatch: (batchId) => {
        set((state) => ({
          batches: state.batches.filter((b) => b.id !== batchId),
          tempRecords: state.tempRecords.filter((r) => r.batchId !== batchId),
          rakingRecords: state.rakingRecords.filter((r) => r.batchId !== batchId),
          alerts: state.alerts.filter((a) => a.batchId !== batchId),
          archives: state.archives.filter((a) => a.batchId !== batchId),
        }));
      },

      selectBatch: (batchId) => set({ selectedBatchId: batchId }),

      addTempRecord: (record) => {
        const id = generateId();
        const newRecord: MashTempRecord = { ...record, id };

        set((state) => {
          const batch = state.batches.find((b) => b.id === record.batchId);
          if (!batch) return state;

          const tempCurve = generateTempCurve(
            batch.processType,
            batch.initialMashTemp,
            batch.envTemp,
            batch.estimatedPreFermDays
          );

          const daysElapsed = (Date.now() - new Date(batch.createdAt).getTime()) / (1000 * 60 * 60 * 24);
          const curvePoint = tempCurve.find(p => Math.abs(p.day - daysElapsed) < 0.3);
          const targetTemp = curvePoint ? curvePoint.temp : batch.envTemp;

          const prevRecord = [...state.tempRecords]
            .filter(r => r.batchId === record.batchId)
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];

          const sugarAcidRatio = record.acidity > 0 ? calcSugarAcidRatio(record.sugarContent, record.acidity) : null;

          const alertCheck = checkTempAlert(
            record.temperature,
            targetTemp,
            prevRecord ? prevRecord.temperature : null,
            sugarAcidRatio
          );

          const newAlerts: AlertRecord[] = [];
          if (alertCheck) {
            newAlerts.push({
              id: generateId(),
              batchId: record.batchId,
              timestamp: new Date().toISOString(),
              type: alertCheck.type,
              severity: alertCheck.severity,
              message: alertCheck.message,
              resolved: false,
            });
          }

          return {
            tempRecords: [...state.tempRecords, newRecord],
            alerts: [...state.alerts, ...newAlerts],
            activeAlerts: [...state.activeAlerts, ...newAlerts],
            archives: state.archives.map((a) => a.batchId === record.batchId ? {
              ...a,
              events: [...a.events, {
                timestamp: new Date().toISOString(),
                type: 'temp_record' as const,
                description: `醪温${record.temperature}℃、糖度${record.sugarContent}°Bx、酸度${record.acidity}g/L`
              }, ...newAlerts.map(al => ({
                timestamp: al.timestamp,
                type: 'alert' as const,
                description: `[${al.severity === 'critical' ? '严重' : '警告'}] ${al.message}`
              }))]
            } : a),
          };
        });
      },

      addRakingRecord: (record) => {
        const id = generateId();
        const newRecord: RakingRecord = { ...record, id };

        set((state) => ({
          rakingRecords: [...state.rakingRecords, newRecord],
          archives: state.archives.map((a) => a.batchId === record.batchId ? {
            ...a,
            events: [...a.events, {
              timestamp: new Date().toISOString(),
              type: 'raking' as const,
              description: `第${record.rakingNumber}次开耙，耙前${record.tempBeforeRaking}℃→耙后${record.tempAfterRaking}℃`
            }]
          } : a),
        }));
      },

      resolveAlert: (alertId) => {
        set((state) => ({
          alerts: state.alerts.map((a) => a.id === alertId ? { ...a, resolved: true } : a),
          activeAlerts: state.activeAlerts.filter((a) => a.id !== alertId),
        }));
      },

      refreshAlerts: () => {
        set((state) => ({
          activeAlerts: state.alerts.filter((a) => !a.resolved),
        }));
      },

      addBlend: (blendData) => {
        const id = generateId();
        const blend: BlendingDesign = { ...blendData, id, createdAt: new Date().toISOString() };
        set((state) => ({ blends: [...state.blends, blend] }));
      },

      deleteBlend: (blendId) => {
        set((state) => ({ blends: state.blends.filter((b) => b.id !== blendId) }));
      },

      addRecipe: (recipeData) => {
        const id = generateId();
        const recipe: Recipe = { ...recipeData, id, createdAt: new Date().toISOString() };
        set((state) => ({ recipes: [...state.recipes, recipe] }));
      },

      updateRecipe: (recipeId, recipeUpdate) => {
        set((state) => ({
          recipes: state.recipes.map((r) => r.id === recipeId ? { ...r, ...recipeUpdate } : r),
        }));
      },

      deleteRecipe: (recipeId) => {
        set((state) => ({ recipes: state.recipes.filter((r) => r.id !== recipeId) }));
      },

      addArchiveEvent: (batchId, event) => {
        set((state) => ({
          archives: state.archives.map((a) => a.batchId === batchId ? {
            ...a,
            events: [...a.events, { ...event, timestamp: new Date().toISOString() }]
          } : a),
        }));
      },

      getBatchById: (id) => get().batches.find((b) => b.id === id),
      getTempRecordsForBatch: (batchId) => get().tempRecords.filter((r) => r.batchId === batchId).sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()),
      getRakingRecordsForBatch: (batchId) => get().rakingRecords.filter((r) => r.batchId === batchId).sort((a, b) => a.rakingNumber - b.rakingNumber),
      getAlertsForBatch: (batchId) => get().alerts.filter((a) => a.batchId === batchId).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
      getArchiveForBatch: (batchId) => get().archives.find((a) => a.batchId === batchId),
      getTempCurveForBatch: (batchId) => {
        const batch = get().batches.find((b) => b.id === batchId);
        if (!batch) return [];
        return generateTempCurve(batch.processType, batch.initialMashTemp, batch.envTemp, batch.estimatedPreFermDays);
      },
    }),
    {
      name: 'huangjiu-brew-store',
    }
  )
);
