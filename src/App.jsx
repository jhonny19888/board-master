import React, { useState, useEffect, useMemo, useRef } from 'react';

// 固定统一存储键名，避免后续更新版本时因换 Key 导致记录看不见
const STORAGE_KEY = 'boardmaster_records_main';
const INIT_FLAG_KEY = 'boardmaster_initialized_main';
const CAPITAL_STORAGE_KEY = 'boardmaster_total_capital_main';

const LEGACY_RECORD_KEYS = [
  'boardmaster_records_v24',
  'boardmaster_records_v23',
  'boardmaster_records_v22',
  'boardmaster_records_v2',
  'boardmaster_records',
];

const LEGACY_CAPITAL_KEYS = [
  'boardmaster_total_capital_v24',
  'boardmaster_total_capital_v23',
  'boardmaster_total_capital_v22',
  'boardmaster_total_capital',
];

// 三大交易类型（核心统计维度）
const TRADE_CATEGORIES = [
  {
    value: '打板交易',
    badgeClass: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  },
  {
    value: '高位回调',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  },
  {
    value: '模式外交易',
    badgeClass: 'bg-purple-500/15 text-purple-300 border border-purple-500/30',
  },
];

// 按交易类型细分打法 / 买入场景
const MODES_BY_CATEGORY = {
  打板交易: [
    '排板（确定性封单）',
    '扫板（点火瞬间抢筹）',
    '半路（板前卡位博弈）',
    '连板分歧水下低吸',
    '弱转强竞价/开盘抢筹',
    '龙头首阴反包',
  ],
  高位回调: [
    '高位回踩5日/10日线低吸',
    '分时均线企稳承接低吸',
    '连板断板次日缩量低吸',
    '板块核心补跌后反抽',
  ],
  模式外交易: [
    '盘中看到异动临时追高',
    '看消息/吹票临时跟风',
    '亏损后想快速回本（情绪单）',
    '无计划随手低吸',
    '其他模式外操作',
  ],
};

// 连板高度选项（增加“无 / 非连板”，不污染首板数据）
const BOARD_HEIGHT_OPTIONS = [
  '无 / 非连板',
  '首板',
  '2板',
  '3板',
  '4板',
  '5板',
  '6进7板+',
];

const LADDER_ONLY_LEVELS = [
  '首板',
  '2板',
  '3板',
  '4板',
  '5板',
  '6进7板+',
];

const EXIT_RESULT_OPTIONS = [
  '次日冲高止盈',
  '连板继续持有',
  '不及预期果断止损',
  '心存侥幸扛单/格局过头',
  '平盘/微亏离场',
];

const SEAL_STATUS_OPTIONS = [
  {
    value: 'success',
    label: '打板成功',
    badgeClass: 'bg-rose-500/20 text-rose-400 border border-rose-500/30',
  },
  {
    value: 'broken',
    label: '发生炸板',
    badgeClass: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
  },
  {
    value: 'unsealed',
    label: '冲板未封',
    badgeClass: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
  },
];

// 细致版策略参考卡片
const STRATEGY_REFERENCE_CARDS = [
  {
    id: 'limit-up',
    title: '一、打板交易细则（核心主战区）',
    subtitle: '排板 / 扫板 / 半路 / 连板分歧水下低吸 / 弱转强',
    accentClass: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
    items: [
      {
        label: '1. 排板与扫板（确定性优先）',
        text: '只做主线前排或板块共振首板/连板；扫板看点火瞬间主买大单连续性与板块跟风反应，排板看封单量占流通盘比例与炸板回封速度，后排杂毛一律不碰。',
      },
      {
        label: '2. 半路与冲板未封应对',
        text: '半路只做分时均线之上、量价齐升的卡位加速点；一旦当天出现“冲板未封”，次日早盘若不能快速弱转强反包，冲高第一时间兑现或止损，绝不幻想。',
      },
      {
        label: '3. 连板分歧水下低吸',
        text: '必须是高辨识度核心标的首度分歧下杀，看水下急跌缩量、分时双底或承接托单确认后再低吸，严禁在板块退潮日硬接放量阴跌。',
      },
      {
        label: '4. 次日卖出铁律',
        text: '竞价明显不及预期（低开幅度超预期且无承接）开盘直接处理；冲高无力跌破分时均线果断落袋，不把肉单拿成面单。',
      },
    ],
  },
  {
    id: 'pullback',
    title: '二、高位回调买入细则（辅助套利区）',
    subtitle: '高位回踩均线 / 分时承接低吸 / 断板次日低吸',
    accentClass: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    items: [
      {
        label: '1. 入场前提（只做强转调整，不做退潮破位）',
        text: '标的必须是本轮题材核心或连板龙头的首度调整，且题材大方向未彻底熄火；连续高位放巨量滞涨、跌破关键支撑的直接放弃。',
      },
      {
        label: '2. 买点确认细节',
        text: '等回调到 5日/10日线或前高平台附近，观察分时是否出现“下杀缩量、拉起放量”，在确认止跌企稳后再出手，不在盘中直线跳水时伸手接刀。',
      },
      {
        label: '3. 仓位与止损边界',
        text: '高位回调单笔仓位不超过打板单的一半；买入后若收盘前或次日直接跌破支撑位，无条件止损，严禁补仓摊薄成本。',
      },
    ],
  },
  {
    id: 'out-of-mode',
    title: '三、模式外交易隔离与风控（防回撤关键）',
    subtitle: '盘中临时追高 / 听消息跟风 / 亏损上头回本单',
    accentClass: 'border-purple-500/35 bg-purple-500/10 text-purple-300',
    items: [
      {
        label: '1. 为什么要诚实记录模式外交易',
        text: '复盘最怕自欺欺人——把冲动追高硬归类成“半路打板”。单独标出“模式外交易”，统计它到底占了多少笔、赢了多少、亏了多少，数据会直接告诉你该不该管住手。',
      },
      {
        label: '2. 高发诱因自查',
        text: '① 踏空主线后焦虑，去买后排补涨异动；② 盘中刷到消息或别人吹票直接市价追入；③ 上一笔亏钱后急于当天扳本，放大仓位乱出手。',
      },
      {
        label: '3. 隔离处置原则',
        text: '凡是盘前计划列表之外、临时起意的单子，一律记入“模式外交易”；次日无论盈亏优先减仓或清仓回归主模式，连续出现 2 笔以上模式外亏损时强制空仓冷静半天。',
      },
    ],
  },
  {
    id: 'review-discipline',
    title: '四、每日复盘自检清单',
    subtitle: '区分“模式亏损”与“情绪亏损”',
    accentClass: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
    items: [
      {
        label: '每晚三问',
        text: '① 今天有几笔是完全符合打板/回调模式的计划内交易？② 模式内交易亏钱是因为大环境退潮还是买点细节没抠好？③ 今天有没有手痒做模式外交易，下一次怎么提前拦住？',
      },
      {
        label: '数据安全习惯',
        text: '存储键名已永久固定，更改任何设置或切换日期都不会删除记录，单条删除也需二次确认；仍建议定期点顶部“备份/导入 → 一键备份”，把 JSON 存到手机备忘录留底。',
      },
    ],
  },
];

const INITIAL_SAMPLE_RECORDS = [
  {
    id: 'sample-1',
    date: '2026-11-19',
    code: '300059',
    name: '东方财富',
    sector: '大金融',
    category: '打板交易',
    mode: '半路（板前卡位博弈）',
    boardHeight: '首板',
    emotionPhase: '分歧博弈',
    discipline: '严守纪律',
    exitResult: '不及预期果断止损',
    nextDayPremium: -2.8,
    sealStatus: 'broken',
    notes: '午后冲板回落炸板，次日早盘冲高无力按纪律止损离场，控制住回撤。',
    screenshot: '',
  },
  {
    id: 'sample-2',
    date: '2026-11-20',
    code: '600118',
    name: '中国卫星',
    sector: '商业航天',
    category: '打板交易',
    mode: '排板（确定性封单）',
    boardHeight: '4板',
    emotionPhase: '主升发酵',
    discipline: '严守纪律',
    exitResult: '次日冲高止盈',
    nextDayPremium: 8.9,
    sealStatus: 'success',
    notes: '板块核心梯队领涨，封单稳固成交，次日连板溢价兑现。',
    screenshot: '',
  },
];

function compressImageFile(file, maxWidth = 800, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizeBoardHeight(height) {
  if (!height) return '首板';
  if (height === '无 / 非连板' || height === '非连板') return '无 / 非连板';
  if (height.includes('5板以上') || height.includes('5板及以上')) {
    return '6进7板+';
  }
  return BOARD_HEIGHT_OPTIONS.includes(height) ? height : '首板';
}

function inferCategoryFromRecord(rec) {
  if (
    rec.category === '打板交易' ||
    rec.category === '高位回调' ||
    rec.category === '模式外交易'
  ) {
    return rec.category;
  }
  if (
    rec.discipline === '冲动追高' ||
    String(rec.mode || '').includes('模式外') ||
    String(rec.mode || '').includes('随手') ||
    String(rec.mode || '').includes('情绪单')
  ) {
    return '模式外交易';
  }
  if (
    String(rec.mode || '').includes('回调') ||
    String(rec.mode || '').includes('回踩') ||
    String(rec.mode || '').includes('断板')
  ) {
    return '高位回调';
  }
  return '打板交易';
}

function loadInitialCapital() {
  try {
    const saved = localStorage.getItem(CAPITAL_STORAGE_KEY);
    if (saved) {
      const parsed = parseFloat(saved);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    for (const key of LEGACY_CAPITAL_KEYS) {
      const oldVal = localStorage.getItem(key);
      if (oldVal) {
        const parsed = parseFloat(oldVal);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    }
    return 100000;
  } catch {
    return 100000;
  }
}

function loadInitialRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((r) => ({
          ...r,
          category: inferCategoryFromRecord(r),
          boardHeight: normalizeBoardHeight(r.boardHeight),
        }));
      }
    }

    for (const key of LEGACY_RECORD_KEYS) {
      const oldRaw = localStorage.getItem(key);
      if (oldRaw) {
        const parsed = JSON.parse(oldRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((r) => ({
            ...r,
            category: inferCategoryFromRecord(r),
            boardHeight: normalizeBoardHeight(r.boardHeight),
          }));
        }
      }
    }

    const initialized = localStorage.getItem(INIT_FLAG_KEY);
    if (!initialized) {
      localStorage.setItem(INIT_FLAG_KEY, 'true');
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(INITIAL_SAMPLE_RECORDS)
      );
      return INITIAL_SAMPLE_RECORDS;
    }

    return [];
  } catch {
    return [];
  }
}

export default function App() {
  const [totalCapital, setTotalCapital] = useState(loadInitialCapital);
  const [capitalInput, setCapitalInput] = useState(() => String(totalCapital));
  const [activeTab, setActiveTab] = useState('stats'); // 'stats' | 'records' | 'playbook'

  // 复盘明细筛选栏支持多选：空数组表示“全部”
  const [selectedFilters, setSelectedFilters] = useState([]);

  // 统计页日期筛选状态：'all' 全部日期 | 'single' 指定某一天 | 'range' 日期区间
  const [statsDateMode, setStatsDateMode] = useState('all');
  const [selectedSingleDate, setSelectedSingleDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [rangeStartDate, setRangeStartDate] = useState('');
  const [rangeEndDate, setRangeEndDate] = useState('');

  // 单条记录二次确认删除状态（仅存放待确认删除的那条记录）
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [records, setRecords] = useState(loadInitialRecords);

  // 备份与导入弹窗状态（默认只合并追加，不覆盖现有记录）
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState('merge');
  const [lastBackupTime, setLastBackupTime] = useState(() => {
    try {
      return localStorage.getItem('boardmaster_last_backup_time') || '';
    } catch {
      return '';
    }
  });

  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(INIT_FLAG_KEY, 'true');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (err) {
      console.error('保存失败:', err);
      alert(
        '本地存储空间已满，新改动暂时未能写入浏览器存储！请先点“一键备份”留存，再清理部分带截图的旧记录。'
      );
    }
  }, [records]);

  useEffect(() => {
    try {
      localStorage.setItem(CAPITAL_STORAGE_KEY, String(totalCapital));
    } catch {
      // 忽略存储异常
    }
  }, [totalCapital]);

  const emptyForm = {
    date: new Date().toISOString().slice(0, 10),
    code: '',
    name: '',
    sector: '',
    category: '打板交易',
    mode: MODES_BY_CATEGORY['打板交易'][0],
    boardHeight: '首板',
    emotionPhase: '启动试盘',
    discipline: '严守纪律',
    exitResult: '次日冲高止盈',
    nextDayPremium: '',
    sealStatus: 'success',
    notes: '',
    screenshot: '',
  };

  const [form, setForm] = useState(emptyForm);

  const handleToggleRecordFilter = (tabName) => {
    if (tabName === '全部') {
      setSelectedFilters([]);
      return;
    }
    setSelectedFilters((prev) =>
      prev.includes(tabName)
        ? prev.filter((item) => item !== tabName)
        : [...prev, tabName]
    );
  };

  const handleCategorySelectInForm = (catValue) => {
    const modeOptions =
      MODES_BY_CATEGORY[catValue] || MODES_BY_CATEGORY['打板交易'];
    setForm((prev) => ({
      ...prev,
      category: catValue,
      mode: modeOptions[0],
      boardHeight: catValue === '打板交易' ? '首板' : '无 / 非连板',
      sealStatus: catValue === '打板交易' ? 'success' : '',
      discipline: catValue === '模式外交易' ? '模式外随手单' : '严守纪律',
    }));
  };

  const buildBackupPayload = () => ({
    app: 'BoardMaster',
    version: 'v2.14',
    exportedAt: new Date().toISOString(),
    totalCapital,
    recordsCount: records.length,
    records,
  });

  const triggerDownloadJson = (payload) => {
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `boardmaster-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return jsonStr;
  };

  const handleOneClickBackup = async () => {
    try {
      const payload = buildBackupPayload();
      const jsonStr = triggerDownloadJson(payload);
      setBackupText(jsonStr);

      const nowStr = new Date().toLocaleString();
      setLastBackupTime(nowStr);
      try {
        localStorage.setItem('boardmaster_last_backup_time', nowStr);
      } catch {
        // 忽略存储异常
      }

      let copied = false;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(jsonStr);
          copied = true;
        } catch {
          copied = false;
        }
      }

      alert(
        `备份完成（共 ${records.length} 条记录）！\n` +
          `• 已下载 .json 备份文件\n` +
          (copied
            ? '• 已复制备份内容到剪贴板，可直接粘贴到「备忘录」保存'
            : '• 如需文本备份，可在“备份 / 导入”窗口中手动复制')
      );
    } catch (err) {
      alert(`备份失败：${err.message}`);
    }
  };

  const openBackupModal = () => {
    const payload = buildBackupPayload();
    setBackupText(JSON.stringify(payload, null, 2));
    setIsBackupModalOpen(true);
  };

  const handleExportFileOnly = () => {
    try {
      const payload = buildBackupPayload();
      const jsonStr = triggerDownloadJson(payload);
      setBackupText(jsonStr);
      const nowStr = new Date().toLocaleString();
      setLastBackupTime(nowStr);
      localStorage.setItem('boardmaster_last_backup_time', nowStr);
      alert(`已导出 ${records.length} 条记录的 JSON 文件`);
    } catch (err) {
      alert(`导出失败：${err.message}`);
    }
  };

  const handleCopyBackupText = async () => {
    try {
      const textToCopy =
        backupText || JSON.stringify(buildBackupPayload(), null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        alert('已复制备份 JSON 到剪贴板，可粘贴到手机备忘录保存');
      } else {
        alert('当前浏览器不支持自动复制，请长按文本框内容手动全选复制');
      }
    } catch {
      alert('复制失败，请长按文本框手动全选复制');
    }
  };

  const applyImportedData = (rawString) => {
    const trimmed = (rawString || '').trim();
    if (!trimmed) {
      alert('请先选择备份文件或粘贴备份 JSON
