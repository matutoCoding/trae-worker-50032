import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Copy, Trash2, Edit, BookOpen, X, Thermometer } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useBrewStore } from '@/store';
import { generateTempCurve, calcInitialMashTemp, calcEstimatedPreFermDays } from '@/utils/calculations';
import type { WineType, ProcessType, Recipe } from '@/types';
import { WINE_TYPE_LABELS, PROCESS_TYPE_LABELS, RICE_VARIETIES } from '@/types';

const WINE_TYPE_COLORS: Record<WineType, string> = {
  yuanhong: 'bg-red-700/60 text-red-200',
  jiafan: 'bg-amber-700/60 text-amber-200',
  shanniang: 'bg-purple-700/60 text-purple-200',
  xiangxue: 'bg-pink-700/60 text-pink-200',
  custom: 'bg-gray-600/60 text-gray-200',
};

const WINE_TYPE_CURVE_COLORS: Record<WineType, string> = {
  yuanhong: '#ef4444',
  jiafan: '#f59e0b',
  shanniang: '#a855f7',
  xiangxue: '#ec4899',
  custom: '#9ca3af',
};

interface FormState {
  name: string;
  wineType: WineType;
  riceVariety: string;
  soakingHours: number;
  yeastDosage: number;
  wheatQuDosage: number;
  processType: ProcessType;
  envTemp: number;
  rakingStrategy: string;
  notes: string;
}

const defaultForm: FormState = {
  name: '', wineType: 'yuanhong', riceVariety: RICE_VARIETIES[0],
  soakingHours: 48, yeastDosage: 0.5, wheatQuDosage: 10,
  processType: 'linfan', envTemp: 20, rakingStrategy: '', notes: '',
};

export default function RecipePage() {
  const navigate = useNavigate();
  const recipes = useBrewStore((s) => s.recipes);
  const addRecipe = useBrewStore((s) => s.addRecipe);
  const updateRecipe = useBrewStore((s) => s.updateRecipe);
  const deleteRecipe = useBrewStore((s) => s.deleteRecipe);

  const [search, setSearch] = useState('');
  const [filterWineType, setFilterWineType] = useState<WineType | 'all'>('all');
  const [filterProcessType, setFilterProcessType] = useState<ProcessType | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);

  const filtered = useMemo(() => recipes.filter((r) => {
    if (search && !r.name.includes(search)) return false;
    if (filterWineType !== 'all' && r.wineType !== filterWineType) return false;
    if (filterProcessType !== 'all' && r.processType !== filterProcessType) return false;
    return true;
  }), [recipes, search, filterWineType, filterProcessType]);

  const selectedRecipe = recipes.find((r) => r.id === selectedId) ?? null;

  const previewCurve = useMemo(() => {
    const initTemp = calcInitialMashTemp(form.processType, form.envTemp);
    const preDays = calcEstimatedPreFermDays(form.processType, form.envTemp);
    return generateTempCurve(form.processType, initTemp, form.envTemp, preDays);
  }, [form.processType, form.envTemp]);

  const openCreate = () => {
    setEditingId(null);
    setForm(defaultForm);
    setModalOpen(true);
  };

  const openEdit = (r: Recipe) => {
    setEditingId(r.id);
    setForm({
      name: r.name, wineType: r.wineType, riceVariety: r.riceVariety,
      soakingHours: r.soakingHours, yeastDosage: r.yeastDosage,
      wheatQuDosage: r.wheatQuDosage, processType: r.processType,
      envTemp: r.envTemp, rakingStrategy: r.rakingStrategy, notes: r.notes,
    });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) return;
    const initTemp = calcInitialMashTemp(form.processType, form.envTemp);
    const preDays = calcEstimatedPreFermDays(form.processType, form.envTemp);
    const tempCurve = generateTempCurve(form.processType, initTemp, form.envTemp, preDays);
    if (editingId) {
      updateRecipe(editingId, { ...form, tempCurve });
    } else {
      addRecipe({ ...form, tempCurve });
    }
    setModalOpen(false);
  };

  const handleCopy = (r: Recipe) => {
    addRecipe({ ...r, name: r.name + ' (副本)', tempCurve: r.tempCurve });
  };

  const handleDelete = (id: string) => {
    deleteRecipe(id);
    if (selectedId === id) setSelectedId(null);
  };

  const f = (field: keyof FormState, value: string | number) => setForm((p) => ({ ...p, [field]: value }));

  return (
    <div className="flex h-full">
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-serif text-2xl font-bold text-brew-heading flex items-center gap-2">
            <BookOpen className="text-brew-accent" size={24} /> 配方库
          </h1>
          <button onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 bg-brew-accent text-white rounded-lg text-sm font-medium hover:bg-brew-accent/80 transition">
            <Plus size={16} /> 新建配方
          </button>
        </div>

        <div className="flex gap-3 mb-6">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brew-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索配方名称…"
              className="w-full pl-9 pr-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text placeholder-brew-muted focus:outline-none focus:border-brew-accent" />
          </div>
          <select value={filterWineType} onChange={(e) => setFilterWineType(e.target.value as WineType | 'all')}
            className="px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none">
            <option value="all">全部酒型</option>
            {(Object.keys(WINE_TYPE_LABELS) as WineType[]).map((k) => (
              <option key={k} value={k}>{WINE_TYPE_LABELS[k]}</option>
            ))}
          </select>
          <select value={filterProcessType} onChange={(e) => setFilterProcessType(e.target.value as ProcessType | 'all')}
            className="px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none">
            <option value="all">全部工艺</option>
            {(Object.keys(PROCESS_TYPE_LABELS) as ProcessType[]).map((k) => (
              <option key={k} value={k}>{PROCESS_TYPE_LABELS[k]}</option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-brew-muted">
            <BookOpen size={48} className="mb-4 opacity-40" />
            <p className="text-lg mb-2">暂无配方</p>
            <p className="text-sm mb-4">创建第一个配方，开始管理您的黄酒酿造工艺</p>
            <button onClick={openCreate}
              className="flex items-center gap-1.5 px-4 py-2 bg-brew-accent text-white rounded-lg text-sm hover:bg-brew-accent/80">
              <Plus size={16} /> 新建配方
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((r) => (
              <div key={r.id} onClick={() => setSelectedId(r.id)}
                className={`bg-brew-card border rounded-xl p-4 cursor-pointer transition hover:shadow-lg ${
                  selectedId === r.id ? 'border-brew-accent shadow-lg' : 'border-brew-border'}`}>
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-serif text-lg font-semibold text-brew-heading leading-tight">{r.name}</h3>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${WINE_TYPE_COLORS[r.wineType]}`}>
                    {WINE_TYPE_LABELS[r.wineType]}
                  </span>
                </div>
                <p className="text-xs text-brew-muted mb-2">{PROCESS_TYPE_LABELS[r.processType]}</p>
                <div className="grid grid-cols-2 gap-1 text-xs text-brew-text mb-3">
                  <span>米种：{r.riceVariety}</span>
                  <span>浸米：{r.soakingHours}h</span>
                  <span>酒母：{r.yeastDosage}%</span>
                  <span>麦曲：{r.wheatQuDosage}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-brew-muted">{new Date(r.createdAt).toLocaleDateString('zh-CN')}</span>
                  <div className="flex gap-1">
                    <button onClick={(e) => { e.stopPropagation(); openEdit(r); }}
                      className="p-1.5 rounded-md hover:bg-brew-surface text-brew-muted hover:text-brew-accent transition"><Edit size={14} /></button>
                    <button onClick={(e) => { e.stopPropagation(); handleCopy(r); }}
                      className="p-1.5 rounded-md hover:bg-brew-surface text-brew-muted hover:text-amber-400 transition"><Copy size={14} /></button>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(r.id); }}
                      className="p-1.5 rounded-md hover:bg-brew-surface text-brew-muted hover:text-red-400 transition"><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedRecipe && (
        <div className="w-96 border-l border-brew-border bg-brew-surface p-5 overflow-y-auto flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-bold text-brew-heading">{selectedRecipe.name}</h2>
            <button onClick={() => setSelectedId(null)} className="p-1 text-brew-muted hover:text-brew-text"><X size={18} /></button>
          </div>
          <div className="space-y-3 flex-1">
            <div className="flex gap-2">
              <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${WINE_TYPE_COLORS[selectedRecipe.wineType]}`}>
                {WINE_TYPE_LABELS[selectedRecipe.wineType]}
              </span>
              <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-brew-card text-brew-muted">
                {PROCESS_TYPE_LABELS[selectedRecipe.processType]}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm text-brew-text">
              <div>米种：<span className="text-brew-heading">{selectedRecipe.riceVariety}</span></div>
              <div>浸米：<span className="text-brew-heading">{selectedRecipe.soakingHours}h</span></div>
              <div>酒母用量：<span className="text-brew-heading">{selectedRecipe.yeastDosage}%</span></div>
              <div>麦曲用量：<span className="text-brew-heading">{selectedRecipe.wheatQuDosage}%</span></div>
              <div>环境温度：<span className="text-brew-heading">{selectedRecipe.envTemp}℃</span></div>
            </div>
            <div>
              <h4 className="text-sm font-medium text-brew-heading mb-2 flex items-center gap-1">
                <Thermometer size={14} className="text-brew-accent" /> 温度曲线
              </h4>
              <div className="h-40 bg-brew-card rounded-lg p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={selectedRecipe.tempCurve}>
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#a8a29e' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#a8a29e' }} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ background: '#1c1917', border: '1px solid #44403c', fontSize: 12 }} />
                    <Line type="monotone" dataKey="temp" stroke={WINE_TYPE_CURVE_COLORS[selectedRecipe.wineType]} dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            {selectedRecipe.rakingStrategy && (
              <div>
                <h4 className="text-sm font-medium text-brew-heading mb-1">开耙策略</h4>
                <p className="text-sm text-brew-text whitespace-pre-wrap">{selectedRecipe.rakingStrategy}</p>
              </div>
            )}
            {selectedRecipe.notes && (
              <div>
                <h4 className="text-sm font-medium text-brew-heading mb-1">备注</h4>
                <p className="text-sm text-brew-text whitespace-pre-wrap">{selectedRecipe.notes}</p>
              </div>
            )}
          </div>
          <button onClick={() => navigate('/input')}
            className="mt-4 w-full py-2.5 bg-brew-accent text-white rounded-lg text-sm font-medium hover:bg-brew-accent/80 transition">
            应用到新批次
          </button>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setModalOpen(false)}>
          <div className="bg-brew-surface border border-brew-border rounded-2xl p-6 max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-lg font-bold text-brew-heading">{editingId ? '编辑配方' : '新建配方'}</h2>
              <button onClick={() => setModalOpen(false)} className="text-brew-muted hover:text-brew-text"><X size={18} /></button>
            </div>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <input value={form.name} onChange={(e) => f('name', e.target.value)} placeholder="配方名称"
                className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text placeholder-brew-muted focus:outline-none focus:border-brew-accent" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.wineType} onChange={(e) => f('wineType', e.target.value)}
                  className="px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none">
                  {(Object.keys(WINE_TYPE_LABELS) as WineType[]).map((k) => <option key={k} value={k}>{WINE_TYPE_LABELS[k]}</option>)}
                </select>
                <select value={form.riceVariety} onChange={(e) => f('riceVariety', e.target.value)}
                  className="px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none">
                  {RICE_VARIETIES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-brew-muted mb-1 block">浸米时长(h)</label>
                  <input type="number" value={form.soakingHours} onChange={(e) => f('soakingHours', +e.target.value)}
                    className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                </div>
                <div>
                  <label className="text-xs text-brew-muted mb-1 block">酒母用量(%)</label>
                  <input type="number" step="0.1" value={form.yeastDosage} onChange={(e) => f('yeastDosage', +e.target.value)}
                    className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-brew-muted mb-1 block">麦曲用量(%)</label>
                  <input type="number" step="0.1" value={form.wheatQuDosage} onChange={(e) => f('wheatQuDosage', +e.target.value)}
                    className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                </div>
                <div>
                  <label className="text-xs text-brew-muted mb-1 block">环境温度(℃)</label>
                  <input type="number" value={form.envTemp} onChange={(e) => f('envTemp', +e.target.value)}
                    className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none focus:border-brew-accent" />
                </div>
              </div>
              <select value={form.processType} onChange={(e) => f('processType', e.target.value)}
                className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text focus:outline-none">
                {(Object.keys(PROCESS_TYPE_LABELS) as ProcessType[]).map((k) => <option key={k} value={k}>{PROCESS_TYPE_LABELS[k]}</option>)}
              </select>
              <textarea value={form.rakingStrategy} onChange={(e) => f('rakingStrategy', e.target.value)} placeholder="开耙策略" rows={2}
                className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text placeholder-brew-muted focus:outline-none focus:border-brew-accent resize-none" />
              <textarea value={form.notes} onChange={(e) => f('notes', e.target.value)} placeholder="备注" rows={2}
                className="w-full px-3 py-2 bg-brew-card border border-brew-border rounded-lg text-sm text-brew-text placeholder-brew-muted focus:outline-none focus:border-brew-accent resize-none" />
              <div>
                <h4 className="text-xs text-brew-muted mb-1">温度曲线预览</h4>
                <div className="h-28 bg-brew-card rounded-lg p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={previewCurve}>
                      <XAxis dataKey="day" tick={{ fontSize: 9, fill: '#a8a29e' }} />
                      <YAxis tick={{ fontSize: 9, fill: '#a8a29e' }} domain={['auto', 'auto']} />
                      <Tooltip contentStyle={{ background: '#1c1917', border: '1px solid #44403c', fontSize: 11 }} />
                      <Line type="monotone" dataKey="temp" stroke={WINE_TYPE_CURVE_COLORS[form.wineType]} dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={handleSave}
                className="flex-1 py-2 bg-brew-accent text-white rounded-lg text-sm font-medium hover:bg-brew-accent/80 transition">保存</button>
              <button onClick={() => setModalOpen(false)}
                className="flex-1 py-2 bg-brew-card border border-brew-border text-brew-text rounded-lg text-sm hover:bg-brew-surface transition">取消</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
