import { useState } from 'react';
import { AlertTriangle, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useBrewStore } from '@/store';

export default function AlertBanner() {
  const activeAlerts = useBrewStore((s) => s.activeAlerts);
  const resolveAlert = useBrewStore((s) => s.resolveAlert);
  const [expanded, setExpanded] = useState(false);

  if (activeAlerts.length === 0) return null;

  const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length;
  const warningCount = activeAlerts.length - criticalCount;

  return (
    <div className="sticky top-0 z-40">
      <div
        className={`px-6 py-3 flex items-center gap-3 cursor-pointer ${
          criticalCount > 0
            ? 'bg-red-900/80 border-b border-red-700 animate-pulse-alert'
            : 'bg-amber-900/60 border-b border-amber-700'
        }`}
        onClick={() => setExpanded(!expanded)}
      >
        <AlertTriangle size={18} className={criticalCount > 0 ? 'text-red-400' : 'text-amber-400'} />
        <span className="text-sm font-medium text-white">
          {criticalCount > 0 && `${criticalCount}个严重告警`}
          {criticalCount > 0 && warningCount > 0 && ' · '}
          {warningCount > 0 && `${warningCount}个警告`}
        </span>
        <span className="text-xs text-white/60 ml-2">
          {expanded ? '收起' : '展开详情'}
        </span>
        {expanded ? <ChevronUp size={14} className="text-white/60 ml-auto" /> : <ChevronDown size={14} className="text-white/60 ml-auto" />}
      </div>

      {expanded && (
        <div className="bg-brew-surface/95 border-b border-brew-border max-h-60 overflow-y-auto">
          {activeAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`px-6 py-2.5 flex items-start gap-3 border-b border-brew-border/50 ${
                alert.severity === 'critical' ? 'bg-red-900/20' : 'bg-amber-900/10'
              }`}
            >
              <AlertTriangle
                size={14}
                className={`mt-0.5 shrink-0 ${alert.severity === 'critical' ? 'text-red-400' : 'text-amber-400'}`}
              />
              <div className="flex-1 min-w-0">
                <span className={`text-xs font-medium ${alert.severity === 'critical' ? 'text-red-400' : 'text-amber-400'}`}>
                  [{alert.severity === 'critical' ? '严重' : '警告'}]
                </span>
                <span className="text-xs text-brew-text ml-1">{alert.message}</span>
                <span className="text-xs text-brew-muted ml-2">
                  {new Date(alert.timestamp).toLocaleString('zh-CN')}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  resolveAlert(alert.id);
                }}
                className="shrink-0 p-0.5 rounded hover:bg-brew-card text-brew-muted hover:text-brew-text transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
