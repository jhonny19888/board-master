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
        text
