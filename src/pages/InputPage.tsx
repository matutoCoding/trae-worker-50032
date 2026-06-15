import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Plus, Trash2, Wheat, Thermometer, Droplets, Clock } from 'lucide-react';
import {
  RICE_VARIETIES,
  PROCESS_TYPE_LABELS,
  BATCH_STATUS_LABELS,
  type ProcessType,
  type RiceBatch,
} from '@/types';
import { useBrewStore } from '@/store';
import { generateTempCurve, calcRakingTiming } from '@/utils/calculations';

const initialForm = {
  riceVariety: RICE_VARIETIES[0],
  soakingHours: 48,
  yeastDosage: 0.8,
  wheatQuDosage: 10,
  envTemp: 20,
  riceWeight: 100,
  processType: 'linfan' as ProcessType,
};

export default function InputPage() {
  const { batches, addBatch, deleteBatch } = useBrewStore();
  const [form, setForm] = useState(initialForm);
  const [lastBatch, setLastBatch] = useState<RiceBatch | null>(null);
  const [tempCurve, setTempCurve] = useState<{ day: number; temp: number }[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const batch = addBatch({
      riceVariety: form.riceVariety,
      soakingHours: form.soakingHours,
      yeastDosage: form.yeastDosage,
      wheatQuDosage: form.wheatQuDosage,
      envTemp: form.envTemp,
      processType: form.processType,
      riceWeight: form.riceWeight,
      status: 'soaking',
    });
    setLastBatch(batch);
    const curve = generateTempCurve(
      batch.processType,
      batch.initialMashTemp,
      batch.envTemp,
      batch.estimatedPreFermDays
    );
    setTempCurve(curve);
    setForm(initialForm);
  };

  const updateField = <K extends keyof typeof initialForm>(key: K, value: (typeof initialForm)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-bold text-brew-heading">投料录入</h1>

      <form onSubmit={handleSubmit} className="bg-brew-card border border-brew-border rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-brew-muted block mb-1">米种</label>
            <select
              value={form.riceVariety}
              onChange={(e) => updateField('riceVariety', e.target.value)}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            >
              {RICE_VARIETIES.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-brew-muted block mb-1">浸米时长（小时）</label>
            <input
              type="number"
              value={form.soakingHours}
              onChange={(e) => updateField('soakingHours', Number(e.target.value))}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="text-sm text-brew-muted block mb-1">酒母用量（g/kg）</label>
            <input
              type="number"
              step="0.1"
              value={form.yeastDosage}
              onChange={(e) => updateField('yeastDosage', Number(e.target.value))}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="text-sm text-brew-muted block mb-1">麦曲用量（g/kg）</label>
            <input
              type="number"
              step="0.1"
              value={form.wheatQuDosage}
              onChange={(e) => updateField('wheatQuDosage', Number(e.target.value))}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="text-sm text-brew-muted block mb-1">环境温度（℃）</label>
            <input
              type="number"
              step="0.1"
              value={form.envTemp}
              onChange={(e) => updateField('envTemp', Number(e.target.value))}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="text-sm text-brew-muted block mb-1">投米量（kg）</label>
            <input
              type="number"
              step="0.1"
              value={form.riceWeight}
              onChange={(e) => updateField('riceWeight', Number(e.target.value))}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-brew-text focus:border-brew-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-sm text-brew-muted block mb-2">工艺类型</label>
          <div className="flex gap-2">
            {(['linfan', 'tanfan'] as ProcessType[]).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => updateField('processType', pt)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  form.processType === pt
                    ? 'bg-brew-accent text-brew-bg'
                    : 'bg-brew-card text-brew-text border border-brew-border hover:bg-brew-border'
                }`}
              >
                {PROCESS_TYPE_LABELS[pt]}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className="bg-brew-accent hover:bg-brew-gold text-brew-bg font-medium px-4 py-2 rounded-lg flex items-center gap-2 transition-colors">
          <Plus size={16} />
          创建批次
        </button>
      </form>

      {lastBatch && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-brew-card border border-brew-border rounded-xl p-5 flex items-center gap-3">
              <Thermometer size={20} className="text-amber-400" />
              <div>
                <div className="text-sm text-brew-muted">落缸品温</div>
                <div className="text-lg font-semibold text-brew-heading">{lastBatch.initialMashTemp}℃</div>
              </div>
            </div>
            <div className="bg-brew-card border border-brew-border rounded-xl p-5 flex items-center gap-3">
              <Droplets size={20} className="text-amber-400" />
              <div>
                <div className="text-sm text-brew-muted">加水量</div>
                <div className="text-lg font-semibold text-brew-heading">{lastBatch.waterAmount}kg</div>
              </div>
            </div>
            <div className="bg-brew-card border border-brew-border rounded-xl p-5 flex items-center gap-3">
              <Clock size={20} className="text-amber-400" />
              <div>
                <div className="text-sm text-brew-muted">预计前发酵天数</div>
                <div className="text-lg font-semibold text-brew-heading">{lastBatch.estimatedPreFermDays}天</div>
              </div>
            </div>
          </div>

          <div className="bg-brew-card border border-brew-border rounded-xl p-5">
            <h2 className="font-serif text-lg font-semibold text-brew-heading mb-3">温度曲线预览</h2>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={tempCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-brew-border, #5c4a2e)" />
                <XAxis dataKey="day" tick={{ fill: '#a89060', fontSize: 12 }} label={{ value: '天', position: 'insideBottomRight', fill: '#a89060' }} />
                <YAxis tick={{ fill: '#a89060', fontSize: 12 }} label={{ value: '℃', position: 'insideTopLeft', fill: '#a89060' }} />
                <Tooltip contentStyle={{ background: '#2c1e10', border: '1px solid #5c4a2e', borderRadius: 8, color: '#f5e6c8' }} />
                <Line type="monotone" dataKey="temp" stroke="#fbbf24" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {batches.length > 0 && (
        <div className="bg-brew-card border border-brew-border rounded-xl p-5">
          <h2 className="font-serif text-lg font-semibold text-brew-heading mb-3 flex items-center gap-2">
            <Wheat size={18} className="text-amber-400" />
            现有批次
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-brew-border text-brew-muted">
                  <th className="text-left py-2 px-3">缸号</th>
                  <th className="text-left py-2 px-3">米种</th>
                  <th className="text-left py-2 px-3">工艺</th>
                  <th className="text-left py-2 px-3">状态</th>
                  <th className="text-left py-2 px-3">创建时间</th>
                  <th className="text-right py-2 px-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-b border-brew-border/50 hover:bg-brew-surface/50 transition-colors">
                    <td className="py-2 px-3 text-brew-heading font-medium">{b.vatNumber}</td>
                    <td className="py-2 px-3 text-brew-text">{b.riceVariety}</td>
                    <td className="py-2 px-3 text-brew-text">{PROCESS_TYPE_LABELS[b.processType]}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-full text-xs bg-amber-900/40 text-amber-300">
                        {BATCH_STATUS_LABELS[b.status]}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-brew-muted">{fmtDate(b.createdAt)}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => deleteBatch(b.id)}
                        className="text-red-400 hover:text-red-300 transition-colors p-1"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
