import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Thermometer, AlertTriangle, Filter, LayoutGrid, CheckCircle2, Flame, Wheat } from 'lucide-react';
import { useBrewStore } from '@/store';
import { BATCH_STATUS_LABELS, PROCESS_TYPE_LABELS, type BatchStatus } from '@/types';
import { calcSugarAcidRatio, identifyDeviation } from '@/utils/calculations';

type AlertFilter = 'all' | 'normal' | 'alert' | 'abnormal';

const STATUS_COLORS: Record<BatchStatus, string> = {
  soaking: 'bg-blue-600/80',
  'pre-fermenting': 'bg-amber-600/80',
  'post-fermenting': 'bg-green-600/80',
  aging: 'bg-purple-600/80',
  completed: 'bg-gray-600/80',
};

const STATUS_OPTIONS: (BatchStatus | 'all')[] = ['all', 'soaking', 'pre-fermenting', 'post-fermenting', 'aging', 'completed'];
const ALERT_OPTIONS: { value: AlertFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'normal', label: '正常' },
  { value: 'alert', label: '告警' },
  { value: 'abnormal', label: '异常' },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const batches = useBrewStore((s) => s.batches);
  const tempRecords = useBrewStore((s) => s.tempRecords);
  const activeAlerts = useBrewStore((s) => s.activeAlerts);
  const resolveAlert = useBrewStore((s) => s.resolveAlert);

  const [statusFilter, setStatusFilter] = useState<BatchStatus | 'all'>('all');
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all');

  const batchAlertsMap = useMemo(() => {
    const map = new Map<string, typeof activeAlerts>();
    for (const a of activeAlerts) {
      const list = map.get(a.batchId) || [];
      list.push(a);
      map.set(a.batchId, list);
    }
    return map;
  }, [activeAlerts]);

  const latestTempMap = useMemo(() => {
    const map = new Map<string, { temperature: number; sugarContent: number; acidity: number }>();
    const sorted = [...tempRecords].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    for (const r of sorted) {
      if (!map.has(r.batchId)) {
        map.set(r.batchId, { temperature: r.temperature, sugarContent: r.sugarContent, acidity: r.acidity });
      }
    }
    return map;
  }, [tempRecords]);

  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (alertFilter !== 'all') {
        const hasAlert = batchAlertsMap.has(b.id);
        if (alertFilter === 'normal' && hasAlert) return false;
        if (alertFilter === 'alert') {
          if (!hasAlert) return false;
          const alerts = batchAlertsMap.get(b.id)!;
          if (!alerts.some((a) => a.severity === 'warning')) return false;
        }
        if (alertFilter === 'abnormal') {
          if (!hasAlert) return false;
          const alerts = batchAlertsMap.get(b.id)!;
          if (!alerts.some((a) => a.severity === 'critical')) return false;
        }
      }
      return true;
    });
  }, [batches, statusFilter, alertFilter, batchAlertsMap]);

  const stats = useMemo(() => ({
    total: batches.length,
    preFerm: batches.filter((b) => b.status === 'pre-fermenting').length,
    alertCount: activeAlerts.length,
    completed: batches.filter((b) => b.status === 'completed').length,
  }), [batches, activeAlerts]);

  const getSugarAcidColor = (ratio: number | null) => {
    if (ratio === null) return 'text-brew-muted';
    const dev = identifyDeviation(ratio);
    if (dev === 'sweet') return 'text-amber-400';
    if (dev === 'sour') return 'text-red-400';
    return 'text-green-400';
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <LayoutGrid size={24} className="text-brew-accent" />
        <h1 className="font-serif text-2xl font-bold text-brew-heading">醪温看板</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-brew-muted">
          <Filter size={14} />
          <span>状态：</span>
        </div>
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt}
            onClick={() => setStatusFilter(opt)}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
              statusFilter === opt
                ? 'bg-brew-accent text-brew-bg'
                : 'bg-brew-card border border-brew-border text-brew-text hover:border-brew-accent'
            }`}
          >
            {opt === 'all' ? '全部' : BATCH_STATUS_LABELS[opt]}
          </button>
        ))}
        <div className="w-px h-5 bg-brew-border mx-1" />
        <div className="flex items-center gap-2 text-sm text-brew-muted">
          <span>告警：</span>
        </div>
        {ALERT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setAlertFilter(opt.value)}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
              alertFilter === opt.value
                ? 'bg-brew-accent text-brew-bg'
                : 'bg-brew-card border border-brew-border text-brew-text hover:border-brew-accent'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div className="bg-brew-card border border-brew-border rounded-xl p-4 flex items-center gap-3">
          <Wheat size={20} className="text-brew-accent" />
          <div>
            <div className="text-2xl font-bold text-brew-heading">{stats.total}</div>
            <div className="text-xs text-brew-muted">总批次数</div>
          </div>
        </div>
        <div className="bg-brew-card border border-brew-border rounded-xl p-4 flex items-center gap-3">
          <Flame size={20} className="text-amber-500" />
          <div>
            <div className="text-2xl font-bold text-amber-400">{stats.preFerm}</div>
            <div className="text-xs text-brew-muted">前发酵中</div>
          </div>
        </div>
        <div className="bg-brew-card border border-brew-border rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle size={20} className="text-red-400" />
          <div>
            <div className="text-2xl font-bold text-red-400">{stats.alertCount}</div>
            <div className="text-xs text-brew-muted">告警数</div>
          </div>
        </div>
        <div className="bg-brew-card border border-brew-border rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 size={20} className="text-green-400" />
          <div>
            <div className="text-2xl font-bold text-green-400">{stats.completed}</div>
            <div className="text-xs text-brew-muted">已完成</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div className="xl:col-span-3">
          {filteredBatches.length === 0 ? (
            <div className="bg-brew-card border border-brew-border rounded-xl p-10 text-center text-brew-muted">
              暂无匹配的酿造批次
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBatches.map((batch) => {
                const latest = latestTempMap.get(batch.id);
                const alerts = batchAlertsMap.get(batch.id) || [];
                const sugarAcidRatio = latest && latest.acidity > 0 ? calcSugarAcidRatio(latest.sugarContent, latest.acidity) : null;

                return (
                  <div
                    key={batch.id}
                    onClick={() => navigate(`/fermentation?batch=${batch.id}`)}
                    className="bg-brew-card border border-brew-border rounded-xl p-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-amber-900/20 hover:border-brew-accent/40"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-serif text-lg font-bold text-brew-heading">{batch.vatNumber}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium text-white ${STATUS_COLORS[batch.status]}`}>
                        {BATCH_STATUS_LABELS[batch.status]}
                      </span>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Thermometer size={14} className="text-brew-muted" />
                        <span className="text-brew-muted">当前温度：</span>
                        <span className="font-medium text-brew-text">
                          {latest ? `${latest.temperature}℃` : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-brew-muted">{batch.riceVariety}</span>
                        <span className="text-xs text-brew-muted">{PROCESS_TYPE_LABELS[batch.processType]}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-brew-muted">糖酸比：</span>
                        <span className={`font-medium ${getSugarAcidColor(sugarAcidRatio)}`}>
                          {sugarAcidRatio !== null ? sugarAcidRatio : '—'}
                        </span>
                      </div>

                      <div className="text-xs text-brew-muted">
                        创建于 {new Date(batch.createdAt).toLocaleDateString('zh-CN')}
                      </div>
                    </div>

                    {alerts.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-brew-border flex items-center gap-2">
                        <AlertTriangle size={14} className="text-red-400 animate-pulse-alert" />
                        <span className="text-xs text-red-400 truncate">{alerts[0].message}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-1">
          <div className="bg-brew-card border border-brew-border rounded-xl p-4 sticky top-20">
            <h2 className="font-serif text-base font-bold text-brew-heading mb-3 flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-400" />
              活跃告警
              {activeAlerts.length > 0 && (
                <span className="ml-auto px-1.5 py-0.5 rounded-full bg-red-600 text-white text-xs">{activeAlerts.length}</span>
              )}
            </h2>

            {activeAlerts.length === 0 ? (
              <div className="text-sm text-brew-muted text-center py-6">暂无活跃告警</div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {activeAlerts.map((alert) => {
                  const batch = batches.find((b) => b.id === alert.batchId);
                  return (
                    <div
                      key={alert.id}
                      className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle
                          size={14}
                          className={alert.severity === 'critical' ? 'text-red-400 mt-0.5 shrink-0' : 'text-amber-400 mt-0.5 shrink-0'}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs text-brew-text">{alert.message}</div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-brew-muted">
                            <span>{batch?.vatNumber || '—'}</span>
                            <span>·</span>
                            <span>{new Date(alert.timestamp).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); resolveAlert(alert.id); }}
                          className="text-xs px-2 py-1 rounded bg-brew-border/60 text-brew-text hover:bg-brew-accent hover:text-brew-bg transition-colors shrink-0"
                        >
                          解除
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
