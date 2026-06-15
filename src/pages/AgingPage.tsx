import { useState, useMemo } from 'react';
import {
  Wine,
  Plus,
  Trash2,
  Clock,
  Thermometer,
  FlaskConical,
  AlertTriangle,
  ArrowRightLeft,
  Hourglass,
  Beaker,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { useBrewStore } from '@/store';
import {
  simulateAging,
  generateAgingCurveData,
  calcBlendingResult,
  estimateABV,
  estimateAcidityProgress,
} from '@/utils/calculations';
import type { BlendingComponent, ArchiveEvent } from '@/types';

const EVENT_ICONS: Record<ArchiveEvent['type'], React.ElementType> = {
  created: Wine,
  raking: ArrowRightLeft,
  temp_record: Thermometer,
  alert: AlertTriangle,
  status_change: Hourglass,
  blending: Beaker,
  aging: FlaskConical,
};

export default function AgingPage() {
  const { batches, blends, addBlend, deleteBlend, getArchiveForBatch, getTempRecordsForBatch } = useBrewStore();
  const [agingYears, setAgingYears] = useState(3);
  const [blendName, setBlendName] = useState('');
  const [blendComponents, setBlendComponents] = useState<BlendingComponent[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [componentRatio, setComponentRatio] = useState(50);
  const [archiveBatchId, setArchiveBatchId] = useState('');

  const eligibleBatches = batches.filter((b) => b.status === 'completed' || b.status === 'aging');
  const agingSim = useMemo(() => simulateAging(agingYears), [agingYears]);
  const curveData = useMemo(() => generateAgingCurveData(), []);

  const metrics = [
    { key: 'color' as const, label: '色度', value: agingSim.color, color: 'bg-amber-600' },
    { key: 'aroma' as const, label: '香气', value: agingSim.aroma, color: 'bg-amber-400' },
    { key: 'taste' as const, label: '味道', value: agingSim.taste, color: 'bg-green-500' },
    { key: 'mellowness' as const, label: '醇化度', value: agingSim.mellowness, color: 'bg-purple-400' },
  ];

  const batchABVAcidity = useMemo(() => {
    const map = new Map<string, { abv: number; acidity: number }>();
    for (const c of blendComponents) {
      const batch = batches.find((b) => b.id === c.batchId);
      if (!batch) continue;
      const records = getTempRecordsForBatch(c.batchId);
      const latest = records.length > 0 ? records[records.length - 1] : null;
      const currentSugar = latest?.sugarContent ?? 8;
      const daysElapsed = (Date.now() - new Date(batch.createdAt).getTime()) / (86400000);
      map.set(c.batchId, {
        abv: estimateABV(18, currentSugar),
        acidity: estimateAcidityProgress(daysElapsed, batch.envTemp),
      });
    }
    return map;
  }, [blendComponents, batches, getTempRecordsForBatch]);

  const blendingResult = useMemo(() => {
    if (!blendComponents.length) return { estimatedABV: 0, estimatedAcidity: 0 };
    const items = blendComponents.map((c) => {
      const data = batchABVAcidity.get(c.batchId) ?? { abv: 0, acidity: 0 };
      return { batchId: c.batchId, ratio: c.ratio, abv: data.abv, acidity: data.acidity };
    });
    return calcBlendingResult(items);
  }, [blendComponents, batchABVAcidity]);

  const handleAddComponent = () => {
    if (!selectedBatchId || blendComponents.some((c) => c.batchId === selectedBatchId)) return;
    setBlendComponents([...blendComponents, { batchId: selectedBatchId, ratio: componentRatio }]);
    setComponentRatio(50);
  };

  const handleRemoveComponent = (batchId: string) => {
    setBlendComponents(blendComponents.filter((c) => c.batchId !== batchId));
  };

  const handleSaveBlend = () => {
    if (!blendName.trim() || !blendComponents.length) return;
    addBlend({
      name: blendName.trim(),
      components: blendComponents,
      estimatedABV: blendingResult.estimatedABV,
      estimatedAcidity: blendingResult.estimatedAcidity,
    });
    setBlendName('');
    setBlendComponents([]);
  };

  const archive = archiveBatchId ? getArchiveForBatch(archiveBatchId) : undefined;

  return (
    <div className="space-y-6">
      <h2 className="font-serif text-2xl font-bold text-brew-heading">勾调陈酿</h2>

      <section className="bg-brew-card rounded-xl p-5 border border-brew-border">
        <h3 className="text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
          <Clock size={18} className="text-brew-accent" /> 陈酿模拟
        </h3>
        <div className="mb-4">
          <label className="text-sm text-brew-muted block mb-1">陈酿年限：{agingYears} 年</label>
          <input type="range" min={0} max={20} step={0.5} value={agingYears}
            onChange={(e) => setAgingYears(Number(e.target.value))}
            className="w-full accent-brew-accent" />
        </div>
        <div className="grid grid-cols-4 gap-3 mb-5">
          {metrics.map((m) => (
            <div key={m.key} className="bg-brew-surface rounded-lg p-3 border border-brew-border">
              <div className="text-xs text-brew-muted mb-1">{m.label}</div>
              <div className="text-xl font-bold text-brew-heading">{m.value.toFixed(1)}</div>
              <div className="w-full h-2 bg-brew-bg rounded-full mt-2 overflow-hidden">
                <div className={`h-full rounded-full ${m.color}`} style={{ width: `${Math.min(100, m.value)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={curveData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="years" tick={{ fontSize: 11 }} label={{ value: '年', position: 'insideBottomRight', offset: -5 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#352818', border: '1px solid #4A3728', borderRadius: 8, color: '#F5DEB3' }} />
              <Legend />
              <ReferenceLine x={agingYears} stroke="#FFD54F" strokeDasharray="5 5" label={`${agingYears}年`} />
              <Line type="monotone" dataKey="color" name="色度" stroke="#B8860B" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="aroma" name="香气" stroke="#FFCA28" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="taste" name="味道" stroke="#22C55E" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="mellowness" name="醇化度" stroke="#A78BFA" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-brew-card rounded-xl p-5 border border-brew-border">
        <h3 className="text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
          <Wine size={18} className="text-brew-accent" /> 勾调设计
        </h3>
        <div className="flex gap-3 mb-4">
          <input value={blendName} onChange={(e) => setBlendName(e.target.value)} placeholder="勾调方案名称"
            className="flex-1 bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
        </div>
        <div className="flex gap-3 items-end mb-4">
          <div className="flex-1">
            <label className="text-xs text-brew-muted block mb-1">选择批次</label>
            <select value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text focus:outline-none focus:border-brew-accent">
              <option value="">-- 选择 --</option>
              {eligibleBatches.map((b) => (
                <option key={b.id} value={b.id}>{b.vatNumber}（{b.status === 'completed' ? '已完成' : '陈酿中'}）</option>
              ))}
            </select>
          </div>
          <div className="w-40">
            <label className="text-xs text-brew-muted block mb-1">比例 {componentRatio}%</label>
            <input type="range" min={0} max={100} value={componentRatio}
              onChange={(e) => setComponentRatio(Number(e.target.value))}
              className="w-full accent-brew-accent" />
          </div>
          <button onClick={handleAddComponent} disabled={!selectedBatchId}
            className="px-3 py-2 bg-brew-accent text-brew-bg rounded-lg text-sm font-medium hover:bg-brew-gold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1">
            <Plus size={14} /> 添加
          </button>
        </div>
        {blendComponents.length > 0 && (
          <div className="mb-4 space-y-2">
            {blendComponents.map((c) => {
              const batch = batches.find((b) => b.id === c.batchId);
              return (
                <div key={c.batchId} className="flex items-center justify-between bg-brew-surface rounded-lg px-3 py-2 border border-brew-border text-sm">
                  <span className="text-brew-text">{batch?.vatNumber ?? '未知'}</span>
                  <span className="text-brew-muted">{c.ratio}%</span>
                  <button onClick={() => handleRemoveComponent(c.batchId)} className="text-red-400 hover:text-red-300">
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
            <div className="flex gap-4 text-sm text-brew-muted pt-2 border-t border-brew-border">
              <span>预估酒精度：<strong className="text-brew-heading">{blendingResult.estimatedABV}%</strong></span>
              <span>预估酸度：<strong className="text-brew-heading">{blendingResult.estimatedAcidity} g/L</strong></span>
            </div>
          </div>
        )}
        <button onClick={handleSaveBlend} disabled={!blendName.trim() || !blendComponents.length}
          className="px-4 py-2 bg-brew-accent text-brew-bg rounded-lg text-sm font-medium hover:bg-brew-gold disabled:opacity-40 disabled:cursor-not-allowed">
          保存方案
        </button>
        {blends.length > 0 && (
          <div className="mt-4 space-y-2">
            <h4 className="text-sm font-semibold text-brew-heading">已有方案</h4>
            {blends.map((bl) => (
              <div key={bl.id} className="flex items-center justify-between bg-brew-surface rounded-lg px-3 py-2 border border-brew-border text-sm">
                <div>
                  <span className="text-brew-text font-medium">{bl.name}</span>
                  <span className="text-brew-muted ml-3">{bl.components.length}组分 · {bl.estimatedABV}% · {bl.estimatedAcidity}g/L</span>
                </div>
                <button onClick={() => deleteBlend(bl.id)} className="text-red-400 hover:text-red-300">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-brew-card rounded-xl p-5 border border-brew-border">
        <h3 className="text-lg font-semibold text-brew-heading mb-4 flex items-center gap-2">
          <FlaskConical size={18} className="text-brew-accent" /> 过程档案
        </h3>
        <select value={archiveBatchId} onChange={(e) => setArchiveBatchId(e.target.value)}
          className="w-full bg-brew-surface border border-brew-border rounded-lg px-3 py-2 text-sm text-brew-text mb-4 focus:outline-none focus:border-brew-accent">
          <option value="">-- 选择批次查看档案 --</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.vatNumber}</option>
          ))}
        </select>
        {archive && archive.events.length > 0 && (
          <div className="relative pl-6 border-l-2 border-brew-border space-y-4">
            {archive.events.map((ev, i) => {
              const Icon = EVENT_ICONS[ev.type] ?? Clock;
              return (
                <div key={i} className="relative">
                  <div className="absolute -left-[25px] w-4 h-4 rounded-full bg-brew-surface border-2 border-brew-accent flex items-center justify-center">
                    <Icon size={8} className="text-brew-accent" />
                  </div>
                  <div className="bg-brew-surface rounded-lg px-3 py-2 border border-brew-border">
                    <div className="flex items-center justify-between text-xs text-brew-muted mb-1">
                      <span>{new Date(ev.timestamp).toLocaleString('zh-CN')}</span>
                      <Icon size={12} className="text-brew-muted" />
                    </div>
                    <p className="text-sm text-brew-text">{ev.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {archive && archive.events.length === 0 && (
          <p className="text-sm text-brew-muted">暂无档案记录</p>
        )}
      </section>
    </div>
  );
}
