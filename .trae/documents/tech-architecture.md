## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端层"
        "React 18 + TypeScript"
        "Tailwind CSS"
        "Zustand 状态管理"
        "Recharts 图表库"
    end
    subgraph "数据层"
        "localStorage 持久化"
        "Zustand Store"
    end
    "前端层" --> "数据层"
```

纯前端架构，使用 localStorage 进行数据持久化，无需后端服务。所有计算逻辑（醪温曲线、开耙时机、糖酸比、陈酿模拟等）均在前端完成。

## 2. 技术说明

- **前端框架**：React 18 + TypeScript + Vite
- **样式方案**：Tailwind CSS 3
- **状态管理**：Zustand（含 persist 中间件，数据持久化至 localStorage）
- **图表库**：Recharts（醪温曲线、糖酸比、陈酿演变曲线）
- **图标库**：lucide-react
- **路由**：react-router-dom v6
- **后端**：无（纯前端应用，数据存储于浏览器 localStorage）
- **数据库**：无（使用 Zustand persist 中间件 + localStorage）

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 重定向至 /input |
| /input | 投料录入页：录入糯米品种、浸米时间、酒药麦曲用量、工艺选择、落缸参数计算 |
| /fermentation | 发酵调控页：醪温曲线对比、开耙提示、糖酸比监控、发酵推进计算 |
| /dashboard | 醪温看板页：多缸并行看板、风险告警、缸体筛选 |
| /aging | 勾调陈酿页：陈酿模拟、勾调设计、工艺档案 |
| /recipes | 配方库页：配方列表、详情、新建/编辑/复制/删除 |

## 4. API定义

无后端API，所有数据通过 Zustand Store 管理。

### 4.1 核心 TypeScript 类型定义

```typescript
interface RiceBatch {
  id: string;
  vatNumber: string;
  riceVariety: string;
  soakingHours: number;
  yeastDosage: number;
  wheatQuDosage: number;
  envTemp: number;
  processType: 'linfan' | 'tanfan';
  initialMashTemp: number;
  waterAmount: number;
  estimatedPreFermDays: number;
  createdAt: string;
  status: 'soaking' | 'pre-fermenting' | 'post-fermenting' | 'aging' | 'completed';
}

interface MashTempRecord {
  id: string;
  batchId: string;
  timestamp: string;
  temperature: number;
  sugarContent: number;
  acidity: number;
}

interface RakingRecord {
  id: string;
  batchId: string;
  timestamp: string;
  rakingNumber: number;
  tempBeforeRaking: number;
  tempAfterRaking: number;
}

interface AlertRecord {
  id: string;
  batchId: string;
  timestamp: string;
  type: 'overheat' | 'undercool' | 'rapid_rise' | 'acid_spoilage' | 'sweet_stagnation';
  severity: 'warning' | 'critical';
  message: string;
  resolved: boolean;
}

interface AgingSimulation {
  batchId: string;
  years: number;
  color: number;
  aroma: number;
  taste: number;
  mellowness: number;
}

interface BlendingDesign {
  id: string;
  name: string;
  components: { batchId: string; ratio: number }[];
  estimatedABV: number;
  estimatedAcidity: number;
}

interface Recipe {
  id: string;
  name: string;
  wineType: 'yuanhong' | 'jiafan' | 'shanniang' | 'xiangxue' | 'custom';
  riceVariety: string;
  soakingHours: number;
  yeastDosage: number;
  wheatQuDosage: number;
  processType: 'linfan' | 'tanfan';
  tempCurve: { day: number; temp: number }[];
  rakingStrategy: string;
  notes: string;
  createdAt: string;
}
```

## 5. 服务器架构图

不适用（纯前端应用）

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "RiceBatch" ||--o{ "MashTempRecord" : "has"
    "RiceBatch" ||--o{ "RakingRecord" : "has"
    "RiceBatch" ||--o{ "AlertRecord" : "has"
    "RiceBatch" ||--o| "AgingSimulation" : "has"
    "BlendingDesign" }o--o{ "RiceBatch" : "uses"
    "Recipe" ||--o{ "RiceBatch" : "derived_from"

    "RiceBatch" {
        string id PK
        string vatNumber
        string riceVariety
        number soakingHours
        number yeastDosage
        number wheatQuDosage
        number envTemp
        string processType
        number initialMashTemp
        number waterAmount
        number estimatedPreFermDays
        string status
        string createdAt
    }

    "MashTempRecord" {
        string id PK
        string batchId FK
        string timestamp
        number temperature
        number sugarContent
        number acidity
    }

    "RakingRecord" {
        string id PK
        string batchId FK
        string timestamp
        number rakingNumber
        number tempBefore
        number tempAfter
    }

    "Recipe" {
        string id PK
        string name
        string wineType
        string processType
        string notes
        string createdAt
    }
```

### 6.2 数据定义语言

使用 Zustand persist 中间件 + localStorage 存储，数据结构以 JSON 格式持久化，无需 SQL DDL。

## 7. 核心算法说明

### 7.1 落缸醪温计算
- **淋饭工艺**：初始醪温 = 淋后饭温（约30-35℃）× 米量权重 + 麦曲降温 + 环温修正
- **摊饭工艺**：初始醪温 = 摊后饭温（约60-65℃）× 米量权重 + 冷却水降温 + 环温修正

### 7.2 醪温设定曲线
- 前发酵期（1-7天）：醪温从初始温度先升后降，峰值约在2-3天（35-38℃），之后逐步回落
- 后发酵期（8-30天）：醪温缓慢降至室温（15-20℃）

### 7.3 开耙时机判定
- 前酵期醪温达到设定峰值±2℃时提示开耙
- 醪温升温速率超过3℃/天时提示开耙散热
- 开耙频次建议：前3天每天2-3次，4-7天每天1-2次

### 7.4 糖酸比偏差识别
- 糖酸比 > 30：甜腻倾向（糖化过快/发酵不足）
- 糖酸比 < 8：酸败倾向（发酵过快/杂菌产酸）
- 正常范围：8-30

### 7.5 陈酿演变模拟
- 色度：随年份线性增加，3年增幅最大
- 香气：1-5年快速提升，5年后趋缓
- 味道：2-3年醇化加速，5年后缓慢提升
- 醇化度：对数增长曲线，趋近饱和值
