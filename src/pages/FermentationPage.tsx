import { useState, useMemo } from 'react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Thermometer, Droplets, FlaskConical, GitBranch, Plus, AlertTriangle } from 'lucide-react';
import { useBrewStore } from '@/store';
import {
  calcRakingTiming,
  calcSugarAcidRatio,
  identifyDeviation,
  calcFermentationProgress,
  estimateABV,
  estimateAcidityProgress,
  checkRakingFrequency,
} from '@/utils/calculations';
import { BATCH_STATUS_LABELS } from '@/types';

export default function FermentationPage() {
  const { batches, selectedBatchId, selectBatch, getTempCurveForBatch, getTempRecordsForBatch, getRakingRecordsForBatch, addTempRecord, addRakingRecord } = useBrewStore();
  const [formData, setFormData] = useState({ temperature: '', sugarContent: '', acidity: '' });
  const [rakingForm, setRakingForm] = useState({ tempBeforeRaking: '', tempAfterRaking: '' });

  const batch = batches.find((b) => b.id === selectedBatchId);
  const tempCurve = useMemo(() => batch ? getTempCurveForBatch(batch.id) : [], [batch]);
  const tempRecords = useMemo(() => batch ? getTempRecordsForBatch(batch.id) : [], [batch]);
  const rakingRecords = useMemo(() => batch ? getRakingRecordsForBatch(batch.id) : [], [batch]);
  const rakingTiming = useMemo(() => batch ? calcRakingTiming(tempCurve, batch.processType) : [], [batch, tempCurve]);

  const chartData = useMemo(() => {
    if (!batch) return [];
    const created = new Date(batch.createdAt).getTime();
    const totalDays = batch.estimatedPreFermDays + 25;
    const data: Record<string, number | string>[] = [];
    for (let d = 0; d <= totalDays; d++) {
      const curvePoint = tempCurve.find((p) => Math.abs(p.day - d) < 0.3);
      const record = tempRecords.find((r) => {
        const dayOffset = (new Date(r.timestamp).getTime() - created) / (86400000);
        return Math.abs(dayOffset - d) < 0.5;
      });
      const entry: Record<string, number | string> = { day: d };
      if (curvePoint) entry['设定曲线'] = curvePoint.temp;
      if (record) entry['实际醪温'] = record.temperature;
      data.push(entry);
    }
    return data;
  }, [batch, tempCurve, tempRecords]);

  const rakingRefLines = useMemo(() => {
    if (!batch) return [];
    const rakingDays = rakingRecords.map((r) => {
      const dayOffset = (new Date(r.timestamp).getTime() - new Date(batch.createdAt).getTime()) / 86400000;
      return { day: Math.round(dayOffset * 10) / 10, num: r.rakingNumber };
    });
    return rakingDays;
  }, [batch, rakingRecords]);

  const latestRecord = tempRecords.length > 0 ? tempRecords[tempRecords.length - 1] : null;
  const sugarAcidRatio = latestRecord ? calcSugarAcidRatio(latestRecord.sugarContent, latestRecord.acidity) : null;
  const deviation = sugarAcidRatio ? identifyDeviation(sugarAcidRatio) : null;
  const progress = batch ? calcFermentationProgress(batch.createdAt, batch.status, batch.estimatedPreFermDays) : null;
  const daysElapsed = batch ? (Date.now() - new Date(batch.createdAt).getTime()) / 86400000 : 0;
  const abv = latestRecord ? estimateABV(latestRecord.sugarContent + 8, latestRecord.sugarContent) : null;
  const acidityProg = batch ? estimateAcidityProgress(daysElapsed, batch.envTemp) : null;
  const rakingCheck = batch ? checkRakingFrequency(rakingRecords.length, daysElapsed) : null;

  const deviationStyle = deviation === 'normal' ? 'text-green-400' : deviation === 'sweet' ? 'text-amber-400' : deviation === 'sour' ? 'text-red-400' : '';
  const deviationLabel = deviation === 'normal' ? '正常' : deviation === 'sweet' ? '甜腻倾向' : deviation === 'sour' ? '酸败倾向' : '';
  const deviationBarColor = deviation === 'normal' ? 'bg-green-400' : deviation === 'sweet' ? 'bg-amber-400' : 'bg-red-400';

  const handleSubmitTemp = () => {
    if (!batch || !formData.temperature || !formData.sugarContent || !formData.acidity) return;
    addTempRecord({
      batchId: batch.id,
      timestamp: new Date().toISOString(),
      temperature: Number(formData.temperature),
      sugarContent: Number(formData.sugarContent),
      acidity: Number(formData.acidity),
    });
    setFormData({ temperature: '', sugarContent: '', acidity: '' });
  };

  const handleAddRaking = () => {
    if (!batch || !rakingForm.tempBeforeRaking || !rakingForm.tempAfterRaking) return;
    const nextNum = rakingRecords.length > 0 ? Math.max(...rakingRecords.map((r) => r.rakingNumber)) + 1 : 1;
    addRakingRecord({
      batchId: batch.id,
      timestamp: new Date().toISOString(),
      rakingNumber: nextNum,
      tempBeforeRaking: Number(rakingForm.tempBeforeRaking),
      tempAfterRaking: Number(rakingForm.tempAfterRaking),
    });
    setRakingForm({ tempBeforeRaking: '', tempAfterRaking: '' });
  };

  if (!batches.length) {
    return (
      <div className="flex items-center justify-center h-[80vh] text-brew-muted text-lg">
        暂无酿造批次，请先投料录入
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-bold text-brew-heading">发酵调控</h2>
        <select
          value={selectedBatchId ?? ''}
          onChange={(e) => selectBatch(e.target.value || null)}
          className="bg-brew-card border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent"
        >
          <option value="">选择批次</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.vatNumber} · {b.riceVariety} · {BATCH_STATUS_LABELS[b.status]}
            </option>
          ))}
        </select>
      </div>

      {batch && (
        <>
          <div className="bg-brew-card border border-brew-border rounded-xl p-5">
            <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
              <Thermometer size={20} className="text-amber-400" /> 温度曲线
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" label={{ value: '天数', position: 'insideBottomRight', offset: -5, fill: '#8B7355' }} />
                <YAxis label={{ value: '℃', position: 'insideTopLeft', offset: -5, fill: '#8B7355' }} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ backgroundColor: '#352818', border: '1px solid #4A3728', borderRadius: 8, color: '#F5DEB3' }} />
                <Legend />
                <Line type="monotone" dataKey="设定曲线" stroke="#FFCA28" strokeDasharray="8 4" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="实际醪温" stroke="#FFD54F" dot={{ r: 3, fill: '#FFD54F' }} strokeWidth={2} />
                {rakingRefLines.map((r) => (
                  <ReferenceLine key={r.day} x={r.day} stroke="#F87171" strokeDasharray="4 4" label={{ value: `开耙${r.num}`, fill: '#F87171', fontSize: 11, position: 'top' }} />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-brew-card border border-brew-border rounded-xl p-5">
              <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
                <Droplets size={20} className="text-amber-400" /> 数据录入
              </h3>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-brew-muted mb-1 block">醪温 (℃)</label>
                    <input type="number" step="0.1" value={formData.temperature} onChange={(e) => setFormData((p) => ({ ...p, temperature: e.target.value }))} className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                  </div>
                  <div>
                    <label className="text-xs text-brew-muted mb-1 block">糖度 (°Bx)</label>
                    <input type="number" step="0.1" value={formData.sugarContent} onChange={(e) => setFormData((p) => ({ ...p, sugarContent: e.target.value }))} className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                  </div>
                  <div>
                    <label className="text-xs text-brew-muted mb-1 block">酸度 (g/L)</label>
                    <input type="number" step="0.01" value={formData.acidity} onChange={(e) => setFormData((p) => ({ ...p, acidity: e.target.value }))} className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                  </div>
                </div>
                <button onClick={handleSubmitTemp} className="w-full bg-amber-700 hover:bg-amber-600 text-brew-text font-medium py-2 rounded-lg transition-colors text-sm">
                  记录数据
                </button>
              </div>
            </div>

            <div className="bg-brew-card border border-brew-border rounded-xl p-5">
              <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
                <FlaskConical size={20} className="text-amber-400" /> 糖酸比指标
              </h3>
              {sugarAcidRatio !== null ? (
                <div className="space-y-4">
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-bold text-brew-heading">{sugarAcidRatio}</span>
                    <span className={`text-sm font-medium ${deviationStyle}`}>{deviationLabel}</span>
                  </div>
                  <div className="w-full h-4 bg-brew-surface rounded-full overflow-hidden relative">
                    <div className="absolute left-[20%] w-px h-full bg-brew-border" />
                    <div className="absolute left-[75%] w-px h-full bg-brew-border" />
                    <div className={`h-full rounded-full transition-all duration-500 ${deviationBarColor}`} style={{ width: `${Math.min(100, Math.max(5, (sugarAcidRatio / 50) * 100))}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-brew-muted">
                    <span>酸败 &lt;8</span>
                    <span>正常 8~30</span>
                    <span>甜腻 &gt;30</span>
                  </div>
                </div>
              ) : (
                <p className="text-brew-muted text-sm">暂无数据，请录入温度记录</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-brew-card border border-brew-border rounded-xl p-5">
              <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4">发酵进度</h3>
              {progress && (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-brew-muted">前发酵</span>
                      <span className="text-brew-heading">{progress.preFermProgress}%</span>
                    </div>
                    <div className="w-full h-3 bg-brew-surface rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${progress.preFermProgress}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-brew-muted">后发酵</span>
                      <span className="text-brew-heading">{progress.postFermProgress}%</span>
                    </div>
                    <div className="w-full h-3 bg-brew-surface rounded-full overflow-hidden">
                      <div className="h-full bg-amber-700 rounded-full transition-all duration-500" style={{ width: `${progress.postFermProgress}%` }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-brew-border">
                    <div>
                      <p className="text-xs text-brew-muted">预估酒精度</p>
                      <p className="text-lg font-semibold text-brew-heading">{abv !== null ? `${abv}%vol` : '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-brew-muted">预估酸度</p>
                      <p className="text-lg font-semibold text-brew-heading">{acidityProg !== null ? `${acidityProg} g/L` : '--'}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-brew-card border border-brew-border rounded-xl p-5">
              <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
                <GitBranch size={20} className="text-amber-400" /> 开耙管理
              </h3>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-brew-muted mb-1 block">耙前温度 (℃)</label>
                    <input type="number" step="0.1" value={rakingForm.tempBeforeRaking} onChange={(e) => setRakingForm((p) => ({ ...p, tempBeforeRaking: e.target.value }))} className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                  </div>
                  <div>
                    <label className="text-xs text-brew-muted mb-1 block">耙后温度 (℃)</label>
                    <input type="number" step="0.1" value={rakingForm.tempAfterRaking} onChange={(e) => setRakingForm((p) => ({ ...p, tempAfterRaking: e.target.value }))} className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                  </div>
                </div>
                <button onClick={handleAddRaking} className="w-full flex items-center justify-center gap-2 bg-amber-700 hover:bg-amber-600 text-brew-text font-medium py-2 rounded-lg transition-colors text-sm">
                  <Plus size={16} /> 记录开耙
                </button>
                {rakingRecords.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 mt-2">
                    {rakingRecords.map((r) => (
                      <div key={r.id} className="flex items-center justify-between text-xs bg-brew-surface rounded-lg px-3 py-2">
                        <span className="text-brew-muted">第{r.rakingNumber}次</span>
                        <span className="text-brew-text">{r.tempBeforeRaking}℃ → {r.tempAfterRaking}℃</span>
                        <span className="text-brew-muted">{new Date(r.timestamp).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
                {rakingCheck && (
                  <div className={`flex items-start gap-2 text-xs p-2.5 rounded-lg ${rakingCheck.adequate ? 'bg-green-900/20 text-green-400' : 'bg-red-900/20 text-red-400'}`}>
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{rakingCheck.advice}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-brew-card border border-brew-border rounded-xl p-5">
            <h3 className="font-serif text-lg font-semibold text-brew-heading mb-4">建议开耙时间</h3>
            {rakingTiming.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {rakingTiming.map((t, i) => {
                  const isPast = daysElapsed >= t.day;
                  return (
                    <div key={i} className={`text-center p-3 rounded-lg border ${isPast ? 'bg-brew-surface border-brew-border' : 'bg-amber-900/20 border-amber-700/40'}`}>
                      <p className="text-xs text-brew-muted">第{i + 1}次</p>
                      <p className="text-lg font-semibold text-brew-heading">{t.day}天</p>
                      <p className="text-xs text-brew-muted">{t.temp}℃</p>
                      {isPast && <p className="text-xs text-green-400 mt-1">已过</p>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-brew-muted text-sm">暂无建议</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
