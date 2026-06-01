import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Plus, Trash2, Copy, Square, Circle as CircleIcon, Type, Pen, MousePointer2, X, Undo2, Users, Download, Upload, LayoutGrid, ClipboardList, BarChart3, UserPlus, Edit3, Heart, Activity, Search, Library, Save, FolderOpen, MoveRight, GitBranch } from 'lucide-react';

// ---------- 앱 버전 ----------
const APP_VERSION = 'v207';
// 변경 이력:
// v207: Animation 섹션 재생조건 문구 번역 (Need 2+ cuts to play)
// v206: 전광판 브랜드 텍스트 TACTIX PRO→WEPRO
// v205: accordion divider 강화 (1px 0.06→2px 0.10)
// v204: accordion chevron 14px 확대, Annotation & Edit 제목 수정
// v203: 좌측 사이드바 아코디언 (SidebarAccordion, 6섹션 접기/펼치기, 단축키 제거)
// v202: 좌측 사이드바 섹션 divider 6곳 추가 (rgba(255,255,255,0.06), marginTop:14)
// v201: Save Lib 모달 19개 문자열 번역 (제목/타입/이름/카테고리/저장내용/버튼)
// v200: toolIndicator badge 번역 (t.toolRect/Ellipse/Pen/Text/Arrow/LinkArea/LinkLine)
// v199: Annotation Tool 설명 영역 번역 (링크선/투명도/연결됨/주석유지)
// v198: FormationModal Preview 중앙정렬+잘림수정, Type1~4 단순화, sub텍스트 제거
// v197: canvasHeader 영어 wording 개선 (Present→Present Mode, Save→Save Lib)
// v196: canvasHeader 버튼 축소 (패딩/폰트 축약), footer 팁+카운트 제거
// v195: FormationModal 번역+버튼 복구 (body flex:1 scroll, footer 항상 표시, 15개 문자열 영어화)
// v194: Annotation Tools 버튼 label 하드코딩→t.toolXxx 교체 (실제 번역 연결)
// v193: Tactics 좌측 메뉴 추가 번역 (장비힌트/배경버튼/단축키)
// v192: FormationModal language prop 추가 (runtime 오류 수정)
// v191: Tactics 좌측 메뉴 번역 (되돌리기/컷힌트/속도/포메이션desc)
// v190: Tactics 상단 컨트롤 번역 (컷/발표모드/가로/세로/라이브러리에저장)
// v189: 상단 저장/불러오기 버튼 t.save/t.load 적용, 기본 시즌값 영어화
// v188: 언어 드롭다운 ja/es 옵션 제거 (데이터는 보존)
// v187: Squad 메모 textarea 높이 수정 (rows 2→5, minHeight 100, lineHeight 1.6, overflowY auto)
// v186: Squad 선수 상세 모달 스크롤 수정 (modal maxHeight 90vh + flex column, body flex:1 + overflowY auto)
// v185: 발표 모드 레이아웃 수정 (canvasWrap fullscreen, canvasHeader 숨김, SVG viewport fit)
// v184: BoardSVGContent 공통 렌더 컴포넌트 분리 (발표/편집 동일 렌더링)
// v183: 발표 모드 (isPresentationMode, 보드 오버레이, floating controls, 편집 비활성화 guard)
// v182: 탭 전환 dirty guard 수정 (window.confirm→pendingTab ConfirmModal, sandbox 호환)
// v181: Physical 상세 화면 이탈 경고 (isDirty guard, ConfirmModal, 탭 전환 guard)
// v180: Physical 탭 기록 버튼 텍스트 변경 (저장→기록 저장, 삭제→기록 삭제)
// v179: localStorage 자동저장 + 마운트 복원 (buildStatePayload helper, debounce 2s, isRestoringRef guard)
// v178: save/load 범위 확장 (physicalTests/Records/BoardData, libraryDrills 실데이터, markerStyle 등 8개 state 추가)
// v177: 불러오기 전 경고 문구 개선 (window.confirm→커스텀 모달, iframe sandbox 호환)
// v176: stale movementPath 잔류로 인한 애니메이션 회귀 버그 수정 (removeCut + getPlayerDisplay guard)
// v175: linkLine/linkArea 생성 버그 수정 (addAnnotationFromCurrent 함수 누락 복구)
// v174: Physical 탭 전체 리디자인(PhysicalTestDetail/Diagram/testContent/infoToggle),
//       6종 테스트 SVG 다이어그램, Standing Broad Jump 추가, 30-15 IFT A-B-C 구조,
//       analysis 탭 제거, 언어 드롭다운 복구, 전술탭 i18n 부분 복구(58개 키)

// ---------- 상수 ----------
const FIELD_W = 560;
const FIELD_H = 420;
const FIELD_W_V = 420;  // v44: 세로 보드
const FIELD_H_V = 560;
const MAX_CUTS = 20;
const JERSEY_SCALE = 0.91;
const DISC_SCALE_BOOST = 1.4; // 바둑돌 기본 크기 보정 (유니폼 대비 시각적 존재감 맞춤)
const HISTORY_LIMIT = 10;

// v34: 최상위 스코프로 이동 (PhysicalTestDetail에서도 사용)
const createEmptyCut = () => ({ players: {}, balls: {}, cones: {}, hurdles: {}, goals: {}, annotations: {}, ladders: {}, poles: {}, movementPaths: { players: {} } });

// cubic Bezier 위치 계산 (t: 0~1, p0=from, p1=cp1, p2=cp2, p3=to)
const getCubicBezierPoint = (t, p0, p1, p2, p3) => {
  const u = 1 - t;
  return {
    x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
    y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y,
  };
};

// =============================================================
// v57 STEP 1: 2.5D 좌표 변환 함수 (화면에 아직 적용하지 않음)
// 세로(portrait) 기준. 입력 x,y는 0~1 normalized 필드 좌표.
// =============================================================
const pitchScreen = {
  topLeft:     { x: 0.11, y: 0.16 },
  topRight:    { x: 0.89, y: 0.16 },
  bottomRight: { x: 0.96, y: 0.94 },
  bottomLeft:  { x: 0.04, y: 0.94 },
};

function projectPoint(x, y) {
  const depthY = Math.pow(y, 1.12);
  const leftX =
    pitchScreen.topLeft.x +
    (pitchScreen.bottomLeft.x - pitchScreen.topLeft.x) * depthY;
  const rightX =
    pitchScreen.topRight.x +
    (pitchScreen.bottomRight.x - pitchScreen.topRight.x) * depthY;
  return {
    x: leftX + (rightX - leftX) * x,
    y: pitchScreen.topLeft.y +
       (pitchScreen.bottomLeft.y - pitchScreen.topLeft.y) * depthY,
  };
}

function inverseProjectPoint(sx, sy) {
  const topY    = pitchScreen.topLeft.y;
  const bottomY = pitchScreen.bottomLeft.y;
  const depthY  = (sy - topY) / (bottomY - topY);
  const fieldY  = depthY <= 0 ? 0 : Math.pow(Math.max(0, depthY), 1 / 1.12);
  const leftX =
    pitchScreen.topLeft.x +
    (pitchScreen.bottomLeft.x - pitchScreen.topLeft.x) * depthY;
  const rightX =
    pitchScreen.topRight.x +
    (pitchScreen.bottomRight.x - pitchScreen.topRight.x) * depthY;
  const fieldX = rightX > leftX ? (sx - leftX) / (rightX - leftX) : 0.5;
  return {
    x: Math.max(0, Math.min(1, fieldX)),
    y: Math.max(0, Math.min(1, fieldY)),
  };
}

// STEP 1 검증 로그 (개발 중에만 사용)
if (typeof console !== 'undefined') {
  console.log('[2.5D STEP1] projectPoint 테스트:');
  console.log('  좌상(0,0)   →', projectPoint(0, 0));
  console.log('  우상(1,0)   →', projectPoint(1, 0));
  console.log('  좌하(0,1)   →', projectPoint(0, 1));
  console.log('  우하(1,1)   →', projectPoint(1, 1));
  console.log('  중앙(0.5,0.5)→', projectPoint(0.5, 0.5));
  console.log('[2.5D STEP1] inverseProjectPoint 역변환 검증:');
  const orig = { x: 0.5, y: 0.5 };
  const proj = projectPoint(orig.x, orig.y);
  const back = inverseProjectPoint(proj.x, proj.y);
  console.log('  원본:', orig, '→ 투영:', proj, '→ 역변환:', back);
}
// =============================================================
const MIN_SHAPE_SIZE = 10;
// v10: 저장 파일 포맷 버전
const FILE_FORMAT_VERSION = 5; // v15: 훈련 데이터 슬롯 추가

// v14: 라이브러리 카테고리 (전술용)
const TACTIC_CATEGORIES = [
  { key: 'match',     label: '경기 계획', color: '#22c55e', emoji: '🏆' },
  { key: 'attack',    label: '공격',     color: '#ef4444', emoji: '⚔️' },
  { key: 'defense',   label: '수비',     color: '#3b82f6', emoji: '🛡️' },
  { key: 'setpiece',  label: '세트피스', color: '#a855f7', emoji: '🎯' },
  { key: 'transition', label: '전환',    color: '#eab308', emoji: '⚡' },
  { key: 'other',     label: '기타',     color: '#64748b', emoji: '📌' },
];

// v15: 훈련 드릴 카테고리
const DRILL_CATEGORIES = [
  { key: 'technical',  label: '기술',     color: '#3b82f6', emoji: '⚽' },
  { key: 'tactical',   label: '전술',     color: '#22c55e', emoji: '📋' },
  { key: 'physical',   label: '피지컬',   color: '#ef4444', emoji: '💪' },
  { key: 'setpiece',   label: '세트피스', color: '#a855f7', emoji: '🎯' },
  { key: 'warmup',     label: '웜업',     color: '#eab308', emoji: '🔥' },
  { key: 'recovery',   label: '회복',     color: '#06b6d4', emoji: '🧊' },
  { key: 'other',      label: '기타',     color: '#64748b', emoji: '📌' },
];

const DRILL_INTENSITIES = [
  { key: 'low',    label: '저강도', color: '#22c55e', emoji: '🟢' },
  { key: 'medium', label: '중강도', color: '#eab308', emoji: '🟡' },
  { key: 'high',   label: '고강도', color: '#ef4444', emoji: '🔴' },
];

// v33: 피지컬 테스트 기본 항목
const DEFAULT_PHYSICAL_TESTS = [
  {
    id: 'test_sprint_30',
    name: '30m Sprint',
    icon: '💨',
    category: 'speed',
    desc: '10m 및 30m 스프린트 시간 측정. 낮을수록 우수.',
    unit: '초',
    lowerIsBetter: true,
    applyFieldKey: '30m',
    applyAttributeKey: 'sprint',
    fields: [
      { key: '30m', label: '30m (sec)', type: 'number', placeholder: '예: 4.15' },
      { key: 'note', label: 'Note', type: 'text', placeholder: '특이사항' },
    ],
    color: '#eab308',
  },
  {
    id: 'test_acceleration_10m',
    name: '10m Sprint (Acceleration)',
    icon: '🚀',
    category: 'speed',
    desc: '10m 스프린트 기록을 통해 초반 가속 능력을 평가한다. 낮을수록 우수하다.',
    unit: 'sec',
    lowerIsBetter: true,
    applyFieldKey: '10m',
    applyAttributeKey: 'acceleration',
    fields: [
      { key: '10m',  label: '10m (sec)', type: 'number', placeholder: '예: 1.85' },
      { key: 'note', label: 'Note',      type: 'text',   placeholder: '특이사항' },
    ],
    color: '#38bdf8',
  },
  {
    id: 'test_505_cod',
    name: '505 COD Test',
    icon: '⚡',
    category: 'agility',
    desc: '좌우 방향전환 능력을 평가하는 테스트. 평균 기록을 통해 COD 능력을 평가하고, 비대칭은 별도로 확인한다.',
    unit: 'sec',
    lowerIsBetter: true,
    applyFieldKey: 'average',
    applyAttributeKey: 'cod',
    fields: [
      { key: 'left',      label: 'Left (sec)',     type: 'number', placeholder: '예: 2.35' },
      { key: 'right',     label: 'Right (sec)',    type: 'number', placeholder: '예: 2.41' },
      { key: 'average',   label: 'Average (sec)',  type: 'number', placeholder: '자동 계산' },
      { key: 'asymmetry', label: 'Asymmetry (%)',  type: 'number', placeholder: '자동 계산' },
      { key: 'note',      label: 'Note',           type: 'text',   placeholder: '특이사항' },
    ],
    color: '#f97316',
  },
  {
    id: 'test_rsa_6x30',
    name: 'RSA Test (6 x 30m)',
    icon: '🔁',
    category: 'speed',
    desc: '30m 스프린트를 6회 반복하여 반복질주 유지 능력(RSA)을 평가한다.',
    unit: 'sec / %',
    lowerIsBetter: true,
    applyFieldKey: 'decrement',
    applyAttributeKey: 'rsa',
    fields: [
      { key: 's1',        label: '1',              type: 'number', placeholder: '예: 4.10' },
      { key: 's2',        label: '2',              type: 'number', placeholder: '예: 4.15' },
      { key: 's3',        label: '3',              type: 'number', placeholder: '예: 4.18' },
      { key: 's4',        label: '4',              type: 'number', placeholder: '예: 4.22' },
      { key: 's5',        label: '5',              type: 'number', placeholder: '예: 4.25' },
      { key: 's6',        label: '6',              type: 'number', placeholder: '예: 4.28' },
      { key: 'best',      label: 'Best',           type: 'number', placeholder: '자동 계산' },
      { key: 'decrement', label: 'Decrement (%)',  type: 'number', placeholder: '자동 계산' },
      { key: 'note',      label: 'Note',           type: 'text',   placeholder: '특이사항' },
    ],
    color: '#3b82f6',
  },
  {
    id: 'test_30_15_ift',
    name: '30-15 Intermittent Fitness Test',
    icon: '🔄',
    category: 'endurance',
    desc: '30초 달리기와 15초 휴식을 반복하며 점진적으로 증가하는 속도에서 인터벌 수행 능력을 평가한다. 최종 도달 속도(VIFT)를 통해 경기 체력을 측정한다.',
    unit: 'km/h',
    lowerIsBetter: false,
    applyFieldKey: 'vift',
    applyAttributeKey: 'intermittentEndurance',
    fields: [
      { key: 'startSpeed', label: 'Start Speed',  type: 'number', placeholder: '예: 8' },
      { key: 'stage',      label: 'Final Stage',  type: 'number', placeholder: '예: 20' },
      { key: 'vift',       label: 'VIFT (km/h)',  type: 'number', placeholder: '자동 계산' },
      { key: 'note',       label: 'Note',         type: 'text',   placeholder: '특이사항' },
    ],
    color: '#06b6d4',
  },
  {
    id: 'test_broad_jump',
    name: 'Standing Broad Jump',
    icon: '🦘',
    category: 'power',
    desc: '제자리에서 최대한 멀리 점프하여 하체 파워를 평가한다. 거리가 멀수록 우수하다.',
    unit: 'm',
    lowerIsBetter: false,
    applyFieldKey: 'distance',
    applyAttributeKey: 'power',
    fields: [
      { key: 'distance', label: 'Distance (m)', type: 'number', placeholder: '예: 2.35' },
      { key: 'note',     label: 'Note',         type: 'text',   placeholder: '특이사항' },
    ],
    color: '#a78bfa',
  },
];

const PHYSICAL_CATEGORIES = [
  { key: 'all',       label: '전체',    emoji: '📊', color: '#94a3b8' },
  { key: 'speed',     label: '스피드',  emoji: '💨', color: '#eab308' },
  { key: 'agility',   label: '민첩성',  emoji: '⚡', color: '#f97316' },
  { key: 'endurance', label: '지구력',  emoji: '🔄', color: '#3b82f6' },
  { key: 'power',     label: '파워',    emoji: '🦘', color: '#22c55e' },
  { key: 'custom',    label: '커스텀',  emoji: '⚙️', color: '#8b5cf6' },
];
const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
const POSITION_GROUPS = {
  GK: { label: '골키퍼', color: '#fbbf24' },
  DF: { label: '수비수', color: '#3b82f6', positions: ['CB', 'LB', 'RB', 'LWB', 'RWB'] },
  MF: { label: '미드필더', color: '#22c55e', positions: ['CDM', 'CM', 'CAM', 'LM', 'RM'] },
  FW: { label: '공격수', color: '#ef4444', positions: ['LW', 'RW', 'ST', 'CF'] },
};

// v12: 능력치 기본 템플릿 (코치가 편집 가능)
// unit: 측정 단위 / min20: 20점 기준값 / min1: 1점 기준값 / lowerIsBetter: 낮을수록 좋음
const DEFAULT_ATTRIBUTES = [
  { key: 'sprint',                label: 'Sprint',                unit: 'sec (30m)',   min1: 4.60, min20: 4.00, lowerIsBetter: true  },
  { key: 'acceleration',          label: 'Acceleration',          unit: 'sec (10m)',   min1: 2.10, min20: 1.65, lowerIsBetter: true  },
  { key: 'cod',                   label: 'COD',                   unit: 'sec (505)',   min1: 2.65, min20: 2.20, lowerIsBetter: true  },
  { key: 'rsa',                   label: 'RSA',                   unit: '%',           min1: 13,   min20: 5,    lowerIsBetter: true  },
  { key: 'intermittentEndurance', label: 'Intermittent Endurance', unit: 'km/h (VIFT)', min1: 14,  min20: 21,   lowerIsBetter: false },
  { key: 'power',                 label: 'Power',                 unit: 'm',           min1: 1.80, min20: 2.80, lowerIsBetter: false },
];

// 이모지 피커용 기본 세트
// v41: 이모지 제거됨 — ATTR_ICONS 불필요

const CONDITION_OPTIONS = [
  { value: 'good',    label: '좋음', color: '#22c55e', emoji: '🟢' },
  { value: 'normal',  label: '보통', color: '#eab308', emoji: '🟡' },
  { value: 'poor',    label: '나쁨', color: '#f97316', emoji: '🟠' },
  { value: 'injured', label: '부상', color: '#ef4444', emoji: '🔴' },
];

// 포지션을 그룹으로 매핑
const getPositionGroup = (pos) => {
  if (pos === 'GK') return 'GK';
  if (POSITION_GROUPS.DF.positions.includes(pos)) return 'DF';
  if (POSITION_GROUPS.MF.positions.includes(pos)) return 'MF';
  if (POSITION_GROUPS.FW.positions.includes(pos)) return 'FW';
  return 'MF';
};

const DEFAULT_TEAMS = {
  A: { stripe1: '#e11d48', stripe2: '#ffffff', text: '#111827', gkStripe1: '#f97316', gkStripe2: '#fed7aa', gkText: '#111827' },
  B: { stripe1: '#1d4ed8', stripe2: '#93c5fd', text: '#ffffff',  gkStripe1: '#eab308', gkStripe2: '#fef08a', gkText: '#111827' },
};

const TEAM_KEYS = ['A', 'B'];

// v7 개선 1: 팀별 경로 색상
const TEAM_PATH_COLORS = {
  A: '#ffffff', // 흰색
  B: '#0f172a', // 검정
};

// v29: 포메이션 배치 방향에 따라 좌/우 역할명을 뒤집는 헬퍼
// left 배치(오른쪽 공격) 시 FORMATIONS 데이터의 L/R이 뒤바뀌므로 flip 필요
const ROLE_FLIP_MAP = {
  LB: 'RB', RB: 'LB',
  LWB: 'RWB', RWB: 'LWB',
  LM: 'RM', RM: 'LM',
  LW: 'RW', RW: 'LW',
  LAM: 'RAM', RAM: 'LAM',
  LCB: 'RCB', RCB: 'LCB',
};
const flipRole = (role) => ROLE_FLIP_MAP[role] || role;

// v47: 세로 포메이션 배치 시 상/하 역할 flip
// top 배치(아래→위 공격): 가로의 left와 동일하게 flip 적용
const PORTRAIT_ROLE_FLIP_MAP = {
  LB: 'RB', RB: 'LB', LWB: 'RWB', RWB: 'LWB',
  LM: 'RM', RM: 'LM', LW: 'RW', RW: 'LW',
  LAM: 'RAM', RAM: 'LAM', LCB: 'RCB', RCB: 'LCB',
};
const flipRolePortrait = (role) => PORTRAIT_ROLE_FLIP_MAP[role] || role;

// ---------- 포메이션 프리셋 ----------
// 각 프리셋은 11명의 상대 좌표 (0~1 범위, 필드의 왼쪽 절반 기준)
// x: 0=자기 골대, 1=하프라인 / y: 0=위쪽 사이드라인, 1=아래쪽 사이드라인
// 배치 시 좌우 반전이 필요하면 적용 시 처리
const FORMATIONS = {
  '4-3-3': {
    label: '4-3-3',
    desc: '공격적 3톱',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.25, y: 0.18, role: 'RB' },
      { x: 0.28, y: 0.38, role: 'RCB' },
      { x: 0.28, y: 0.62, role: 'LCB' },
      { x: 0.25, y: 0.82, role: 'LB' },
      { x: 0.50, y: 0.30, role: 'RCM' },
      { x: 0.48, y: 0.50, role: 'CM' },
      { x: 0.50, y: 0.70, role: 'LCM' },
      { x: 0.78, y: 0.20, role: 'RW' },
      { x: 0.82, y: 0.50, role: 'ST' },
      { x: 0.78, y: 0.80, role: 'LW' },
    ],
  },
  '4-4-2': {
    label: '4-4-2',
    desc: '클래식 밸런스',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.25, y: 0.18, role: 'RB' },
      { x: 0.28, y: 0.38, role: 'RCB' },
      { x: 0.28, y: 0.62, role: 'LCB' },
      { x: 0.25, y: 0.82, role: 'LB' },
      { x: 0.52, y: 0.18, role: 'RM' },
      { x: 0.50, y: 0.40, role: 'RCM' },
      { x: 0.50, y: 0.60, role: 'LCM' },
      { x: 0.52, y: 0.82, role: 'LM' },
      { x: 0.78, y: 0.38, role: 'RST' },
      { x: 0.78, y: 0.62, role: 'LST' },
    ],
  },
  '4-2-3-1': {
    label: '4-2-3-1',
    desc: '모던 점유',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.25, y: 0.18, role: 'RB' },
      { x: 0.28, y: 0.38, role: 'RCB' },
      { x: 0.28, y: 0.62, role: 'LCB' },
      { x: 0.25, y: 0.82, role: 'LB' },
      { x: 0.46, y: 0.38, role: 'RDM' },
      { x: 0.46, y: 0.62, role: 'LDM' },
      { x: 0.68, y: 0.22, role: 'RAM' },
      { x: 0.66, y: 0.50, role: 'CAM' },
      { x: 0.68, y: 0.78, role: 'LAM' },
      { x: 0.84, y: 0.50, role: 'ST' },
    ],
  },
  '3-4-3': {
    label: '3-4-3',
    desc: '공격적 변형',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.25, y: 0.30, role: 'RCB' },
      { x: 0.23, y: 0.50, role: 'CB' },
      { x: 0.25, y: 0.70, role: 'LCB' },
      { x: 0.48, y: 0.15, role: 'RWB' },
      { x: 0.48, y: 0.40, role: 'RCM' },
      { x: 0.48, y: 0.60, role: 'LCM' },
      { x: 0.48, y: 0.85, role: 'LWB' },
      { x: 0.78, y: 0.22, role: 'RW' },
      { x: 0.82, y: 0.50, role: 'ST' },
      { x: 0.78, y: 0.78, role: 'LW' },
    ],
  },
  '3-2-3-2': {
    label: '3-2-3-2',
    desc: '라인 빌드업',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.25, y: 0.28, role: 'RCB' },
      { x: 0.23, y: 0.50, role: 'CB' },
      { x: 0.25, y: 0.72, role: 'LCB' },
      { x: 0.44, y: 0.38, role: 'RDM' },
      { x: 0.44, y: 0.62, role: 'LDM' },
      { x: 0.65, y: 0.22, role: 'RAM' },
      { x: 0.63, y: 0.50, role: 'CAM' },
      { x: 0.65, y: 0.78, role: 'LAM' },
      { x: 0.84, y: 0.40, role: 'RST' },
      { x: 0.84, y: 0.60, role: 'LST' },
    ],
  },
  '2-3-2-3': {
    label: '2-3-2-3',
    desc: '극단적 공격',
    positions: [
      { x: 0.07, y: 0.50, role: 'GK' },
      { x: 0.24, y: 0.38, role: 'RCB' },
      { x: 0.24, y: 0.62, role: 'LCB' },
      { x: 0.42, y: 0.22, role: 'RWB' },
      { x: 0.42, y: 0.50, role: 'DM' },
      { x: 0.42, y: 0.78, role: 'LWB' },
      { x: 0.60, y: 0.38, role: 'RCM' },
      { x: 0.60, y: 0.62, role: 'LCM' },
      { x: 0.82, y: 0.22, role: 'RW' },
      { x: 0.84, y: 0.50, role: 'ST' },
      { x: 0.82, y: 0.78, role: 'LW' },
    ],
  },
};

// ---------- 유틸 ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// ---------- 필드 ----------
// v7 개선 2: mode = 'default' | 'tactical'
// 'tactical': 하프라인 기준 좌/우 각각 가로 4 x 세로 4 = 16구획, 전체 32구획
// =============================================================
// v59 STEP 2 수정: FieldBackground25D
// 모든 라인을 field normalized coordinate(0~1)로 정의 후 projectPoint 적용
// =============================================================

// =============================================================
// 가로 보드 2.5D projection (세로 버전과 완전히 분리)
// 깊이 방향: y축 (위=멀, 아래=가까) — 세로와 동일한 시점
// 좌우 폭만 가로 보드에 맞게 넓게
// =============================================================
const pitchScreenLandscape = {
  topLeft:     { x: 0.04, y: 0.16 },
  topRight:    { x: 0.96, y: 0.16 },
  bottomRight: { x: 0.99, y: 0.94 },
  bottomLeft:  { x: 0.01, y: 0.94 },
};

function projectPointLandscape(x, y) {
  // 세로 projectPoint와 동일한 y축 depth 방식
  const depthY = Math.pow(y, 1.12);
  const leftX  = pitchScreenLandscape.topLeft.x  + (pitchScreenLandscape.bottomLeft.x  - pitchScreenLandscape.topLeft.x)  * depthY;
  const rightX = pitchScreenLandscape.topRight.x + (pitchScreenLandscape.bottomRight.x - pitchScreenLandscape.topRight.x) * depthY;
  return {
    x: leftX + (rightX - leftX) * x,
    y: pitchScreenLandscape.topLeft.y + (pitchScreenLandscape.bottomLeft.y - pitchScreenLandscape.topLeft.y) * depthY,
  };
}

function inverseProjectPointLandscape(sx, sy) {
  const topY    = pitchScreenLandscape.topLeft.y;
  const bottomY = pitchScreenLandscape.bottomLeft.y;
  const depthY  = (sy - topY) / (bottomY - topY);
  const fieldY  = depthY <= 0 ? 0 : Math.pow(Math.max(0, depthY), 1 / 1.12);
  const leftX  = pitchScreenLandscape.topLeft.x  + (pitchScreenLandscape.bottomLeft.x  - pitchScreenLandscape.topLeft.x)  * depthY;
  const rightX = pitchScreenLandscape.topRight.x + (pitchScreenLandscape.bottomRight.x - pitchScreenLandscape.topRight.x) * depthY;
  const fieldX = rightX > leftX ? (sx - leftX) / (rightX - leftX) : 0.5;
  return {
    x: Math.max(0, Math.min(1, fieldX)),
    y: Math.max(0, Math.min(1, fieldY)),
  };
}

// 가로 2.5D용 샘플링 헬퍼
function sampleLineL(x1, y1, x2, y2, fw, fh, steps = 12) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = projectPointLandscape(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
    pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x * fw).toFixed(2)} ${(p.y * fh).toFixed(2)}`);
  }
  return pts.join(' ');
}
function sampleRectL(x, y, w, h, fw, fh, steps = 12) {
  const top    = sampleLineL(x,   y,   x+w, y,   fw, fh, steps);
  const right  = sampleLineL(x+w, y,   x+w, y+h, fw, fh, steps);
  const bottom = sampleLineL(x+w, y+h, x,   y+h, fw, fh, steps);
  const left   = sampleLineL(x,   y+h, x,   y,   fw, fh, steps);
  return `${top} ${right.replace(/^M/,'L')} ${bottom.replace(/^M/,'L')} ${left.replace(/^M/,'L')} Z`;
}
function sampleCircleL(cx, cy, rx, ry, fw, fh, steps = 120) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const p = projectPointLandscape(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x * fw).toFixed(2)} ${(p.y * fh).toFixed(2)}`);
  }
  return pts.join(' ') + ' Z';
}

// 가로 2.5D 필드 배경 (세로 FieldBackground25D와 완전히 분리)
const FieldBackground25DLandscape = ({ bgColor, fw, fh, mode = 'default' }) => {
  // 가로 보드 정규화 좌표 (가로 2D FieldBackground 기준)
  // x: 좌(0) → 우(1), y: 위(0,멀) → 아래(1,가까)
  // 잔디 스트라이프: x 방향 14줄 (가로 2D와 동일)
  const F = { x: 6/560, y: 6/420, w: 548/560, h: 408/420 };

  // 페널티박스: 왼쪽/오른쪽 — 세로 2.5D MARKINGS 기준
  const pbW  = 0.17;   // 깊이(x방향) = penaltyBoxDepth
  const pbY  = 0.5 - 0.50/2;  // y 시작 = 0.5 - penaltyBoxWidth/2
  const pbH  = 0.50;   // 높이(y방향) = penaltyBoxWidth
  // 골에어리어
  const gaW  = 0.06;
  const gaY  = 0.5 - 0.24/2;
  const gaH  = 0.24;
  // 골대
  const goalY = 0.5 - 0.14/2;
  const goalH = 0.14;
  // 센터서클
  const circRx = 0.098;
  const circRy = 0.131;
  // 페널티 스팟 — penaltyBoxDepth=0.17 기준
  const spotLx = 0.11, spotRx = 0.89;

  const fieldPath = sampleRectL(0, 0, 1, 1, fw, fh, 2);

  // 잔디 스트라이프: x 방향 14줄 (가로 보드 방향)
  const stripes = Array.from({ length: 14 }, (_, i) => {
    const x1 = i / 14, x2 = (i + 1) / 14;
    const tl = projectPointLandscape(x1, 0), tr = projectPointLandscape(x2, 0);
    const br = projectPointLandscape(x2, 1), bl = projectPointLandscape(x1, 1);
    return {
      d: `M ${(tl.x*fw).toFixed(2)} ${(tl.y*fh).toFixed(2)} L ${(tr.x*fw).toFixed(2)} ${(tr.y*fh).toFixed(2)} L ${(br.x*fw).toFixed(2)} ${(br.y*fh).toFixed(2)} L ${(bl.x*fw).toFixed(2)} ${(bl.y*fh).toFixed(2)} Z`,
      even: i % 2 === 0,
    };
  });

  // 골대 2.5D: x 방향으로 depth (골대는 좌우에 위치)
  const mkGoalL = (isLeft) => {
    const gx   = isLeft ? 0 : 1;
    const gd   = isLeft ? 6/560 : -6/560;
    const frontBar = sampleLineL(gx, goalY, gx, goalY + goalH, fw, fh, 8);
    const backBar  = sampleLineL(gx+gd, goalY, gx+gd, goalY+goalH, fw, fh, 8);
    const topPost  = sampleLineL(gx, goalY, gx+gd, goalY, fw, fh, 4);
    const botPost  = sampleLineL(gx, goalY+goalH, gx+gd, goalY+goalH, fw, fh, 4);
    const p1 = projectPointLandscape(gx, goalY), p2 = projectPointLandscape(gx, goalY+goalH);
    const p3 = projectPointLandscape(gx+gd, goalY+goalH), p4 = projectPointLandscape(gx+gd, goalY);
    const floor = `M ${(p1.x*fw).toFixed(2)} ${(p1.y*fh).toFixed(2)} L ${(p2.x*fw).toFixed(2)} ${(p2.y*fh).toFixed(2)} L ${(p3.x*fw).toFixed(2)} ${(p3.y*fh).toFixed(2)} L ${(p4.x*fw).toFixed(2)} ${(p4.y*fh).toFixed(2)} Z`;
    return { frontBar, backBar, topPost, botPost, floor };
  };
  const leftGoal  = mkGoalL(true);
  const rightGoal = mkGoalL(false);

  return (
    <g>
      <rect x={0} y={0} width={fw} height={fh} fill="#080810" />
      <defs>
        <clipPath id="fcL"><path d={fieldPath} /></clipPath>
        <radialGradient id="slL" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.05"/>
          <stop offset="100%" stopColor="#fff" stopOpacity="0"/>
        </radialGradient>
        {/* 관중석 좌석 패턴 — 세로 2.5D seatPat과 동일 구조, id만 별도 */}
        <pattern id="seatPatL" x="0" y="0" width="18" height="14" patternUnits="userSpaceOnUse">
          <rect width="18" height="14" fill="#090916"/>
          <rect x="1"  y="1" width="7" height="11" rx="1.5" fill="#0e0e24" stroke="#141430" strokeWidth="0.6"/>
          <rect x="10" y="1" width="7" height="11" rx="1.5" fill="#0c0c20" stroke="#12122c" strokeWidth="0.6"/>
          <rect x="1"  y="2.5" width="7" height="4" rx="1" fill="#13133a" opacity="0.7"/>
          <rect x="10" y="2.5" width="7" height="4" rx="1" fill="#111132" opacity="0.7"/>
        </pattern>
      </defs>

      {/* 피치 외부 단색 배경 */}
      <path d={fieldPath} fill="#152015" />

      {/* 관중석 4구획 — 세로 2.5D seatPat과 동일 비율/구조, 가로 2.5D용 4구획 확장 */}
      {/* 전광판(y=34) 위 → y=-8 시작(height=42), 상단 잘림 허용 */}
      {/* 총 너비 fw=560 초과 허용, 좌우 끝 구획 잘림 자연스럽게 허용 */}
      {[0, 1, 2, 3].map(i => {
        const blockW = 140;
        const gap    = 24;
        const startX = -42 + i * (blockW + gap);
        return (
          <g key={i}>
            <rect x={startX} y={-8} width={blockW} height={42}
              rx="2" fill="url(#seatPatL)" opacity="0.9"/>
            <rect x={startX} y={-8} width={blockW} height={42}
              rx="2" fill="none" stroke="#111128" strokeWidth="0.6"/>
          </g>
        );
      })}

      {/* 전광판: 피치 상단(y≈67px) 위 — y=34~60, 피치와 약 7px 간격 */}
      <rect x={1} y={34} width={fw - 2} height={24} rx="2"
        fill="#0a0a18" stroke="#16163a" strokeWidth="0.8"/>
      {/* 4분할 스크린 — 동일 너비 */}
      {[0,1,2,3].map(i => (
        <rect key={i}
          x={3 + i * ((fw-8)/4 + 1)}
          y={36}
          width={(fw-8)/4 - 1}
          height={20}
          rx="1.5" fill="#06060e"/>
      ))}
      {/* 텍스트 4개 */}
      {[
        { x: fw*0.125, t: 'WEPRO' },
        { x: fw*0.375, t: 'ALWAYS' },
        { x: fw*0.625, t: 'SUPPORT' },
        { x: fw*0.875, t: 'YOUR DREAM' },
      ].map(({ x, t }) => (
        <text key={t} x={x} y={50} textAnchor="middle" fontSize="11"
          fill="rgba(160,160,210,0.65)" fontFamily="monospace" fontWeight="600" letterSpacing="0.4">{t}</text>
      ))}
      {/* 구분선 3개 */}
      {[0.25, 0.50, 0.75].map(r => (
        <line key={r} x1={fw*r} y1={36} x2={fw*r} y2={58} stroke="#0e0e28" strokeWidth="1.2"/>
      ))}
      {/* 상단 하이라이트 */}
      <rect x={1} y={34} width={fw - 2} height={1.2} rx="1" fill="rgba(255,255,255,0.06)"/>

      {/* 잔디 스트라이프 */}
      <g clipPath="url(#fcL)">
        {stripes.map((s, i) => (
          <path key={i} d={s.d} fill={s.even ? bgColor : `color-mix(in srgb, ${bgColor} 83%, #000)`} />
        ))}
        <path d={fieldPath} fill="url(#slL)" />
      </g>

      {/* 필드 라인 — 가로 보드 기준 */}
      <g fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6"
         strokeLinecap="round" strokeLinejoin="round" clipPath="url(#fcL)">
        {/* 외곽선 */}
        <path d={sampleRectL(F.x, F.y, F.w, F.h, fw, fh)} />
        {/* 중앙선 (세로 방향, x=0.5) */}
        <path d={sampleLineL(0.5, F.y, 0.5, F.y+F.h, fw, fh)} />
        {/* 왼쪽 페널티박스 */}
        <path d={sampleRectL(F.x, pbY, pbW, pbH, fw, fh)} />
        {/* 왼쪽 골에어리어 */}
        <path d={sampleRectL(F.x, gaY, gaW, gaH, fw, fh)} />
        {/* 오른쪽 페널티박스 */}
        <path d={sampleRectL(1-F.x-pbW, pbY, pbW, pbH, fw, fh)} />
        {/* 오른쪽 골에어리어 */}
        <path d={sampleRectL(1-F.x-gaW, gaY, gaW, gaH, fw, fh)} />
        {/* 페널티 스팟 */}
        {[[spotLx, 0.5], [spotRx, 0.5], [0.5, 0.5]].map(([px, py], i) => {
          const p = projectPointLandscape(px, py);
          return <circle key={i} cx={p.x*fw} cy={p.y*fh} r="1.0" fill="rgba(255,255,255,0.9)" stroke="none"/>;
        })}
      </g>

      {/* 센터서클 */}
      <path d={sampleCircleL(0.5, 0.5, circRx, circRy, fw, fh, 160)}
        fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" clipPath="url(#fcL)" />

      {/* 왼쪽 골대 */}
      <g fill="none" clipPath="url(#fcL)">
        <path d={leftGoal.floor}    fill="rgba(255,255,255,0.08)" stroke="none"/>
        <path d={leftGoal.backBar}  stroke="rgba(255,255,255,0.5)"  strokeWidth="1.2"/>
        <path d={leftGoal.topPost}  stroke="rgba(255,255,255,0.5)"  strokeWidth="1.2"/>
        <path d={leftGoal.botPost}  stroke="rgba(255,255,255,0.5)"  strokeWidth="1.2"/>
        <path d={leftGoal.frontBar} stroke="rgba(255,255,255,0.85)" strokeWidth="2.2"/>
      </g>
      {/* 오른쪽 골대 */}
      <g fill="none" clipPath="url(#fcL)">
        <path d={rightGoal.floor}    fill="rgba(255,255,255,0.12)" stroke="none"/>
        <path d={rightGoal.backBar}  stroke="rgba(255,255,255,0.55)" strokeWidth="1.4"/>
        <path d={rightGoal.topPost}  stroke="rgba(255,255,255,0.75)" strokeWidth="1.8"/>
        <path d={rightGoal.botPost}  stroke="rgba(255,255,255,0.75)" strokeWidth="1.8"/>
        <path d={rightGoal.frontBar} stroke="rgba(255,255,255,0.9)"  strokeWidth="3.4"/>
      </g>

      {/* 전술 grid */}
      {mode === 'tactical' && (
        <g stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" strokeDasharray="4 4"
           strokeLinecap="round" clipPath="url(#fcL)" pointerEvents="none">
          {[1,2,3,4,5].map(i => (
            <path key={`vL${i}`} d={sampleLineL(i/6, 0, i/6, 1, fw, fh, 16)} fill="none" />
          ))}
          {[1,2,3,4,5].map(i => (
            <path key={`hL${i}`} d={sampleLineL(0, i/6, 1, i/6, fw, fh, 16)} fill="none" />
          ))}
        </g>
      )}
    </g>
  );
};

const MARKINGS = {
  penaltyBoxWidth:    0.50,
  penaltyBoxDepth:    0.17,
  goalAreaWidth:      0.24,
  goalAreaDepth:      0.06,
  centerCircleRadius: 0.095,
  goalWidth:          0.14,
  goalDepth:          0.025,
};

// 직선을 N점 샘플링 후 투영 → path d 문자열
// x1,y1,x2,y2 는 0~1 field 좌표
function sampleProjectedLine(x1, y1, x2, y2, fw, fh, steps = 12) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = projectPoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
    pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x * fw).toFixed(2)} ${(p.y * fh).toFixed(2)}`);
  }
  return pts.join(' ');
}

// 사각형 4변을 각각 sampleProjectedLine으로 그려 닫힌 path 생성
function sampleProjectedRect(x, y, w, h, fw, fh, steps = 12) {
  const top    = sampleProjectedLine(x,     y,     x+w,   y,     fw, fh, steps);
  const right  = sampleProjectedLine(x+w,   y,     x+w,   y+h,   fw, fh, steps);
  const bottom = sampleProjectedLine(x+w,   y+h,   x,     y+h,   fw, fh, steps);
  const left   = sampleProjectedLine(x,     y+h,   x,     y,     fw, fh, steps);
  return `${top} ${right.replace(/^M/, 'L')} ${bottom.replace(/^M/, 'L')} ${left.replace(/^M/, 'L')} Z`;
}

// 원을 N점 샘플링 후 투영 → path d 문자열
// cx,cy,rx,ry 는 0~1 field 좌표 (rx=가로반지름, ry=세로반지름)
function sampleProjectedCircle(cx, cy, rx, ry, fw, fh, steps = 160) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const p = projectPoint(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    pts.push(`${i === 0 ? 'M' : 'L'} ${(p.x * fw).toFixed(2)} ${(p.y * fh).toFixed(2)}`);
  }
  return pts.join(' ') + ' Z';
}

const FieldBackground25D = ({ bgColor, fw, fh, mode = 'default' }) => {
  const M = MARKINGS;

  // 필드 외곽 (약간 안쪽 마진 1%)
  const F = { x: 0.01, y: 0.01, w: 0.98, h: 0.98 };

  // 상/하 페널티박스
  const pbX = 0.5 - M.penaltyBoxWidth / 2;
  const pbW = M.penaltyBoxWidth;
  // 상단 골에어리어
  const gaX = 0.5 - M.goalAreaWidth / 2;
  const gaW = M.goalAreaWidth;
  // 골대
  const goalX = 0.5 - M.goalWidth / 2;
  const goalW = M.goalWidth;

  // 필드 외곽 path (clip용)
  const fieldPath = sampleProjectedRect(0, 0, 1, 1, fw, fh, 2);

  // 잔디 스트라이프: field y 기준 14등분, 각각 projectPoint 변환
  const stripes = Array.from({ length: 14 }, (_, i) => {
    const y1 = i / 14;
    const y2 = (i + 1) / 14;
    return {
      d: sampleProjectedRect(0, y1, 1, y2 - y1, fw, fh, 4),
      even: i % 2 === 0,
    };
  });

  // 골대 앞면 4점 (field coord)
  const mkGoal = (isTop) => {
    const gx1 = goalX, gx2 = goalX + goalW;
    const gy  = isTop ? 0 : 1;
    const gd  = isTop ? M.goalDepth : -M.goalDepth; // depth 방향
    const p1 = projectPoint(gx1, gy);
    const p2 = projectPoint(gx2, gy);
    const p3 = projectPoint(gx2, gy + gd);
    const p4 = projectPoint(gx1, gy + gd);
    const px = (p) => (p.x * fw).toFixed(2);
    const py = (p) => (p.y * fh).toFixed(2);
    // 앞면 가로바
    const frontBar = sampleProjectedLine(gx1, gy, gx2, gy, fw, fh, 8);
    // 뒷면 가로바
    const backBar  = sampleProjectedLine(gx1, gy + gd, gx2, gy + gd, fw, fh, 8);
    // 왼쪽 포스트 (앞→뒤)
    const leftPost  = sampleProjectedLine(gx1, gy, gx1, gy + gd, fw, fh, 4);
    // 오른쪽 포스트 (앞→뒤)
    const rightPost = sampleProjectedLine(gx2, gy, gx2, gy + gd, fw, fh, 4);
    // 바닥면 (앞뒤 연결 fill)
    const floor = `M ${px(p1)} ${py(p1)} L ${px(p2)} ${py(p2)} L ${px(p3)} ${py(p3)} L ${px(p4)} ${py(p4)} Z`;
    return { frontBar, backBar, leftPost, rightPost, floor };
  };

  const topGoal    = mkGoal(true);
  const bottomGoal = mkGoal(false);

  return (
    <g>
      {/* ── 피치 외부 배경 영역 ── */}

      <defs>
        {/* 기존 관중석 타일 패턴 */}
        <pattern id="standsP2" x="0" y="0" width="10" height="8" patternUnits="userSpaceOnUse">
          <rect width="9" height="7" rx="1" fill="#12122a" stroke="#1a1a3a" strokeWidth="0.4"/>
          <rect x="1" y="1" width="7" height="3" rx="0.8" fill="#16163a" opacity="0.8"/>
        </pattern>
        {/* 좌석 패턴: 개별 좌석 크기 2배 (구획 크기는 유지) */}
        <pattern id="seatPat" x="0" y="0" width="18" height="14" patternUnits="userSpaceOnUse">
          <rect width="18" height="14" fill="#090916"/>
          <rect x="1"  y="1" width="7" height="11" rx="1.5" fill="#0e0e24" stroke="#141430" strokeWidth="0.6"/>
          <rect x="10" y="1" width="7" height="11" rx="1.5" fill="#0c0c20" stroke="#12122c" strokeWidth="0.6"/>
          <rect x="1"  y="2.5" width="7" height="4" rx="1" fill="#13133a" opacity="0.7"/>
          <rect x="10" y="2.5" width="7" height="4" rx="1" fill="#111132" opacity="0.7"/>
        </pattern>
        <clipPath id="fc25">
          <path d={fieldPath} />
        </clipPath>
        <radialGradient id="sl25" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.05"/>
          <stop offset="100%" stopColor="#fff" stopOpacity="0"/>
        </radialGradient>
      </defs>

      {/* 전체 배경 */}
      <rect x={0} y={0} width={fw} height={fh} fill="#080810" />

      {/* 관중석 3개 구역: 전광판(y=55) 위, 살짝 띄워서 배치 */}
      {/* 전광판 위 y=8~47 (높이 약 40), 전광판과 7px 간격 */}
      {/* 좌석 블록 1 — 왼쪽 */}
      <rect x={8}   y={6} width={118} height={42} rx="2" fill="url(#seatPat)" opacity="0.9"/>
      <rect x={8}   y={6} width={118} height={42} rx="2" fill="none" stroke="#111128" strokeWidth="0.6"/>
      {/* 좌석 블록 2 — 중앙 */}
      <rect x={151} y={6} width={118} height={42} rx="2" fill="url(#seatPat)" opacity="0.9"/>
      <rect x={151} y={6} width={118} height={42} rx="2" fill="none" stroke="#111128" strokeWidth="0.6"/>
      {/* 좌석 블록 3 — 오른쪽 */}
      <rect x={294} y={6} width={118} height={42} rx="2" fill="url(#seatPat)" opacity="0.9"/>
      <rect x={294} y={6} width={118} height={42} rx="2" fill="none" stroke="#111128" strokeWidth="0.6"/>

      {/* 기존 관중석 타일 — 전체 배경 제거, 단색 유지 */}

      {/* 전광판: x=1로 확장, 3구역 간격 4px */}
      <rect x={1} y={55} width={fw - 2} height={26} rx="2"
        fill="#0a0a18" stroke="#16163a" strokeWidth="0.8"/>
      {/* 3분할 스크린 — gap 4px */}
      <rect x={3}             y={57} width={132} height={22} rx="1.5" fill="#06060e"/>
      <rect x={139}           y={57} width={142} height={22} rx="1.5" fill="#06060e"/>
      <rect x={285}           y={57} width={132} height={22} rx="1.5" fill="#06060e"/>
      {/* 텍스트 */}
      <text x={69}      y={72} textAnchor="middle" fontSize="12"
        fill="rgba(160,160,210,0.65)" fontFamily="monospace" fontWeight="600" letterSpacing="0.5">WEPRO</text>
      <text x={fw / 2}  y={72} textAnchor="middle" fontSize="12"
        fill="rgba(160,160,210,0.65)" fontFamily="monospace" fontWeight="600" letterSpacing="0.5">ALWAYS</text>
      <text x={fw - 69} y={72} textAnchor="middle" fontSize="12"
        fill="rgba(160,160,210,0.65)" fontFamily="monospace" fontWeight="600" letterSpacing="0.3">SUPPORT THE COACH</text>
      {/* 구분선 */}
      <line x1={135} y1={57} x2={135} y2={79} stroke="#0e0e28" strokeWidth="1.2"/>
      <line x1={283} y1={57} x2={283} y2={79} stroke="#0e0e28" strokeWidth="1.2"/>
      {/* 상단 하이라이트 */}
      <rect x={1} y={55} width={fw - 2} height={1.2} rx="1" fill="rgba(255,255,255,0.06)"/>

      {/* 트랙 */}
      <path d={fieldPath} fill="#152015" />

      {/* 잔디 스트라이프 */}
      <g clipPath="url(#fc25)">
        {stripes.map((s, i) => (
          <path key={i} d={s.d}
            fill={s.even ? bgColor : `color-mix(in srgb, ${bgColor} 83%, #000)`} />
        ))}
        <path d={fieldPath} fill="url(#sl25)" />
      </g>

      {/* 필드 라인 */}
      <g fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6"
         strokeLinecap="round" strokeLinejoin="round" clipPath="url(#fc25)">

        {/* 외곽 터치라인/골라인 */}
        <path d={sampleProjectedRect(F.x, F.y, F.w, F.h, fw, fh)} />

        {/* 하프라인 y=0.5 */}
        <path d={sampleProjectedLine(F.x, 0.5, F.x + F.w, 0.5, fw, fh)} />

        {/* 상단 페널티박스: y=0 ~ penaltyBoxDepth */}
        <path d={sampleProjectedRect(pbX, F.y, pbW, M.penaltyBoxDepth, fw, fh)} />
        {/* 상단 골에어리어 */}
        <path d={sampleProjectedRect(gaX, F.y, gaW, M.goalAreaDepth, fw, fh)} />

        {/* 하단 페널티박스: y=(1-penaltyBoxDepth) ~ 1 */}
        <path d={sampleProjectedRect(pbX, 1 - M.penaltyBoxDepth - F.y, pbW, M.penaltyBoxDepth, fw, fh)} />
        {/* 하단 골에어리어 */}
        <path d={sampleProjectedRect(gaX, 1 - M.goalAreaDepth - F.y, gaW, M.goalAreaDepth, fw, fh)} />

        {/* 페널티 스팟 */}
        {[[0.5, 0.11], [0.5, 0.89]].map(([sx, sy], i) => {
          const p = projectPoint(sx, sy);
          return <circle key={i} cx={p.x * fw} cy={p.y * fh} r="1.0" fill="rgba(255,255,255,0.9)" stroke="none" />;
        })}

        {/* 센터스팟 */}
        {(() => { const p = projectPoint(0.5, 0.5); return <circle cx={p.x*fw} cy={p.y*fh} r="1.0" fill="rgba(255,255,255,0.9)" stroke="none"/>; })()}
      </g>

      {/* 센터서클: 160점 샘플링, rx/ry 분리로 가로폭 확보 */}
      <path
        d={sampleProjectedCircle(0.5, 0.5, 0.131, 0.086, fw, fh, 160)}
        fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6"
        clipPath="url(#fc25)"
      />

      {/* 골대 2.5D - 상단 (멀어서 depth 표현 미미) */}
      <g stroke="rgba(255,255,255,0.85)" strokeWidth="2" fill="none" clipPath="url(#fc25)">
        <path d={topGoal.floor} fill="rgba(255,255,255,0.08)" stroke="none"/>
        <path d={topGoal.backBar}   strokeWidth="1.2" stroke="rgba(255,255,255,0.5)"/>
        <path d={topGoal.leftPost}  strokeWidth="1.2" stroke="rgba(255,255,255,0.5)"/>
        <path d={topGoal.rightPost} strokeWidth="1.2" stroke="rgba(255,255,255,0.5)"/>
        <path d={topGoal.frontBar}  strokeWidth="2.2"/>
      </g>

      {/* 골대 2.5D - 하단 (가까워서 depth 표현 강조) */}
      <g stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" fill="none" clipPath="url(#fc25)">
        <path d={bottomGoal.floor} fill="rgba(255,255,255,0.12)" stroke="none"/>
        <path d={bottomGoal.backBar}   strokeWidth="1.4" stroke="rgba(255,255,255,0.55)"/>
        <path d={bottomGoal.leftPost}  strokeWidth="1.8" stroke="rgba(255,255,255,0.75)"/>
        <path d={bottomGoal.rightPost} strokeWidth="1.8" stroke="rgba(255,255,255,0.75)"/>
        <path d={bottomGoal.frontBar}  strokeWidth="3.4"/>
      </g>

      {/* 필드 외곽 재강조 */}
      {/* 외곽 재강조 라인 제거 */}

      {/* v76: 전술 배경 — 6×6 grid (projectPoint 기반 2.5D 점선) */}
      {mode === 'tactical' && (
        <g stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" strokeDasharray="4 4"
           strokeLinecap="round" clipPath="url(#fc25)" pointerEvents="none">
          {/* 세로선 5개: x = 1/6, 2/6, 3/6, 4/6, 5/6 */}
          {[1,2,3,4,5].map(i => (
            <path key={`v${i}`} d={sampleProjectedLine(i/6, 0, i/6, 1, fw, fh, 16)} fill="none" />
          ))}
          {/* 가로선 5개: y = 1/6, 2/6, 3/6, 4/6, 5/6 */}
          {[1,2,3,4,5].map(i => (
            <path key={`h${i}`} d={sampleProjectedLine(0, i/6, 1, i/6, fw, fh, 16)} fill="none" />
          ))}
        </g>
      )}
    </g>
  );
};

const FieldBackground = ({ bgColor, mode = 'default', fw = FIELD_W, fh = FIELD_H }) => {
  const isPortrait = fh > fw;
  // 세로 보드: 상하에 골대, 좌우에 터치라인
  if (isPortrait) {
    const W = fw, H = fh;
    // 세로 보드: 세로로 14줄 잔디 (가로와 동일한 갯수)
    return (
      <g>
        {Array.from({ length: 14 }).map((_, i) => (
          <rect key={i} x={0} y={(H / 14) * i} width={W} height={H / 14}
            fill={i % 2 === 0 ? bgColor : `color-mix(in srgb, ${bgColor} 88%, #000)`} />
        ))}

        {/* 외곽선 */}
        <rect x={6} y={6} width={W - 12} height={H - 12} fill="none" stroke="#ffffff" strokeWidth="2" />
        {/* 하프라인 */}
        <line x1={6} y1={H / 2} x2={W - 6} y2={H / 2} stroke="#ffffff" strokeWidth="2" />
        {/* 센터서클 */}
        <circle cx={W / 2} cy={H / 2} r={55} fill="none" stroke="#ffffff" strokeWidth="2" />
        <circle cx={W / 2} cy={H / 2} r={3} fill="#ffffff" />
        {/* 상단 페널티 박스 */}
        <rect x={(W - W*0.50) / 2} y={6} width={W*0.50} height={H*0.17} fill="none" stroke="#ffffff" strokeWidth="2" />
        <rect x={(W - W*0.24) / 2} y={6} width={W*0.24} height={H*0.06} fill="none" stroke="#ffffff" strokeWidth="2" />
        <circle cx={W / 2} cy={H*0.11} r={2.5} fill="#ffffff" />
        {/* 하단 페널티 박스 */}
        <rect x={(W - W*0.50) / 2} y={H - H*0.17 - 6} width={W*0.50} height={H*0.17} fill="none" stroke="#ffffff" strokeWidth="2" />
        <rect x={(W - W*0.24) / 2} y={H - H*0.06 - 6} width={W*0.24} height={H*0.06} fill="none" stroke="#ffffff" strokeWidth="2" />
        <circle cx={W / 2} cy={H*0.89} r={2.5} fill="#ffffff" />
        {/* 골대 */}
        <rect x={(W - 50) / 2} y={0} width={50} height={6} fill="#ffffff" opacity="0.8" />
        <rect x={(W - 50) / 2} y={H - 6} width={50} height={6} fill="#ffffff" opacity="0.8" />
        {mode === 'tactical' && (
          <g pointerEvents="none">
            {[1, 2, 3].map((i) => {
              const topY = 6 + (H / 2 - 6) * (i / 4);
              const botY = H / 2 + (H / 2 - 6) * (i / 4);
              return (
                <g key={i}>
                  <line x1={6} y1={topY} x2={W - 6} y2={topY} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
                  <line x1={6} y1={botY} x2={W - 6} y2={botY} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
                </g>
              );
            })}
            {[1, 2, 3].map((i) => {
              const x = 6 + (W - 12) * (i / 4);
              return <line key={i} x1={x} y1={6} x2={x} y2={H - 6} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />;
            })}
          </g>
        )}
      </g>
    );
  }
  // 가로 보드 (기존)
  return (
  <g>
    {Array.from({ length: 14 }).map((_, i) => (
      <rect
        key={i}
        x={(fw / 14) * i}
        y={0}
        width={fw / 14}
        height={fh}
        fill={i % 2 === 0 ? bgColor : `color-mix(in srgb, ${bgColor} 88%, #000)`}
      />
    ))}

    <rect x={6} y={6} width={fw - 12} height={fh - 12} fill="none" stroke="#ffffff" strokeWidth="2" />
    <line x1={fw / 2} y1={6} x2={fw / 2} y2={fh - 6} stroke="#ffffff" strokeWidth="2" />
    <circle cx={fw / 2} cy={fh / 2} r={55} fill="none" stroke="#ffffff" strokeWidth="2" />
    <circle cx={fw / 2} cy={fh / 2} r={3} fill="#ffffff" />
    <rect x={6} y={(fh - fh*0.50) / 2} width={fw*0.17} height={fh*0.50} fill="none" stroke="#ffffff" strokeWidth="2" />
    <rect x={6} y={(fh - fh*0.24) / 2} width={fw*0.06} height={fh*0.24} fill="none" stroke="#ffffff" strokeWidth="2" />
    <circle cx={fw*0.11} cy={fh / 2} r={2.5} fill="#ffffff" />
    <rect x={fw - fw*0.17 - 6} y={(fh - fh*0.50) / 2} width={fw*0.17} height={fh*0.50} fill="none" stroke="#ffffff" strokeWidth="2" />
    <rect x={fw - fw*0.06 - 6} y={(fh - fh*0.24) / 2} width={fw*0.06} height={fh*0.24} fill="none" stroke="#ffffff" strokeWidth="2" />
    <circle cx={fw*0.89} cy={fh / 2} r={2.5} fill="#ffffff" />
    <rect x={0} y={(fh - 50) / 2} width={6} height={50} fill="#ffffff" opacity="0.8" />
    <rect x={fw - 6} y={(fh - 50) / 2} width={6} height={50} fill="#ffffff" opacity="0.8" />
    {mode === 'tactical' && (
      <g pointerEvents="none">
        {[1, 2, 3].map((i) => {
          const leftX = 6 + (fw / 2 - 6) * (i / 4);
          const rightX = fw / 2 + (fw / 2 - 6) * (i / 4);
          return (
            <g key={`v-${i}`}>
              <line x1={leftX} y1={6} x2={leftX} y2={fh - 6} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
              <line x1={rightX} y1={6} x2={rightX} y2={fh - 6} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
            </g>
          );
        })}
        {[1, 2, 3].map((i) => {
          const y = 6 + (fh - 12) * (i / 4);
          return (
            <line key={`h-${i}`} x1={6} y1={y} x2={fw - 6} y2={y} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
          );
        })}
      </g>
    )}
  </g>
  );
};

// ---------- 오브젝트 ----------

// 기존 유니폼 스타일
const JerseyUniform = ({ player, team, scale = 1, onPointerDown, selected }) => {
  const isGK = player.role === 'GK' || player.isGK === true;
  const colors = isGK
    ? { stripe1: team.gkStripe1 || '#f97316', stripe2: team.gkStripe2 || '#fed7aa', text: team.gkText || '#111827' }
    : team;
  const w = 34 * JERSEY_SCALE;
  const h = 40 * JERSEY_SCALE;
  const cx = 0, cy = 0;
  const jerseyId = `jersey-${player.id}`;
  const shapePath = `M ${cx - w/2} ${cy - h/2} L ${cx + w/2} ${cy - h/2} L ${cx + w/2 + 8} ${cy - h/2 + 10} L ${cx + w/2} ${cy - h/2 + 14} L ${cx + w/2} ${cy + h/2} L ${cx - w/2} ${cy + h/2} L ${cx - w/2} ${cy - h/2 + 14} L ${cx - w/2 - 8} ${cy - h/2 + 10} Z`;
  return (
    <g transform={`translate(${player.x}, ${player.y}) scale(${scale})`} style={{ cursor: 'grab', userSelect: 'none' }} onPointerDown={onPointerDown}>
      <ellipse cx={cx} cy={cy + h/2 + 2} rx={w/2.2} ry={3} fill="rgba(0,0,0,0.35)" />
      <defs><clipPath id={`clip-${jerseyId}`}><path d={shapePath} /></clipPath></defs>
      <path d={shapePath} fill={colors.stripe1} stroke="#000" strokeWidth="1" />
      <g clipPath={`url(#clip-${jerseyId})`}>
        {[0,1,2,3,4].map(i => { const sw = w/5; return <rect key={i} x={cx-w/2+i*sw} y={cy-h/2} width={sw} height={h} fill={i%2===0?colors.stripe1:colors.stripe2}/>; })}
        <rect x={cx-6} y={cy-h/2} width={12} height={4} fill="#000" opacity="0.4"/>
      </g>
      <text x={cx} y={cy+2} textAnchor="middle" dominantBaseline="middle" fontSize={18*1.2} fontWeight="900" fill={colors.text} fontFamily="'Bebas Neue', Impact, sans-serif" style={{letterSpacing:'0.5px'}}>{player.number}</text>
      {selected && <path d={shapePath} fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="4 3"/>}
      {player.name && <text x={cx} y={cy+h/2+14} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" fontFamily="system-ui">{player.name}</text>}
    </g>
  );
};

// 바둑돌 스타일
const JerseyDisc = ({ player, team, scale = 1, onPointerDown, selected }) => {
  const isGK = player.role === 'GK' || player.isGK === true;
  const colors = isGK
    ? { stripe1: team.gkStripe1 || '#f97316', stripe2: team.gkStripe2 || '#fed7aa', text: team.gkText || '#111827' }
    : team;
  const rx = 10 * JERSEY_SCALE;
  const ry = rx * 0.91;
  const cx = 0, cy = 0;
  const discId = `disc-${player.id}`;
  return (
    <g transform={`translate(${player.x}, ${player.y}) scale(${scale})`} style={{ cursor: 'grab', userSelect: 'none' }} onPointerDown={onPointerDown}>
      <defs>
        <clipPath id={`clip-${discId}`}><ellipse cx={cx} cy={cy} rx={rx} ry={ry}/></clipPath>
        <radialGradient id={`hl-${discId}`} cx="42%" cy="28%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25"/>
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0"/>
        </radialGradient>
      </defs>
      {/* 하단 초승달 디테일 — 바둑돌 하단 호를 따라 붙는 curved crescent */}
      {/* 2.5D 하단 립 — 바둑돌의 하단 두께 표현 */}
      <ellipse
        cx={cx}
        cy={cy + ry * 0.28}
        rx={rx}
        ry={ry}
        fill="rgba(0,0,0,0.28)"
      />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={colors.stripe1}/>
      <g clipPath={`url(#clip-${discId})`}>
        {[0,1,2,3,4].map(i => (
          <rect key={i} x={cx-rx+i*(rx*2/5)} y={cy-ry} width={rx*2/5} height={ry*2} fill={i%2===0?colors.stripe1:colors.stripe2}/>
        ))}
      </g>
      {/* 좌우 곡선 하이라이트 — 바둑돌 표면 입체감 */}
      <g clipPath={`url(#clip-${discId})`} pointerEvents="none">
        <path
          d={`M ${cx - rx * 0.72} ${cy - ry * 0.55}
              Q ${cx - rx * 1.02} ${cy} ${cx - rx * 0.62} ${cy + ry * 0.62}`}
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={1.2}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx + rx * 0.72} ${cy - ry * 0.55}
              Q ${cx + rx * 1.02} ${cy} ${cx + rx * 0.62} ${cy + ry * 0.62}`}
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth={1.0}
          strokeLinecap="round"
        />
      </g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.2"/>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#hl-${discId})`}/>
      <path d={`M ${cx-rx} ${cy} A ${rx} ${ry} 0 0 1 ${cx+rx} ${cy}`} fill="none" stroke="rgba(0,0,0,0.30)" strokeWidth="0.9" strokeLinecap="round"/>
      <text x={cx} y={cy+0.5} textAnchor="middle" dominantBaseline="middle" fontSize={11*JERSEY_SCALE} fontWeight="900" fill={colors.text} fontFamily="'Bebas Neue', Impact, sans-serif" letterSpacing="0.3">{player.number}</text>
      {selected && <ellipse cx={cx} cy={cy} rx={rx+3.5} ry={ry+3} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 2.5"/>}
      {player.name && <text x={cx} y={cy+ry+11} textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f172a" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" fontFamily="system-ui">{player.name}</text>}
    </g>
  );
};

// 스타일 분기 래퍼
const Jersey = ({ player, team, scale = 1, onPointerDown, selected, markerStyle = 'uniform' }) => {
  if (markerStyle === 'disc') return <JerseyDisc player={player} team={team} scale={scale} onPointerDown={onPointerDown} selected={selected}/>;
  return <JerseyUniform player={player} team={team} scale={scale} onPointerDown={onPointerDown} selected={selected}/>;
};

const SoccerBall = ({ ball, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#ffffff' } = ball;
  const r = 11 * eqScale;
  const s = eqScale;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      <ellipse cx={x} cy={y + r + 1} rx={r * 0.8} ry={2 * s} fill="rgba(0,0,0,0.35)" />
      <circle cx={x} cy={y} r={r} fill={color} stroke="#111" strokeWidth={1 * s} />
      <polygon
        points={Array.from({ length: 5 }).map((_, i) => {
          const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          return `${x + Math.cos(a) * 4.5 * s},${y + Math.sin(a) * 4.5 * s}`;
        }).join(' ')}
        fill="#111"
      />
      {Array.from({ length: 5 }).map((_, i) => {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const px = x + Math.cos(a) * 4.5 * s;
        const py = y + Math.sin(a) * 4.5 * s;
        const ex = x + Math.cos(a) * r;
        const ey = y + Math.sin(a) * r;
        return <line key={i} x1={px} y1={py} x2={ex} y2={ey} stroke="#111" strokeWidth={0.9 * s} />;
      })}
      <ellipse cx={x - 3 * s} cy={y - 4 * s} rx={2.5 * s} ry={1.5 * s} fill="rgba(255,255,255,0.6)" />
      {selected && <circle cx={x} cy={y} r={r + 3} fill="none" stroke="#fbbf24" strokeWidth={2 * s} strokeDasharray="3 2" />}
    </g>
  );
};

const Cone = ({ cone, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#f97316' } = cone;
  const s = eqScale;
  const w = 14 * s;
  const h = 18 * s;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      <ellipse cx={x} cy={y + h / 2 + 2 * s} rx={w / 1.3} ry={2.5 * s} fill="rgba(0,0,0,0.35)" />
      <ellipse cx={x} cy={y + h / 2} rx={w / 1.2} ry={3 * s} fill="#1f2937" />
      <ellipse cx={x} cy={y + h / 2 - 1 * s} rx={w / 1.2} ry={3 * s} fill="#374151" />
      <polygon points={`${x - w / 2},${y + h / 2} ${x + w / 2},${y + h / 2} ${x + 2 * s},${y - h / 2} ${x - 2 * s},${y - h / 2}`} fill={color} stroke="#000" strokeWidth={0.8 * s} />
      <polygon points={`${x - w / 2 + 2.5 * s},${y + h / 4} ${x + w / 2 - 2.5 * s},${y + h / 4} ${x + w / 2 - 3.5 * s},${y + h / 4 + 3 * s} ${x - w / 2 + 3.5 * s},${y + h / 4 + 3 * s}`} fill="#ffffff" opacity="0.85" />
      <line x1={x - 3 * s} y1={y + h / 2 - 2 * s} x2={x - 1 * s} y2={y - h / 2 + 2 * s} stroke="rgba(255,255,255,0.55)" strokeWidth={1.2 * s} />
      <circle cx={x} cy={y - h / 2} r={1.2 * s} fill="#0f172a" />
      {selected && <rect x={x - w / 2 - 3} y={y - h / 2 - 3} width={w + 6} height={h + 6} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" rx={3} />}
    </g>
  );
};

// v8 개선 2: 허들 (낮은 훈련용 아치 허들, 방향 회전 가능)
// 높이 h = 콘과 동일(≈18), 가로 너비 w = 콘의 2배(≈28)
const Hurdle = ({ hurdle, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#eab308', rotation = 0 } = hurdle;
  const s = eqScale;
  const w = 28 * s;
  const h = 9 * s;
  const barThick = 3.2 * s;
  // 아치: 왼쪽 다리 → 상단 곡선 → 오른쪽 다리
  const leftX = -w / 2;
  const rightX = w / 2;
  const topY = -h / 2;
  const baseY = h / 2;
  // 베지어로 둥근 아치 표현
  const archD = `
    M ${leftX} ${baseY}
    L ${leftX} ${topY + 5}
    Q ${leftX} ${topY}, ${leftX + 5} ${topY}
    L ${rightX - 5} ${topY}
    Q ${rightX} ${topY}, ${rightX} ${topY + 5}
    L ${rightX} ${baseY}
  `;

  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown} transform={`translate(${x}, ${y}) rotate(${rotation})`}>
      {/* 그림자 (회전해도 평면에 있는 느낌) */}
      <ellipse cx={0} cy={baseY + 2} rx={w / 2 + 1} ry={2.5} fill="rgba(0,0,0,0.35)" />

      {/* 메인 아치 - 진한 외곽선 */}
      <path d={archD} fill="none" stroke="#0f172a" strokeWidth={barThick + 1.5} strokeLinecap="round" strokeLinejoin="round" />
      {/* 메인 아치 - 본체 색 */}
      <path d={archD} fill="none" stroke={color} strokeWidth={barThick} strokeLinecap="round" strokeLinejoin="round" />
      {/* 하이라이트 (상단 곡선에 살짝 밝은 부분) */}
      <path
        d={`M ${leftX + 2} ${topY + 4} Q ${leftX + 2} ${topY + 1.5}, ${leftX + 5.5} ${topY + 1.5} L ${rightX - 5.5} ${topY + 1.5} Q ${rightX - 2} ${topY + 1.5}, ${rightX - 2} ${topY + 4}`}
        fill="none"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* 양쪽 다리 끝 캡 (풀밭에 꽂힌 느낌) */}
      <circle cx={leftX} cy={baseY} r={1.8} fill="#0f172a" />
      <circle cx={rightX} cy={baseY} r={1.8} fill="#0f172a" />

      {/* 방향 인디케이터: 선택 시만 표시 */}
      {selected && (
        <>
          <line x1={0} y1={-h / 2 - 2} x2={0} y2={-h / 2 - 10} stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <polygon points={`0,${-h / 2 - 13} -3,${-h / 2 - 8} 3,${-h / 2 - 8}`} fill="#fbbf24" />
        </>
      )}

      {/* 선택 박스 */}
      {selected && (
        <rect
          x={-w / 2 - 3}
          y={-h / 2 - 3}
          width={w + 6}
          height={h + 6}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          rx={3}
        />
      )}
    </g>
  );
};

// v8 개선 3: 미니골대 (위에서 내려다본 시점, 방향 회전 가능)
// 2D 탑뷰 느낌: 골 프레임(직사각형) + 뒤쪽 그물(사다리꼴)
// v9 개선 1: 기존 대비 30% 증가 (w: 36→47, depth: 14→18)
const MiniGoal = ({ goal, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#ffffff', rotation = 0 } = goal;
  const s = eqScale;
  const w = 47 * s;
  const depth = 18 * s;
  const postThick = 2.6 * s;

  // 좌표 (로컬): 중앙 기준
  // 골대 앞면(오픈 방향) = +Y 아래쪽 (회전 기준 시 "앞쪽"을 향함)
  // 실제로는 "공이 들어가는 방향"을 회전각 기준으로 설정
  // rotation=0일 때 골대 입구가 아래쪽을 향함
  const halfW = w / 2;

  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown} transform={`translate(${x}, ${y}) rotate(${rotation})`}>
      {/* 그림자 */}
      <ellipse cx={0} cy={depth / 2 + 3} rx={halfW} ry={2.5} fill="rgba(0,0,0,0.35)" />

      {/* 그물 영역 (뒤쪽 사다리꼴, 반투명 흰색) */}
      <path
        d={`M ${-halfW} ${-depth / 2} L ${halfW} ${-depth / 2} L ${halfW - 2} ${depth / 2} L ${-halfW + 2} ${depth / 2} Z`}
        fill="rgba(255,255,255,0.15)"
        stroke="none"
      />

      {/* 그물 격자 (crosshatch) */}
      <g stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" strokeLinecap="round">
        {/* 세로선 */}
        {[-halfW * 0.66, -halfW * 0.33, 0, halfW * 0.33, halfW * 0.66].map((nx, i) => {
          const topX = nx;
          const bottomX = nx * ((halfW - 2) / halfW);
          return <line key={`v-${i}`} x1={topX} y1={-depth / 2} x2={bottomX} y2={depth / 2} />;
        })}
        {/* 가로선 */}
        {[0.25, 0.5, 0.75].map((t, i) => {
          const ny = -depth / 2 + depth * t;
          const halfAtY = halfW - 2 * t;
          return <line key={`h-${i}`} x1={-halfAtY} y1={ny} x2={halfAtY} y2={ny} />;
        })}
      </g>

      {/* 골대 프레임 (ㄷ자 형태 — 뒤쪽 가로바 + 좌/우 기둥) */}
      {/* 뒤쪽 가로바 */}
      <line x1={-halfW} y1={-depth / 2} x2={halfW} y2={-depth / 2} stroke="#0f172a" strokeWidth={postThick + 1.2} strokeLinecap="round" />
      <line x1={-halfW} y1={-depth / 2} x2={halfW} y2={-depth / 2} stroke={color} strokeWidth={postThick} strokeLinecap="round" />

      {/* 좌/우 기둥 (앞쪽으로 나와 있음) */}
      <line x1={-halfW} y1={-depth / 2} x2={-halfW + 2} y2={depth / 2} stroke="#0f172a" strokeWidth={postThick + 1.2} strokeLinecap="round" />
      <line x1={-halfW} y1={-depth / 2} x2={-halfW + 2} y2={depth / 2} stroke={color} strokeWidth={postThick} strokeLinecap="round" />
      <line x1={halfW} y1={-depth / 2} x2={halfW - 2} y2={depth / 2} stroke="#0f172a" strokeWidth={postThick + 1.2} strokeLinecap="round" />
      <line x1={halfW} y1={-depth / 2} x2={halfW - 2} y2={depth / 2} stroke={color} strokeWidth={postThick} strokeLinecap="round" />

      {/* 앞쪽 골라인 (얇은 실선, 공이 들어가는 입구 표시) */}
      <line x1={-halfW + 2} y1={depth / 2} x2={halfW - 2} y2={depth / 2} stroke={color} strokeWidth="0.6" strokeDasharray="2 2" opacity="0.8" />

      {/* 방향 인디케이터: 선택 시만 (골대 입구 앞쪽으로 화살표) */}
      {selected && (
        <>
          <line x1={0} y1={depth / 2 + 3} x2={0} y2={depth / 2 + 11} stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <polygon points={`0,${depth / 2 + 14} -3,${depth / 2 + 9} 3,${depth / 2 + 9}`} fill="#fbbf24" />
        </>
      )}

      {/* 선택 박스 */}
      {selected && (
        <rect
          x={-halfW - 3}
          y={-depth / 2 - 3}
          width={w + 6}
          height={depth + 6}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          rx={3}
        />
      )}
    </g>
  );
};

// v38: 래더 (Agility Ladder) — 사이드 레일 + 9칸 가로 막대, 회전 가능
const Ladder = ({ ladder, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#eab308', rotation = 0 } = ladder;
  const s = eqScale;
  const totalLen = 141 * s;
  const width = 22 * s;
  const rungs = 9;
  const spacing = totalLen / (rungs + 1);
  const halfL = totalLen / 2;
  const halfW = width / 2;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}
      transform={`translate(${x}, ${y}) rotate(${rotation})`}>
      <ellipse cx={0} cy={2} rx={halfL * 0.85} ry={3 * s} fill="rgba(0,0,0,0.25)" />
      {[-halfW, halfW].map((wy, i) => (
        <g key={i}>
          <line x1={-halfL} y1={wy} x2={halfL} y2={wy} stroke="#1f2937" strokeWidth={4 * s} strokeLinecap="round" />
          <line x1={-halfL} y1={wy} x2={halfL} y2={wy} stroke="#374151" strokeWidth={2.56 * s} strokeLinecap="round" />
        </g>
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const rx = -halfL + spacing * (i + 1);
        return (
          <g key={i}>
            <line x1={rx} y1={-halfW} x2={rx} y2={halfW} stroke="#111827" strokeWidth={3.2 * s} strokeLinecap="round" />
            <line x1={rx} y1={-halfW} x2={rx} y2={halfW} stroke={color} strokeWidth={2.24 * s} strokeLinecap="round" />
          </g>
        );
      })}
      {selected && (
        <>
          <rect x={-halfL - 4} y={-halfW - 4} width={totalLen + 8} height={width + 8}
            fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4 3" rx={3} />
          <line x1={0} y1={halfW + 4} x2={0} y2={halfW + 12} stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <polygon points={`0,${halfW + 15} -3,${halfW + 10} 3,${halfW + 10}`} fill="#fbbf24" />
        </>
      )}
    </g>
  );
};

// v38: 폴 (Agility Pole) — 수직 막대 + 원형 받침대
const Pole = ({ pole, onPointerDown, selected, eqScale = 1 }) => {
  const { x, y, color = '#eab308' } = pole;
  const s = eqScale;
  const poleH = 40 * s;
  const poleW = 3 * s;
  const baseR = 8 * s;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}
      transform={`translate(${x}, ${y})`}>
      <ellipse cx={0} cy={poleH / 2 + 3} rx={baseR + 2} ry={3} fill="rgba(0,0,0,0.3)" />
      <ellipse cx={0} cy={poleH / 2} rx={baseR} ry={3.5} fill="#1f2937" />
      <ellipse cx={0} cy={poleH / 2} rx={baseR - 1} ry={2.5} fill="#374151" />
      <line x1={0} y1={poleH / 2} x2={0} y2={-poleH / 2} stroke="#1f2937" strokeWidth={poleW + 1.5} strokeLinecap="round" />
      <line x1={0} y1={poleH / 2} x2={0} y2={-poleH / 2} stroke={color} strokeWidth={poleW} strokeLinecap="round" />
      <line x1={0} y1={0} x2={0} y2={4} stroke="#111827" strokeWidth={poleW + 1} strokeLinecap="round" />
      <circle cx={0} cy={-poleH / 2} r={poleW / 2 + 0.5} fill={color} />
      {selected && (
        <circle cx={0} cy={0} r={baseR + 5} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" />
      )}
    </g>
  );
};

// ---------- 주석 렌더 ----------
const ResizeHandle = ({ cx, cy, onPointerDown, cursor = 'nwse-resize' }) => (
  <g onPointerDown={onPointerDown} style={{ cursor }}>
    <circle cx={cx} cy={cy} r={10} fill="transparent" />
    <circle cx={cx} cy={cy} r={5} fill="#fde047" stroke="#0f172a" strokeWidth="1.5" />
    <circle cx={cx} cy={cy} r={2} fill="#0f172a" />
  </g>
);

const ZoneRect = ({ ann, onPointerDown, selected, onHandlePointerDown }) => {
  const { x, y, w, h, stroke, fill, opacity = 0.25, _projPath, _corners } = ann;
  if (_projPath) {
    const { tl, tr, br, bl } = _corners || {};
    return (
      <g>
        <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
          <path d={_projPath} fill={fill} opacity={opacity} />
          <path d={_projPath} fill="none" stroke={stroke} strokeWidth={ann.strokeWidth ?? 1.5} strokeDasharray="4 4" />
        </g>
        {selected && tl && (
          <>
            <path d={_projPath} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
            <ResizeHandle cx={tl.x} cy={tl.y} cursor="nwse-resize" onPointerDown={(e) => onHandlePointerDown(e, 'nw')} />
            <ResizeHandle cx={tr.x} cy={tr.y} cursor="nesw-resize" onPointerDown={(e) => onHandlePointerDown(e, 'ne')} />
            <ResizeHandle cx={bl.x} cy={bl.y} cursor="nesw-resize" onPointerDown={(e) => onHandlePointerDown(e, 'sw')} />
            <ResizeHandle cx={br.x} cy={br.y} cursor="nwse-resize" onPointerDown={(e) => onHandlePointerDown(e, 'se')} />
          </>
        )}
      </g>
    );
  }
  return (
    <g>
      <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
        <rect x={x} y={y} width={w} height={h} fill={fill} opacity={opacity} />
        <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={ann.strokeWidth ?? 1.5} strokeDasharray="4 4" />
      </g>
      {selected && (
        <>
          <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
          <ResizeHandle cx={x}     cy={y}     cursor="nwse-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'nw'); }} />
          <ResizeHandle cx={x + w} cy={y}     cursor="nesw-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'ne'); }} />
          <ResizeHandle cx={x}     cy={y + h} cursor="nesw-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'sw'); }} />
          <ResizeHandle cx={x + w} cy={y + h} cursor="nwse-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'se'); }} />
        </>
      )}
    </g>
  );
};

const ZoneEllipse = ({ ann, onPointerDown, selected, onHandlePointerDown }) => {
  const { x, y, w, h, stroke, fill, opacity = 0.25, _projPath } = ann;
  const cx = x + w / 2, cy = y + h / 2;
  const rx = Math.abs(w / 2), ry = Math.abs(h / 2);
  if (_projPath) {
    const { n, e, s, w: wh } = ann._handles || {};
    return (
      <g>
        <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
          <path d={_projPath} fill={fill} opacity={opacity} />
          <path d={_projPath} fill="none" stroke={stroke} strokeWidth={ann.strokeWidth ?? 1.5} strokeDasharray="4 4" />
        </g>
        {selected && (
          <>
            <path d={_projPath} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
            {n && <ResizeHandle cx={n.x} cy={n.y} cursor="ns-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'n'); }} />}
            {e && <ResizeHandle cx={e.x} cy={e.y} cursor="ew-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'e'); }} />}
            {s && <ResizeHandle cx={s.x} cy={s.y} cursor="ns-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 's'); }} />}
            {wh && <ResizeHandle cx={wh.x} cy={wh.y} cursor="ew-resize" onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'w'); }} />}
          </>
        )}
      </g>
    );
  }
  return (
    <g>
      <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} opacity={opacity} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={stroke} strokeWidth={ann.strokeWidth ?? 1.5} strokeDasharray="4 4" />
      </g>
      {selected && (
        <>
          <ellipse cx={cx} cy={cy} rx={rx + 3} ry={ry + 3} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
          <ResizeHandle cx={cx}    cy={y}     cursor="ns-resize"   onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'n'); }} />
          <ResizeHandle cx={x + w} cy={cy}    cursor="ew-resize"   onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'e'); }} />
          <ResizeHandle cx={cx}    cy={y + h} cursor="ns-resize"   onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 's'); }} />
          <ResizeHandle cx={x}     cy={cy}    cursor="ew-resize"   onPointerDown={(e) => { e.stopPropagation(); onHandlePointerDown(e, 'w'); }} />
        </>
      )}
    </g>
  );
};

const PenPath = ({ ann, onPointerDown, selected }) => {
  const { points, stroke, strokeWidth = 3 } = ann;
  if (!points || points.length < 2) return null;
  const d = points.reduce((acc, p, i) => acc + (i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`), '');
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      {selected && <path d={d} fill="none" stroke="#fbbf24" strokeWidth={strokeWidth + 4} strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />}
      <path d={d} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

const TextLabel = ({ ann, onPointerDown, selected }) => {
  const { x, y, text, color = '#0f172a', size = 10 } = ann;
  const estW = Math.max(20, text.length * size * 0.6);
  const estH = size * 1.3;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      <rect x={x - estW / 2} y={y - estH / 2} width={estW} height={estH} fill="transparent" />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size}
        fontWeight="800"
        fill={color}
        stroke="#ffffff"
        strokeWidth={Math.max(1.5, size * 0.18)}
        paintOrder="stroke"
        strokeLinejoin="round"
        fontFamily="system-ui"
      >
        {text}
      </text>
      {selected && (
        <rect x={x - estW / 2 - 3} y={y - estH / 2 - 3} width={estW + 6} height={estH + 6} rx={4} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
      )}
    </g>
  );
};

// v29: 화살표 주석 컴포넌트 (v43: solid/dashed/curve, v51: curve-reverse, v52: bulge원복+그림자)
const ArrowAnnotation = ({ ann, onPointerDown, selected }) => {
  const { x, y, x2, y2, stroke = '#fbbf24', strokeWidth = 3, arrowStyle = 'solid' } = ann;
  const dx = x2 - x, dy = y2 - y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return null;
  const arrowId = `arrowhead-${ann.id}`;

  const nx = -dy / len, ny = dx / len;
  // v52: bulge 0.28로 원복 (과하지 않은 곡선)
  const bulge = len * 0.28;
  const mx = (x + x2) / 2, my = (y + y2) / 2;
  const cpx = arrowStyle === 'curve-reverse' ? mx - nx * bulge : mx + nx * bulge;
  const cpy = arrowStyle === 'curve-reverse' ? my - ny * bulge : my + ny * bulge;

  const isCurve = arrowStyle === 'curve' || arrowStyle === 'curve-reverse';
  const pathD = isCurve
    ? `M ${x} ${y} Q ${cpx} ${cpy} ${x2} ${y2}`
    : `M ${x} ${y} L ${x2} ${y2}`;

  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      <defs>
        <marker id={arrowId} markerWidth="5" markerHeight="3.5" refX="4.5" refY="1.75" orient="auto">
          <polygon points="0 0, 5 1.75, 0 3.5" fill={stroke} />
        </marker>
      </defs>
      {/* v52: 곡선일 때 바닥 그림자 직선 (공중볼 느낌) */}
      {isCurve && (
        <line
          x1={x} y1={y} x2={x2} y2={y2}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth={strokeWidth * 0.6}
          strokeLinecap="round"
          strokeDasharray="6 5"
        />
      )}
      {/* 히트 영역 */}
      <path d={pathD} stroke="transparent" strokeWidth={16} fill="none" />
      {/* 화살표 선 */}
      <path
        d={pathD}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={arrowStyle === 'dashed' ? '10 6' : 'none'}
        fill="none"
        markerEnd={`url(#${arrowId})`}
      />
      {selected && (
        <g pointerEvents="none">
          <circle cx={x} cy={y} r={5} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="2 2" />
          <circle cx={x2} cy={y2} r={5} fill="none" stroke="#fbbf24" strokeWidth="1.5" />
        </g>
      )}
    </g>
  );
};

// Step 2: linkArea annotation 렌더링 컴포넌트
// points: SVG 좌표 배열 [{ x, y }, ...]
const LinkAreaAnnotation = ({ ann, points, onPointerDown, selected }) => {
  if (!points || points.length < 3) return null;
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  const stroke = ann.stroke || '#fbbf24';
  const fill = ann.fill || ann.stroke || '#fbbf24';
  const opacity = ann.opacity ?? 0.18;
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      <path d={d} fill={fill} fillOpacity={opacity + 0.1} stroke="transparent" strokeWidth={12} />
      <path d={d} fill={fill} fillOpacity={opacity} stroke="none" />
      <path d={d} fill="none" stroke={stroke} strokeWidth={2} strokeDasharray="4 4" strokeLinejoin="round" />
      {selected && (
        <path d={d} fill="none" stroke="#fbbf24" strokeWidth={1.5} strokeDasharray="3 2" pointerEvents="none" />
      )}
    </g>
  );
};

// linkLine annotation 렌더링 컴포넌트 — fill 없이 선만 표시
const LinkLineAnnotation = ({ ann, points, onPointerDown, selected }) => {
  if (!points || points.length < 2) return null;
  const sw = ann.strokeWidth ?? 2;
  const stroke = ann.stroke || '#fbbf24';
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return (
    <g style={{ cursor: 'grab' }} onPointerDown={onPointerDown}>
      {/* 히트 영역 (넓은 투명 선) */}
      <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(sw + 10, 14)} strokeLinecap="round" strokeLinejoin="round" />
      {/* 선택 하이라이트 */}
      {selected && (
        <path d={d} fill="none" stroke="#fbbf24" strokeWidth={sw + 4} strokeLinecap="round" strokeLinejoin="round" opacity={0.45} pointerEvents="none" />
      )}
      {/* 실제 선 */}
      <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      {/* 선수 연결점 강조 */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3} fill={stroke} opacity={0.7} pointerEvents="none" />
      ))}
    </g>
  );
};

const FormationModal = ({ formationKey, teams, onConfirm, onCancel, boardOrientation = 'landscape', language = 'ko' }) => {
  const ko = language === 'ko';
  const isPortrait = boardOrientation === 'portrait';
  const [teamKey, setTeamKey] = useState('A');
  const [side, setSide] = useState(isPortrait ? 'top' : 'left');
  const formation = FORMATIONS[formationKey];

  const SIDE_OPTIONS = isPortrait ? [
    { key: 'top',         label: 'Type 1' },
    { key: 'bottom',      label: 'Type 2' },
    { key: 'top-full',    label: 'Type 3' },
    { key: 'bottom-full', label: 'Type 4' },
  ] : [
    { key: 'left',        label: 'Type 1' },
    { key: 'right',       label: 'Type 2' },
    { key: 'left-full',   label: 'Type 3' },
    { key: 'right-full',  label: 'Type 4' },
  ];

  const descMap = {'공격적 3톱':'Aggressive Front 3','클래식 밸런스':'Classic Balance','모던 점유':'Modern Possession','공격적 변형':'Attacking Variant','라인 빌드업':'Build-up Shape','극단적 공격':'Ultra Attacking'};

  return (
    <div style={modalStyles.backdrop} onPointerDown={onCancel}>
      <div style={{ ...modalStyles.modal, display:'flex', flexDirection:'column' }} onPointerDown={(e) => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <div>
            <div style={modalStyles.title}>{formation.label}</div>
            <div style={modalStyles.subtitle}>{ko ? formation.desc : (descMap[formation.desc] || formation.desc)}</div>
          </div>
          <button style={modalStyles.closeBtn} onClick={onCancel}><X size={16} /></button>
        </div>

        <div style={{ ...modalStyles.body, flex:1, overflowY:'auto', minHeight:0 }}>
          <div style={modalStyles.notice}>
            ℹ {ko
              ? <><strong>선택한 팀의 기존 선수만 새 11명으로 교체</strong>됩니다. (다른 팀 선수는 유지)</>
              : <>Only the <strong>selected team's existing players will be replaced with a new 11</strong>. Players from the other team will remain.</>
            }
          </div>

          <div style={modalStyles.fieldLabel}>{ko ? '팀 선택' : 'Team Selection'}</div>
          <div style={modalStyles.teamGrid}>
            {TEAM_KEYS.map((k) => (
              <button key={k} onClick={() => setTeamKey(k)}
                style={{ ...modalStyles.teamBtn, background: teamKey === k ? teams[k].stripe1 : 'rgba(30,41,59,0.6)', color: teamKey === k ? teams[k].text : '#cbd5e1', borderColor: teams[k].stripe1, boxShadow: teamKey === k ? `0 4px 14px ${teams[k].stripe1}66` : 'none' }}>
                <div style={{ fontSize: 18, fontWeight: 900 }}>{ko ? `팀 ${k}` : `Team ${k}`}</div>
              </button>
            ))}
          </div>

          <div style={modalStyles.fieldLabel}>{ko ? '공격 방향 / 배치 범위' : 'Attack Direction / Placement Range'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginBottom:12 }}>
            {SIDE_OPTIONS.map((opt) => (
              <button key={opt.key} onClick={() => setSide(opt.key)}
                style={{ ...modalStyles.sideBtn, flexDirection:'column', alignItems:'flex-start', gap:2, padding:'10px 12px', ...(side === opt.key ? modalStyles.sideBtnActive : {}) }}>
                <div style={{ fontWeight:800, fontSize:12 }}>{opt.label}</div>
              </button>
            ))}
          </div>

          <div style={modalStyles.fieldLabel}>{ko ? '미리보기' : 'Preview'}</div>
          <div style={{ display:'flex', justifyContent:'center', paddingBottom:12 }}>
            <FormationPreview formation={formation} team={teams[teamKey]} side={side} boardOrientation={boardOrientation} />
          </div>
        </div>

        <div style={modalStyles.footer}>
          <button style={modalStyles.cancelBtn} onClick={onCancel}>{ko ? '취소' : 'Cancel'}</button>
          <button style={{ ...modalStyles.applyBtn, background: teams[teamKey].stripe1, color: teams[teamKey].text }}
            onClick={() => onConfirm(teamKey, side)}>
            <Users size={14} /> {ko ? '11명 배치' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
};

const FormationPreview = ({ formation, team, side, boardOrientation = 'landscape' }) => {
  const isPortrait = boardOrientation === 'portrait';
  const previewW = isPortrait ? 160 : 280;
  const previewH = isPortrait ? 220 : 180;

  const getXY = (pos) => {
    let localX, localY;
    if (isPortrait) {
      const depth = pos.x, width = pos.y;
      if (side === 'top')         { localX = width * previewW; localY = depth * (previewH / 2); }
      else if (side === 'bottom') { localX = width * previewW; localY = previewH - depth * (previewH / 2); }
      else if (side === 'top-full')    { localX = width * previewW; localY = depth * previewH; }
      else                        { localX = width * previewW; localY = previewH - depth * previewH; }
    } else {
      if (side === 'left')        { localX = pos.x * (previewW / 2); localY = pos.y * previewH; }
      else if (side === 'right')  { localX = previewW - pos.x * (previewW / 2); localY = pos.y * previewH; }
      else if (side === 'left-full') { localX = pos.x * previewW; localY = pos.y * previewH; }
      else                        { localX = previewW - pos.x * previewW; localY = pos.y * previewH; }
    }
    return { x: localX, y: localY };
  };

  const isFullSide = side === 'left-full' || side === 'right-full' || side === 'top-full' || side === 'bottom-full';

  return (
    <svg width={previewW} height={previewH} style={{ background: '#2f8f4e', borderRadius: 8, display: 'block' }}>
      <rect x={2} y={2} width={previewW - 4} height={previewH - 4} fill="none" stroke="#fff" strokeWidth="1" opacity="0.6" />
      {/* 하프라인 */}
      {isPortrait ? (
        <line x1={2} y1={previewH / 2} x2={previewW - 2} y2={previewH / 2}
          stroke="#fff" strokeWidth="1" opacity="0.6"
          strokeDasharray={isFullSide ? '4 3' : 'none'} />
      ) : (
        <line x1={previewW / 2} y1={2} x2={previewW / 2} y2={previewH - 2}
          stroke="#fff" strokeWidth="1" opacity="0.6"
          strokeDasharray={isFullSide ? '4 3' : 'none'} />
      )}
      <circle cx={previewW / 2} cy={previewH / 2} r={isPortrait ? 20 : 18} fill="none" stroke="#fff" strokeWidth="1" opacity="0.6" />
      {isFullSide && (
        <text x={previewW / 2} y={previewH - 6} textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.7)" fontWeight="600">
          ─ ─ 하프라인 (참고용)
        </text>
      )}
      {formation.positions.map((pos, i) => {
        const { x, y } = getXY(pos);
        const isGK = i === 0;
        const fillColor = isGK ? (team.gkStripe1 || '#f97316') : team.stripe1;
        const strokeColor = isGK ? (team.gkStripe2 || '#fed7aa') : team.stripe2;
        const textColor = isGK ? (team.gkText || '#111827') : team.text;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={9} fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="900" fill={textColor}>
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ---------- 메인 ----------



// ── v203: 사이드바 아코디언 섹션 ──────────────────────
const SidebarAccordion = ({ title, defaultOpen = false, children }) => {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div style={{ marginBottom: 0 }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          cursor: 'pointer', padding: '7px 4px 7px 0',
          userSelect: 'none',
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1 }}>
          {title}
        </span>
        <span style={{ fontSize: 14, color: '#64748b', transition: 'transform 0.2s', display: 'inline-block', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', padding: '0 4px' }}>▾</span>
      </div>
      {open && <div>{children}</div>}
    </div>
  );
};

export default function SoccerTacticsApp() {
  // v11: 상단 탭
  const [activeTab, setActiveTab] = useState('tactics'); // 'tactics' | 'squad' | 'library' | 'physical'
  const [language, setLanguage] = useState('ko');
  const LANG_TEXT = {
    ko: {
      // 탭
      tactics:'전술·훈련', physical:'피지컬', squad:'선수단', library:'라이브러리', langBtn:'한국어',
      // 상단 버튼
      save:'저장', load:'불러오기', undo:'되돌리기', clearBoard:'보드판 전체 삭제', libSave:'라이브러리에 저장',
      // 컷/애니메이션
      cutMgmt:'컷 관리', addCut:'컷 추가', animation:'애니메이션', play:'재생', resume:'재개', pause:'일시정지', dupCut:'복제',
      // 방향
      landscape:'가로', portrait:'세로',
      // 섹션 제목
      sectionFormation:'포메이션 프리셋', sectionPlayerDisplay:'선수 표시', sectionPlayerSize:'선수 크기',
      sectionTeamUniform:'팀 유니폼', sectionAdd:'추가', sectionAnnotation:'주석 도구', sectionSelect:'선택 편집', sectionBg:'배경',
      // 도구 라벨
      toolSelect:'선택', toolRect:'사각', toolEllipse:'원', toolPen:'펜', toolText:'텍스트', toolArrow:'화살표', toolLinkArea:'링크 영역', toolLinkLine:'링크 선',
      // 화살표
      arrowStyle:'화살표 스타일', arrowSolid:'직선', arrowDashed:'점선', arrowCurveL:'곡선(좌)', arrowCurveR:'곡선(우)',
      // 선택 편집
      noObjectSelected:'오브젝트나 주석을 선택하세요', fieldTeam:'필드', fieldNumber:'등번호', fieldName:'이름', fieldPosition:'포지션',
      fieldColor:'색상', fieldSize:'크기', fieldOpacity:'불투명도', fieldRotation:'회전', fieldContent:'내용',
      // 삭제
      deleteSelected:'선택 삭제', delPlayer:'이 컷부터 선수 삭제', delBall:'이 컷부터 공 삭제', delCone:'이 컷부터 콘 삭제',
      delHurdle:'이 컷부터 허들 삭제', delGoal:'이 컷부터 골대 삭제', delLadder:'이 컷부터 래더 삭제', delPole:'이 컷부터 폴 삭제', annDeleteFrom:'이 컷부터 주석 삭제',
      // 선수 표시
      displayUniform:'유니폼', displayDisc:'바둑돌',
      // 추가 버튼
      addPlayer:'+ 선수', addBall:'+ 공', addCone:'+ 콘', addHurdle:'+ 허들', addGoal:'+ 미니골대', addLadder:'+ 래더', addPole:'+ 폴', addEquipHint:'추가',
      // 팀 유니폼
      teamField:'필드', teamGK:'GK', colorStr1:'줄1', colorStr2:'줄2', colorText:'글자',
      // 배경
      bgDefault:'기본 배경', bgTactical:'전술 배경',
      // 힌트
      hintSelect:'클릭해 선택 · 사각/원은 꼭지점 드래그로 크기 조절', hintRect:'드래그하여 사각형 그리기', hintEllipse:'드래그하여 원 그리기', hintPen:'드래그하여 자유롭게 선 그리기', hintText:'캔버스를 클릭해 텍스트 입력',
      linkAreaStart:'첫 번째 선수를 클릭하세요', linkLineStart:'첫 번째 선수를 클릭하세요', linkLineCloseTip:'첫 번째 선수를 다시 클릭하면 닫힌 선도 만들 수 있습니다', linkLineCreate:'링크선 생성',
      cancel:'취소', shortcuts:'단축키', allOff:'모두 끄기', pathColor:'경로 색',
      // 종류 라벨
      kindRect:'사각 구역', kindEllipse:'원형 구역', kindPen:'자유 드로잉', kindText:'텍스트', kindArrow:'화살표', kindLinkArea:'링크영역', kindLinkLine:'링크선',
      // 포메이션
      formationTeam:'팀', formationSide:'진영', formationApply:'배치', formationCancel:'취소',
      // 기타
      strokeWidthLabel:'선 굵기', formationAutoPlace11:'11명 자동 배치', formationCancel:'취소',
    },
    en: {
      tactics:'Tactics', physical:'Physical', squad:'Squad', library:'Library', langBtn:'English',
      save:'Save', load:'Load', undo:'Undo', clearBoard:'Clear Board', libSave:'Save to Library',
      cutMgmt:'Cuts', addCut:'Add Cut', animation:'Animation', play:'Play', resume:'Resume', pause:'Pause', dupCut:'Duplicate',
      landscape:'Landscape', portrait:'Portrait',
      sectionFormation:'Formation', sectionPlayerDisplay:'Player Display', sectionPlayerSize:'Player Size',
      sectionTeamUniform:'Team Uniform', sectionAdd:'Add', sectionAnnotation:'Annotation Tools', sectionSelect:'Edit Selection', sectionBg:'Background',
      toolSelect:'Select', toolRect:'Rect', toolEllipse:'Circle', toolPen:'Pen', toolText:'Text', toolArrow:'Arrow', toolLinkArea:'Link Area', toolLinkLine:'Link Line',
      arrowStyle:'Arrow Style', arrowSolid:'Solid', arrowDashed:'Dashed', arrowCurveL:'Curve L', arrowCurveR:'Curve R',
      noObjectSelected:'Select an object or annotation', fieldTeam:'Team', fieldNumber:'No.', fieldName:'Name', fieldPosition:'Position',
      fieldColor:'Color', fieldSize:'Size', fieldOpacity:'Opacity', fieldRotation:'Rotation', fieldContent:'Content',
      deleteSelected:'Delete', delPlayer:'Delete player from this cut', delBall:'Delete ball from this cut', delCone:'Delete cone from this cut',
      delHurdle:'Delete hurdle from this cut', delGoal:'Delete goal from this cut', delLadder:'Delete ladder from this cut', delPole:'Delete pole from this cut', annDeleteFrom:'Delete annotation from this cut',
      displayUniform:'Uniform', displayDisc:'Disc',
      addPlayer:'+ Player', addBall:'+ Ball', addCone:'+ Cone', addHurdle:'+ Hurdle', addGoal:'+ Goal', addLadder:'+ Ladder', addPole:'+ Pole', addEquipHint:'Add',
      teamField:'Field', teamGK:'GK', colorStr1:'Stripe 1', colorStr2:'Stripe 2', colorText:'Text',
      bgDefault:'Default', bgTactical:'Tactical',
      hintSelect:'Click to select · Drag corners to resize', hintRect:'Drag to draw a rectangle', hintEllipse:'Drag to draw a circle', hintPen:'Drag to draw freehand', hintText:'Click canvas to enter text',
      linkAreaStart:'Click the first player', linkLineStart:'Click the first player', linkLineCloseTip:'Click the first player again to close the line', linkLineCreate:'Create Link',
      cancel:'Cancel', shortcuts:'Shortcuts', allOff:'Clear all', pathColor:'Path color',
      kindRect:'Rect Zone', kindEllipse:'Circle Zone', kindPen:'Freehand', kindText:'Text', kindArrow:'Arrow', kindLinkArea:'Link Area', kindLinkLine:'Link Line',
      formationTeam:'Team', formationSide:'Side', formationApply:'Apply', formationCancel:'Cancel',
      strokeWidthLabel:'Stroke', formationAutoPlace11:'Auto-place 11 players', formationCancel:'Cancel',
    },
    es: {
      tactics:'Tácticas', physical:'Físico', squad:'Plantilla', library:'Biblioteca', langBtn:'Español',
      save:'Guardar', load:'Cargar', undo:'Deshacer', clearBoard:'Limpiar tablero', libSave:'Guardar en biblioteca',
      cutMgmt:'Cortes', addCut:'Añadir corte', animation:'Animación', play:'Reproducir', resume:'Reanudar', pause:'Pausar', dupCut:'Duplicar',
      landscape:'Horizontal', portrait:'Vertical',
      sectionFormation:'Formación', sectionPlayerDisplay:'Vista jugador', sectionPlayerSize:'Tamaño', sectionTeamUniform:'Uniforme', sectionAdd:'Añadir', sectionAnnotation:'Herramientas', sectionSelect:'Editar selección', sectionBg:'Fondo',
      toolSelect:'Sel.', toolRect:'Rect.', toolEllipse:'Círculo', toolPen:'Lápiz', toolText:'Texto', toolArrow:'Flecha', toolLinkArea:'Zona', toolLinkLine:'Línea',
      arrowStyle:'Estilo flecha', arrowSolid:'Sólida', arrowDashed:'Discontinua', arrowCurveL:'Curva I', arrowCurveR:'Curva D',
      noObjectSelected:'Selecciona un objeto', fieldTeam:'Equipo', fieldNumber:'Nº', fieldName:'Nombre', fieldPosition:'Posición',
      fieldColor:'Color', fieldSize:'Tamaño', fieldOpacity:'Opacidad', fieldRotation:'Rotación', fieldContent:'Contenido',
      deleteSelected:'Eliminar', delPlayer:'Eliminar jugador desde este corte', delBall:'Eliminar balón desde este corte', delCone:'Eliminar cono desde este corte',
      delHurdle:'Eliminar valla desde este corte', delGoal:'Eliminar portería desde este corte', delLadder:'Eliminar escalera desde este corte', delPole:'Eliminar pica desde este corte', annDeleteFrom:'Eliminar anotación desde este corte',
      displayUniform:'Uniforme', displayDisc:'Ficha',
      addPlayer:'+ Jugador', addBall:'+ Balón', addCone:'+ Cono', addHurdle:'+ Valla', addGoal:'+ Portería', addLadder:'+ Escalera', addPole:'+ Pica', addEquipHint:'Añadir',
      teamField:'Campo', teamGK:'Portero', colorStr1:'Franja 1', colorStr2:'Franja 2', colorText:'Texto',
      bgDefault:'Predeterminado', bgTactical:'Táctico',
      hintSelect:'Clic para seleccionar · Arrastra esquinas para redimensionar', hintRect:'Arrastra para dibujar rectángulo', hintEllipse:'Arrastra para dibujar círculo', hintPen:'Arrastra para dibujar libremente', hintText:'Clic en el lienzo para escribir',
      linkAreaStart:'Haz clic en el primer jugador', linkLineStart:'Haz clic en el primer jugador', linkLineCloseTip:'Haz clic en el primer jugador para cerrar la línea', linkLineCreate:'Crear línea',
      cancel:'Cancelar', shortcuts:'Atajos', allOff:'Limpiar todo', pathColor:'Color de ruta',
      kindRect:'Zona rect.', kindEllipse:'Zona circular', kindPen:'Dibujo libre', kindText:'Texto', kindArrow:'Flecha', kindLinkArea:'Zona vinculada', kindLinkLine:'Línea vinculada',
      formationTeam:'Equipo', formationSide:'Lado', formationApply:'Aplicar', formationCancel:'Cancelar',
      strokeWidthLabel:'Grosor', formationAutoPlace11:'Colocar 11 jugadores', formationCancel:'Cancelar',
    },
    ja: {
      tactics:'戦術', physical:'フィジカル', squad:'選手団', library:'ライブラリ', langBtn:'日本語',
      save:'保存', load:'読込', undo:'元に戻す', clearBoard:'ボード全消去', libSave:'ライブラリへ保存',
      cutMgmt:'カット', addCut:'カット追加', animation:'アニメーション', play:'再生', resume:'再開', pause:'一時停止', dupCut:'複製',
      landscape:'横', portrait:'縦',
      sectionFormation:'フォーメーション', sectionPlayerDisplay:'選手表示', sectionPlayerSize:'選手サイズ', sectionTeamUniform:'ユニフォーム', sectionAdd:'追加', sectionAnnotation:'注釈ツール', sectionSelect:'選択編集', sectionBg:'背景',
      toolSelect:'選択', toolRect:'四角', toolEllipse:'円', toolPen:'ペン', toolText:'テキスト', toolArrow:'矢印', toolLinkArea:'リンクエリア', toolLinkLine:'リンクライン',
      arrowStyle:'矢印スタイル', arrowSolid:'実線', arrowDashed:'点線', arrowCurveL:'曲線(左)', arrowCurveR:'曲線(右)',
      noObjectSelected:'オブジェクトまたは注釈を選択', fieldTeam:'チーム', fieldNumber:'番号', fieldName:'名前', fieldPosition:'ポジション',
      fieldColor:'カラー', fieldSize:'サイズ', fieldOpacity:'不透明度', fieldRotation:'回転', fieldContent:'内容',
      deleteSelected:'削除', delPlayer:'このカットから選手削除', delBall:'このカットからボール削除', delCone:'このカットからコーン削除',
      delHurdle:'このカットからハードル削除', delGoal:'このカットからゴール削除', delLadder:'このカットからラダー削除', delPole:'このカットからポール削除', annDeleteFrom:'このカットから注釈削除',
      displayUniform:'ユニフォーム', displayDisc:'ディスク',
      addPlayer:'+ 選手', addBall:'+ ボール', addCone:'+ コーン', addHurdle:'+ ハードル', addGoal:'+ ゴール', addLadder:'+ ラダー', addPole:'+ ポール', addEquipHint:'追加',
      teamField:'フィールド', teamGK:'GK', colorStr1:'ライン1', colorStr2:'ライン2', colorText:'文字',
      bgDefault:'標準背景', bgTactical:'戦術背景',
      hintSelect:'クリックして選択・四角/円は角をドラッグしてサイズ調整', hintRect:'ドラッグして四角形を描画', hintEllipse:'ドラッグして円を描画', hintPen:'ドラッグして自由に描画', hintText:'キャンバスをクリックしてテキスト入力',
      linkAreaStart:'最初の選手をクリック', linkLineStart:'最初の選手をクリック', linkLineCloseTip:'最初の選手を再クリックで閉じた線を作成', linkLineCreate:'リンク作成',
      cancel:'キャンセル', shortcuts:'ショートカット', allOff:'全て消去', pathColor:'パス色',
      kindRect:'四角エリア', kindEllipse:'円エリア', kindPen:'フリーハンド', kindText:'テキスト', kindArrow:'矢印', kindLinkArea:'リンクエリア', kindLinkLine:'リンクライン',
      formationTeam:'チーム', formationSide:'サイド', formationApply:'配置', formationCancel:'キャンセル',
      strokeWidthLabel:'線幅', formationAutoPlace11:'11人を自動配置', formationCancel:'キャンセル',
    },
  };
  const t = LANG_TEXT[language] || LANG_TEXT.ko;

  // v11: 팀 기본 정보 (FM 감성)
  const [teamInfo, setTeamInfo] = useState({
    name: 'FC 오늘도축구',
    season: '2026 Season',
  });

  // v12: 능력치 항목 정의 (팀 공통, 코치가 편집 가능)
  const [attributeDefs, setAttributeDefs] = useState(DEFAULT_ATTRIBUTES);

  // v14: 라이브러리 (저장된 전술 카드)
  const [libraryTactics, setLibraryTactics] = useState([]);
  // v31: 훈련 드릴 라이브러리
  const [libraryDrills, setLibraryDrills] = useState([]);
  // v33: 피지컬 테스트 state
  // physicalTests: 테스트 항목 목록 (기본 5개 + 커스텀)
  // physicalRecords: { [testId]: { [sessionId]: rows[] } }
  const [physicalTests, setPhysicalTests] = useState(DEFAULT_PHYSICAL_TESTS);
  const [physicalRecords, setPhysicalRecords] = useState({});
  // v36: 테스트별 보드 데이터 자동 저장 { [testId]: { cuts, currentCut } }
  const [physicalBoardData, setPhysicalBoardData] = useState({});
  const [saveTacticModal, setSaveTacticModal] = useState(false);
  // v17: 보드판 전체 삭제 확인 모달
  const [clearBoardConfirm, setClearBoardConfirm] = useState(false);

  // v15: 훈련 탭 전용 state (전술과 독립적)
  const [squad, setSquad] = useState([]);
  const [teams, setTeams] = useState(DEFAULT_TEAMS);
  const [bgColor, setBgColor] = useState('#2f8f4e');
  const [bgMode, setBgMode] = useState('default');
  const [markerStyle, setMarkerStyle] = useState('uniform'); // 'uniform' | 'disc'
  const [defaultBallColor, setDefaultBallColor] = useState('#ffffff');
  const [defaultConeColor, setDefaultConeColor] = useState('#f97316');
  const [defaultHurdleColor, setDefaultHurdleColor] = useState('#eab308');
  const [defaultGoalColor, setDefaultGoalColor] = useState('#ffffff');
  // v38: 래더/폴 기본 색상
  const [defaultLadderColor, setDefaultLadderColor] = useState('#eab308');
  const [defaultPoleColor, setDefaultPoleColor] = useState('#eab308');
  const [playerScale, setPlayerScale] = useState(0.5);
  const [expandedTeamKey, setExpandedTeamKey] = useState('A');
  const [customPlayerColors, setCustomPlayerColors] = useState({ stripe1: '#e11d48', stripe2: '#ffffff', text: '#111827' });
  const [viewMode, setViewMode] = useState('2.5d');
  const [cuts, setCuts] = useState(() => [createEmptyCut()]);
  const [currentCut, setCurrentCut] = useState(0);
  // v44: 보드 방향 ('landscape'=가로, 'portrait'=세로)
  const [boardOrientation, setBoardOrientation] = useState('landscape');
  // 방향 선택 모달 표시 여부 (보드가 완전히 비어있을 때만)
  const [showOrientationModal, setShowOrientationModal] = useState(false);

  // v47: 방향별 필드 크기 (독립 좌표계)
  const FW = boardOrientation === 'portrait' ? 420 : FIELD_W;
  const FH = boardOrientation === 'portrait' ? 560 : FIELD_H;

  // v31: 전술/훈련 통합 — activeCuts = cuts, 훈련 전용 state 제거
  const activeCuts = cuts;
  const setActiveCuts = setCuts;
  const activeCurrentCut = currentCut;
  const setActiveCurrentCut = setCurrentCut;

  // v47: 독립 좌표계 — 변환 헬퍼 불필요
  const isBoardEmpty = () => {
    return cuts.every(cut =>
      Object.keys(cut.players||{}).length === 0 &&
      Object.keys(cut.balls||{}).length === 0 &&
      Object.keys(cut.cones||{}).length === 0 &&
      Object.keys(cut.hurdles||{}).length === 0 &&
      Object.keys(cut.goals||{}).length === 0 &&
      Object.keys(cut.annotations||{}).length === 0 &&
      Object.keys(cut.ladders||{}).length === 0 &&
      Object.keys(cut.poles||{}).length === 0
    );
  };

  const handleOrientationChange = (orientation) => {
    setBoardOrientation(orientation);
    setShowOrientationModal(false);
  };
  const [selected, setSelected] = useState(null);
  // v54: 마지막으로 클릭한 오브젝트 — 선택 해제 후에도 맨 앞 유지
  const [lastFront, setLastFront] = useState(null); // { type, id }
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.25);
  const clampedSpeed = Math.min(speed, 0.5);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef(null);
  // 재생 중이거나 일시정지 상태(중간값)면 progress 기반 렌더링 사용
  const isAnimationPreview = playing || (progress > 0 && progress < activeCuts.length - 1);
  const [tool, setTool] = useState('select');
  const [annColor, setAnnColor] = useState('#fbbf24');
  const [annStrokeWidth, setAnnStrokeWidth] = useState(2); // 기본 굵기
  const [linkAreaDraft, setLinkAreaDraft] = useState(null); // { playerIds: [] }
  const [linkLineDraft, setLinkLineDraft] = useState(null); // { playerIds: [] }
  // v43: 화살표 스타일 (solid=직선, dashed=점선, curve=곡선)
  const [arrowStyle, setArrowStyle] = useState('solid');
  const [drawing, setDrawing] = useState(null);
  const [textEditor, setTextEditor] = useState(null);
  const svgRef = useRef(null);

  const [history, setHistory] = useState([]);
  const skipHistoryRef = useRef(false);

  // v6 개선 1: 경로 표시 토글 세트. key = `${type}:${id}` (e.g. 'player:abc123')
  // 이 세트에 들어있는 오브젝트만 흰색 점선 경로와 노란 화살표가 표시됨
  const [pathVisible, setPathVisible] = useState(new Set());
  const togglePathVisible = useCallback((type, id) => {
    setPathVisible((prev) => {
      const key = `${type}:${id}`;
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // 포메이션 모달 상태
  const [formationModal, setFormationModal] = useState(null);

  // v10: 저장/불러오기
  const fileInputRef = useRef(null);
  const [loadConfirm, setLoadConfirm] = useState(null); // { name, data } or null
  const [toast, setToast] = useState(null); // { type, message }

  // 토스트 자동 사라짐
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]); // 'key' or null

  const pushHistory = useCallback((snapshot) => {
    setHistory((h) => {
      const next = [...h, snapshot];
      if (next.length > HISTORY_LIMIT) next.shift();
      return next;
    });
  }, []);

  const getSnapshot = useCallback(() => ({
    cuts: JSON.parse(JSON.stringify(activeCuts)),
    currentCut: activeCurrentCut,
    teams: JSON.parse(JSON.stringify(teams)),
    bgColor,
    bgMode,
    selected,
  }), [activeCuts, activeCurrentCut, teams, bgColor, bgMode, selected]);

  const withHistory = useCallback((fn) => {
    if (skipHistoryRef.current) { fn(); return; }
    pushHistory(getSnapshot());
    fn();
  }, [pushHistory, getSnapshot]);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      skipHistoryRef.current = true;
      setActiveCuts(prev.cuts);
      setActiveCurrentCut(prev.currentCut);
      setTeams(prev.teams);
      setBgColor(prev.bgColor);
      if (prev.bgMode !== undefined) setBgMode(prev.bgMode);
      setSelected(prev.selected);
      setPlaying(false);
      setDrawing(null);
      setTextEditor(null);
      setTimeout(() => { skipHistoryRef.current = false; }, 0);
      return h.slice(0, -1);
    });
  }, [setActiveCuts, setActiveCurrentCut]);

  // ---------- v10: 저장 (다운로드) ----------
  // v181: Physical 상세 화면 dirty 상태를 탭 전환 guard에서 참조하기 위한 ref
  const physicalDirtyRef = useRef(false);
  // v182: 탭 전환 dirty confirm용 pendingTab state
  const [pendingTab, setPendingTab] = React.useState(null);
  // v207: Animation 섹션 재생조건 문구 번역 (Need 2+ cuts to play)
// v206: 전광판 브랜드 텍스트 TACTIX PRO→WEPRO
// v205: accordion divider 강화 (1px 0.06→2px 0.10)
// v204: accordion chevron 14px 확대, Annotation & Edit 제목 수정
// v203: 좌측 사이드바 아코디언 (SidebarAccordion, 6섹션 접기/펼치기, 단축키 제거)
// v202: 좌측 사이드바 섹션 divider 6곳 추가 (rgba(255,255,255,0.06), marginTop:14)
// v201: Save Lib 모달 19개 문자열 번역 (제목/타입/이름/카테고리/저장내용/버튼)
// v200: toolIndicator badge 번역 (t.toolRect/Ellipse/Pen/Text/Arrow/LinkArea/LinkLine)
// v199: Annotation Tool 설명 영역 번역 (링크선/투명도/연결됨/주석유지)
// v198: FormationModal Preview 중앙정렬+잘림수정, Type1~4 단순화, sub텍스트 제거
// v197: canvasHeader 영어 wording 개선 (Present→Present Mode, Save→Save Lib)
// v196: canvasHeader 버튼 축소 (패딩/폰트 축약), footer 팁+카운트 제거
// v195: FormationModal 번역+버튼 복구 (body flex:1 scroll, footer 항상 표시, 15개 문자열 영어화)
// v194: Annotation Tools 버튼 label 하드코딩→t.toolXxx 교체 (실제 번역 연결)
// v193: Tactics 좌측 메뉴 추가 번역 (장비힌트/배경버튼/단축키)
// v192: FormationModal language prop 추가 (runtime 오류 수정)
// v191: Tactics 좌측 메뉴 번역 (되돌리기/컷힌트/속도/포메이션desc)
// v190: Tactics 상단 컨트롤 번역 (컷/발표모드/가로/세로/라이브러리에저장)
// v189: 상단 저장/불러오기 버튼 t.save/t.load 적용, 기본 시즌값 영어화
// v188: 언어 드롭다운 ja/es 옵션 제거 (데이터는 보존)
// v187: Squad 메모 textarea 높이 수정 (rows 2→5, minHeight 100, lineHeight 1.6, overflowY auto)
// v186: Squad 선수 상세 모달 스크롤 수정 (modal maxHeight 90vh + flex column, body flex:1 + overflowY auto)
// v185: 발표 모드 레이아웃 수정 (canvasWrap fullscreen, canvasHeader 숨김, SVG viewport fit)
// v184: BoardSVGContent 공통 렌더 컴포넌트 분리 (발표/편집 동일 렌더링)
// v183: 발표 모드
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  // ---------- v179: 자동저장 상수 ----------
  const AUTOSAVE_KEY = 'tacticspro-autosave-v1';
  const isRestoringRef = useRef(false); // 복원 중 재저장 방지 플래그

  // ---------- v179: 저장 payload 생성 helper ----------
  const buildStatePayload = useCallback(() => ({
    app: 'TacticsPro',
    version: FILE_FORMAT_VERSION,
    savedAt: new Date().toISOString(),
    state: {
      cuts,
      teams,
      bgColor,
      bgMode,
      defaultBallColor,
      defaultConeColor,
      defaultHurdleColor,
      defaultGoalColor,
      teamInfo,
      squad,
      attributeDefs,
      libraryTactics,
      libraryDrills,
      playerScale,
      boardOrientation,
      markerStyle,
      defaultLadderColor,
      defaultPoleColor,
      customPlayerColors,
      physicalTests,
      physicalRecords,
      physicalBoardData,
    },
  }), [cuts, teams, bgColor, bgMode, defaultBallColor, defaultConeColor, defaultHurdleColor, defaultGoalColor, teamInfo, squad, attributeDefs, libraryTactics, libraryDrills, playerScale, boardOrientation, markerStyle, defaultLadderColor, defaultPoleColor, customPlayerColors, physicalTests, physicalRecords, physicalBoardData]);

  // ---------- v10: 저장 ----------
  const handleSave = useCallback(() => {
    const payload = buildStatePayload();
    try {
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
      const filename = `tactics_${stamp}.json`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setToast({ type: 'success', message: `저장 완료: ${filename}` });
    } catch (err) {
      setToast({ type: 'error', message: `저장 실패: ${err.message}` });
    }
  }, [buildStatePayload]);

  // ---------- v10: 불러오기 (파일 선택) ----------
  const handleLoadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((evt) => {
    const file = evt.target.files?.[0];
    // 같은 파일 재선택 허용하려면 value 초기화
    evt.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        const parsed = JSON.parse(text);
        // 형식 검증
        if (!parsed || parsed.app !== 'TacticsPro' || !parsed.state || !Array.isArray(parsed.state.cuts)) {
          throw new Error('파일 형식이 올바르지 않습니다');
        }
        if (parsed.version > FILE_FORMAT_VERSION) {
          throw new Error('이 파일은 더 최신 버전에서 저장된 파일입니다');
        }
        // 확인 다이얼로그 오픈
        setLoadConfirm({ name: file.name, data: parsed });
      } catch (err) {
        setToast({ type: 'error', message: `불러오기 실패: ${err.message}` });
      }
    };
    reader.onerror = () => {
      setToast({ type: 'error', message: '파일 읽기 실패' });
    };
    reader.readAsText(file);
  }, []);

  const applyLoadedData = useCallback(() => {
    if (!loadConfirm) return;
    const { data, name } = loadConfirm;
    try {
      const s = data.state;
      // 컷 구조 정규화 (예전 버전 파일 대비 기본 필드 보장)
      const normalizedCuts = s.cuts.map((c) => ({
        players: c.players || {},
        balls: c.balls || {},
        cones: c.cones || {},
        hurdles: c.hurdles || {},
        goals: c.goals || {},
        annotations: c.annotations || {},
        ladders: c.ladders || {},
        poles: c.poles || {},
        movementPaths: c.movementPaths || { players: {} },
      }));
      // 히스토리에 현재 상태 push (덮어쓰기 전 백업)
      pushHistory(getSnapshot());
      skipHistoryRef.current = true;
      setCuts(normalizedCuts);   // 전술 불러오기는 항상 전술 state로
      setCurrentCut(0);
      setActiveTab('tactics');   // 불러온 후 전술 탭으로 자동 전환
      if (s.teams) setTeams(s.teams);
      if (s.bgColor) setBgColor(s.bgColor);
      if (s.bgMode) setBgMode(s.bgMode);
      if (s.defaultBallColor) setDefaultBallColor(s.defaultBallColor);
      if (s.defaultConeColor) setDefaultConeColor(s.defaultConeColor);
      if (s.defaultHurdleColor) setDefaultHurdleColor(s.defaultHurdleColor);
      if (s.defaultGoalColor) setDefaultGoalColor(s.defaultGoalColor);
      // v11: 스쿼드/팀 정보 복원
      if (s.teamInfo) setTeamInfo(s.teamInfo);
      if (Array.isArray(s.squad)) setSquad(s.squad);
      // v12: 능력치 정의 복원 (없으면 기본값)
      if (Array.isArray(s.attributeDefs) && s.attributeDefs.length > 0) {
        setAttributeDefs(s.attributeDefs);
      }
      // v14: 라이브러리 복원
      if (Array.isArray(s.libraryTactics)) setLibraryTactics(s.libraryTactics);
      // v31: 훈련 드릴 복원 (기존 파일엔 없거나 [] 일 수 있음)
      if (Array.isArray(s.libraryDrills) && s.libraryDrills.length > 0) setLibraryDrills(s.libraryDrills);
      // v18: 선수 크기 복원
      if (typeof s.playerScale === 'number') setPlayerScale(s.playerScale);
      // v44: 보드 방향 복원
      if (s.boardOrientation === 'portrait' || s.boardOrientation === 'landscape') setBoardOrientation(s.boardOrientation);
      // v178: 누락 state 복원 (없으면 기존값 유지 — 이전 파일 호환)
      if (s.markerStyle) setMarkerStyle(s.markerStyle);
      if (s.defaultLadderColor) setDefaultLadderColor(s.defaultLadderColor);
      if (s.defaultPoleColor) setDefaultPoleColor(s.defaultPoleColor);
      if (s.customPlayerColors && typeof s.customPlayerColors === 'object') setCustomPlayerColors(s.customPlayerColors);
      if (Array.isArray(s.physicalTests) && s.physicalTests.length > 0) setPhysicalTests(s.physicalTests);
      if (s.physicalRecords && typeof s.physicalRecords === 'object') setPhysicalRecords(s.physicalRecords);
      if (s.physicalBoardData && typeof s.physicalBoardData === 'object') setPhysicalBoardData(s.physicalBoardData);
      setSelected(null);
      setPlaying(false);
      setDrawing(null);
      setTextEditor(null);
      setPathVisible(new Set());
      setTimeout(() => { skipHistoryRef.current = false; }, 0);
      setLoadConfirm(null);
      setToast({ type: 'success', message: `불러오기 완료: ${name}` });
    } catch (err) {
      setLoadConfirm(null);
      setToast({ type: 'error', message: `적용 실패: ${err.message}` });
    }
  }, [loadConfirm, pushHistory, getSnapshot, setPhysicalTests, setPhysicalRecords, setPhysicalBoardData]);

  // ---------- v179: 앱 마운트 시 자동저장 데이터 복원 ----------
  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const s = data?.state;
      if (!s || !Array.isArray(s.cuts)) return;
      isRestoringRef.current = true;
      const normalizedCuts = s.cuts.map((c) => ({
        players: c.players || {},
        balls: c.balls || {},
        cones: c.cones || {},
        hurdles: c.hurdles || {},
        goals: c.goals || {},
        annotations: c.annotations || {},
        ladders: c.ladders || {},
        poles: c.poles || {},
        movementPaths: c.movementPaths || { players: {} },
      }));
      setCuts(normalizedCuts);
      setCurrentCut(0);
      if (s.teams) setTeams(s.teams);
      if (s.bgColor) setBgColor(s.bgColor);
      if (s.bgMode) setBgMode(s.bgMode);
      if (s.defaultBallColor) setDefaultBallColor(s.defaultBallColor);
      if (s.defaultConeColor) setDefaultConeColor(s.defaultConeColor);
      if (s.defaultHurdleColor) setDefaultHurdleColor(s.defaultHurdleColor);
      if (s.defaultGoalColor) setDefaultGoalColor(s.defaultGoalColor);
      if (s.teamInfo) setTeamInfo(s.teamInfo);
      if (Array.isArray(s.squad)) setSquad(s.squad);
      if (Array.isArray(s.attributeDefs) && s.attributeDefs.length > 0) setAttributeDefs(s.attributeDefs);
      if (Array.isArray(s.libraryTactics)) setLibraryTactics(s.libraryTactics);
      if (Array.isArray(s.libraryDrills) && s.libraryDrills.length > 0) setLibraryDrills(s.libraryDrills);
      if (typeof s.playerScale === 'number') setPlayerScale(s.playerScale);
      if (s.boardOrientation === 'portrait' || s.boardOrientation === 'landscape') setBoardOrientation(s.boardOrientation);
      if (s.markerStyle) setMarkerStyle(s.markerStyle);
      if (s.defaultLadderColor) setDefaultLadderColor(s.defaultLadderColor);
      if (s.defaultPoleColor) setDefaultPoleColor(s.defaultPoleColor);
      if (s.customPlayerColors && typeof s.customPlayerColors === 'object') setCustomPlayerColors(s.customPlayerColors);
      if (Array.isArray(s.physicalTests) && s.physicalTests.length > 0) setPhysicalTests(s.physicalTests);
      if (s.physicalRecords && typeof s.physicalRecords === 'object') setPhysicalRecords(s.physicalRecords);
      if (s.physicalBoardData && typeof s.physicalBoardData === 'object') setPhysicalBoardData(s.physicalBoardData);
      setTimeout(() => { isRestoringRef.current = false; }, 200);
    } catch (_) {
      isRestoringRef.current = false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- v179: state 변경 시 자동저장 (debounce 2초) ----------
  useEffect(() => {
    if (isRestoringRef.current) return;
    const timer = setTimeout(() => {
      try {
        const payload = buildStatePayload();
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      } catch (_) {
        // localStorage 저장 실패 무시
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [buildStatePayload]);

  // v31: 현재 보드를 라이브러리에 저장 (전술 or 드릴은 meta.type으로 구분)
  const saveTacticToLibrary = useCallback((meta) => {
    const id = Math.random().toString(36).slice(2, 12);
    const isDrill = meta.type === 'drill';
    const entry = {
      id,
      type: isDrill ? 'drill' : 'tactic',
      name: meta.name || '제목 없음',
      category: meta.category || 'other',
      savedAt: new Date().toISOString(),
      snapshot: {
        cuts: JSON.parse(JSON.stringify(activeCuts)),
        teams: JSON.parse(JSON.stringify(teams)),
        bgColor,
        bgMode,
        defaultBallColor,
        defaultConeColor,
        defaultHurdleColor,
        defaultGoalColor,
        boardOrientation, // v44
      },
    };
    if (isDrill) {
      // 같은 이름 기존 항목 제거 후 저장 (덮어쓰기)
      setLibraryDrills((prev) => [entry, ...prev.filter((e) => e.name.trim() !== entry.name.trim())]);
      setToast({ type: 'success', message: `훈련 드릴 저장: ${entry.name}` });
    } else {
      setLibraryTactics((prev) => [entry, ...prev.filter((e) => e.name.trim() !== entry.name.trim())]);
      setToast({ type: 'success', message: `라이브러리에 저장: ${entry.name}` });
    }
  }, [activeCuts, teams, bgColor, bgMode, defaultBallColor, defaultConeColor, defaultHurdleColor, defaultGoalColor]);

  // v14: 라이브러리에서 전술 불러오기 (현재 작업 덮어씀)
  const loadTacticFromLibrary = useCallback((entry) => {
    pushHistory(getSnapshot());
    skipHistoryRef.current = true;
    const s = entry.snapshot;
    const normalizedCuts = s.cuts.map((c) => ({
      players: c.players || {},
      balls: c.balls || {},
      cones: c.cones || {},
      hurdles: c.hurdles || {},
      goals: c.goals || {},
      annotations: c.annotations || {},
      ladders: c.ladders || {},
      poles: c.poles || {},
      movementPaths: c.movementPaths || { players: {} },
    }));
    setCuts(normalizedCuts);
    setCurrentCut(0);
    if (s.teams) setTeams(s.teams);
    if (s.bgColor) setBgColor(s.bgColor);
    if (s.bgMode) setBgMode(s.bgMode);
    if (s.defaultBallColor) setDefaultBallColor(s.defaultBallColor);
    if (s.defaultConeColor) setDefaultConeColor(s.defaultConeColor);
    if (s.defaultHurdleColor) setDefaultHurdleColor(s.defaultHurdleColor);
    if (s.defaultGoalColor) setDefaultGoalColor(s.defaultGoalColor);
    if (s.boardOrientation) setBoardOrientation(s.boardOrientation); // v44
    setSelected(null);
    setPlaying(false);
    setDrawing(null);
    setTextEditor(null);
    setPathVisible(new Set());
    setTimeout(() => { skipHistoryRef.current = false; }, 0);
    setActiveTab('tactics');
    setToast({ type: 'success', message: `불러옴: ${entry.name}` });
  }, [pushHistory, getSnapshot]);

  const deleteTacticFromLibrary = useCallback((id) => {
    setLibraryTactics((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const renameTacticInLibrary = useCallback((id, newName, newCategory) => {
    setLibraryTactics((prev) => prev.map((e) => (
      e.id === id ? { ...e, name: newName, category: newCategory ?? e.category } : e
    )));
  }, []);

  const getSVGPoint = useCallback((evt) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }, []);

  const displayCut = playing ? Math.floor(progress) : activeCurrentCut;

  const allPlayerIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.players).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);
  const allBallIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.balls).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);
  const allConeIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.cones).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);
  const allHurdleIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.hurdles || {}).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);
  const allGoalIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.goals || {}).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);
  const allAnnIds = React.useMemo(() => {
    const s = new Set();
    activeCuts.forEach((c) => Object.keys(c.annotations || {}).forEach((id) => s.add(id)));
    return [...s];
  }, [activeCuts]);

  const getInterpolatedPos = (a, b, t) => {
    if (!a && !b) return null;
    if (!a) return b;
    if (!b) return a;
    return { ...a, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  };

  // ── 애니메이션 hold + transition 구조 ──────────────────────────────
  // 각 컷 segment를 2구간으로 나눔:
  //   [0, HOLD_RATIO)  → 현재 컷 그대로 유지 (hold)
  //   [HOLD_RATIO, 1)  → 다음 컷으로 보간 (transition)
  const MOVE_HOLD_RATIO = 0.12;  // 선수/장비: 빠르게 이동 시작

  const getAnimFrame = () => {
    if (!isAnimationPreview) {
      return { from: activeCurrentCut, to: activeCurrentCut, t: 0, holding: true };
    }
    const i = Math.floor(progress);
    const frac = progress - i;
    if (i >= activeCuts.length - 1 || frac < MOVE_HOLD_RATIO) {
      return { from: i, to: i, t: 0, holding: true };
    }
    const t = easeInOut((frac - MOVE_HOLD_RATIO) / (1 - MOVE_HOLD_RATIO));
    return { from: i, to: i + 1, t, holding: false };
  };

  // annotation은 보간 없이 "도착 컷" 기준으로 즉시 표시
  const getAnnotationDisplayCutIndex = () => {
    if (!isAnimationPreview) return activeCurrentCut;
    const i = Math.floor(progress);
    if (i >= activeCuts.length - 1) return activeCuts.length - 1;
    return i + 1;
  };

  // 개선 1: 오브젝트가 "현재 컷에 존재하지 않으면" 표시하지 않음
  const getPlayerDisplay = (id) => {
    const { from, to, t, holding } = getAnimFrame();
    const a = activeCuts[from]?.players[id];
    if (!a) return null;
    if (holding) return a;
    const b = activeCuts[to]?.players[id];
    if (!b) return a;
    // movementPaths에 cp1/cp2가 있으면 곡선 이동, 없으면 기존 직선
    const movePath = activeCuts[from]?.movementPaths?.players?.[id];
    if (movePath?.cp1 && movePath?.cp2) {
      // guard: from/to 위치가 사실상 같으면 stale movePath 무시
      const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
      if (dx < 2 && dy < 2) return getInterpolatedPos(a, b, t);
      const pos = getCubicBezierPoint(t, a, movePath.cp1, movePath.cp2, b);
      return { ...a, x: pos.x, y: pos.y };
    }
    return getInterpolatedPos(a, b, t);
  };

  // v66 STEP3 + v102: 세로 보드 + 2.5D 모드일 때만 projectPoint 적용
  const applyObjProjection = (obj) => {
    if (!obj || viewMode !== '2.5d') return obj;
    if (boardOrientation === 'portrait') {
      const nx = obj.x / FIELD_W_V, ny = obj.y / FIELD_H_V;
      const p = projectPoint(nx, ny);
      return { ...obj, x: p.x * FW, y: p.y * FH };
    }
    if (boardOrientation === 'landscape') {
      const nx = obj.x / FIELD_W, ny = obj.y / FIELD_H;
      const p = projectPointLandscape(nx, ny);
      return { ...obj, x: p.x * FW, y: p.y * FH };
    }
    return obj;
  };
  const applyPlayerProjection = applyObjProjection;
  const getBallDisplay = (id) => {
    const { from, to, t, holding } = getAnimFrame();
    const a = activeCuts[from]?.balls[id];
    if (!a) return null;
    if (holding) return applyObjProjection(a);
    const b = activeCuts[to]?.balls[id];
    return applyObjProjection(b ? getInterpolatedPos(a, b, t) : a);
  };
  const getConeDisplay = (id) => {
    const { from, to, t, holding } = getAnimFrame();
    const a = activeCuts[from]?.cones[id];
    if (!a) return null;
    if (holding) return applyObjProjection(a);
    const b = activeCuts[to]?.cones[id];
    return applyObjProjection(b ? getInterpolatedPos(a, b, t) : a);
  };

  const lerpAngle = (a, b, t) => {
    let diff = ((b - a) % 360 + 540) % 360 - 180;
    return a + diff * t;
  };
  const getHurdleDisplay = (id) => {
    const { from, to, t, holding } = getAnimFrame();
    const a = activeCuts[from]?.hurdles?.[id];
    if (!a) return null;
    if (holding) return applyObjProjection(a);
    const b = activeCuts[to]?.hurdles?.[id];
    const obj = b ? { ...a, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), rotation: lerpAngle(a.rotation||0, b.rotation||0, t) } : a;
    return applyObjProjection(obj);
  };
  const getGoalDisplay = (id) => {
    const { from, to, t, holding } = getAnimFrame();
    const a = activeCuts[from]?.goals?.[id];
    if (!a) return null;
    if (holding) return applyObjProjection(a);
    const b = activeCuts[to]?.goals?.[id];
    const obj = b ? { ...a, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), rotation: lerpAngle(a.rotation||0, b.rotation||0, t) } : a;
    return applyObjProjection(obj);
  };

  // v71 STEP7: 세로 보드에서 annotation 좌표를 projectPoint로 변환
  const projectAnn = (ann) => {
    if (!ann || viewMode !== '2.5d') return ann;
    let proj;
    if (boardOrientation === 'portrait') {
      proj = (px, py) => { const p = projectPoint(px/FIELD_W_V, py/FIELD_H_V); return {x: p.x*FW, y: p.y*FH}; };
    } else {
      proj = (px, py) => { const p = projectPointLandscape(px/FIELD_W, py/FIELD_H); return {x: p.x*FW, y: p.y*FH}; };
    }
    if (ann.kind === 'arrow') {
      const s = proj(ann.x, ann.y), e = proj(ann.x2, ann.y2);
      return { ...ann, x: s.x, y: s.y, x2: e.x, y2: e.y };
    }
    if (ann.kind === 'pen') {
      return { ...ann, points: ann.points.map(p => proj(p.x, p.y)) };
    }
    if (ann.kind === 'rect') {
      // v74: preview와 동일하게 4꼭짓점을 projected path로 변환
      const tl = proj(ann.x, ann.y);
      const tr = proj(ann.x + ann.w, ann.y);
      const br = proj(ann.x + ann.w, ann.y + ann.h);
      const bl = proj(ann.x, ann.y + ann.h);
      // ZoneRect는 x,y,w,h를 쓰므로 bounding box로 전달하되
      // 실제 렌더는 projectedPath로 오버라이드하기 위해 _projPath 추가
      const projPath = `M ${tl.x.toFixed(2)} ${tl.y.toFixed(2)} L ${tr.x.toFixed(2)} ${tr.y.toFixed(2)} L ${br.x.toFixed(2)} ${br.y.toFixed(2)} L ${bl.x.toFixed(2)} ${bl.y.toFixed(2)} Z`;
      const xs = [tl.x, tr.x, br.x, bl.x], ys = [tl.y, tr.y, br.y, bl.y];
      return { ...ann, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), _projPath: projPath, _corners: { tl, tr, br, bl } };
    }
    if (ann.kind === 'ellipse') {
      const cx = ann.x + ann.w / 2, cy = ann.y + ann.h / 2;
      const rx = Math.abs(ann.w / 2), ry = Math.abs(ann.h / 2);
      const pts = Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return proj(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
      });
      const projPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ') + ' Z';
      const pcx = proj(cx, cy);
      const _handles = {
        n: proj(cx,           ann.y),
        e: proj(ann.x + ann.w, cy),
        s: proj(cx,           ann.y + ann.h),
        w: proj(ann.x,         cy),
      };
      return { ...ann, x: pcx.x - rx, y: pcx.y - ry, _projPath: projPath, _handles };
    }
    if (ann.kind === 'text') {
      const c = proj(ann.x, ann.y);
      return { ...ann, x: c.x, y: c.y };
    }
    return ann;
  };

  const getAnnDisplay = (id) => {
    const cutIdx = getAnnotationDisplayCutIndex();
    const ann = activeCuts[cutIdx]?.annotations?.[id];
    if (!ann) return null;
    if (ann.kind === 'linkArea' || ann.kind === 'linkLine') return ann;
    return projectAnn(ann);
  };

  // 컷 관리
  const addCut = () => {
    if (activeCuts.length >= MAX_CUTS) return;
    withHistory(() => {
      const copy = JSON.parse(JSON.stringify(activeCuts[activeCurrentCut]));
      copy.movementPaths = { players: {} }; // 이동 경로는 컷 간 독립적이어야 함
      const next = [...activeCuts];
      next.splice(activeCurrentCut + 1, 0, copy);
      setActiveCuts(next);
      setActiveCurrentCut(activeCurrentCut + 1);
    });
  };
  const removeCut = (idx) => {
    if (activeCuts.length <= 1) return;
    withHistory(() => {
      const next = activeCuts.filter((_, i) => i !== idx);
      // idx-1 컷의 movementPaths를 초기화:
      // 삭제된 컷[idx]를 가리키던 경로(컷[idx-1].movementPaths)가 stale로 남지 않도록.
      if (idx > 0 && next[idx - 1]) {
        next[idx - 1] = { ...next[idx - 1], movementPaths: { players: {} } };
      }
      setActiveCuts(next);
      setActiveCurrentCut(Math.min(activeCurrentCut, next.length - 1));
    });
  };
  const duplicateCut = (idx) => {
    if (activeCuts.length >= MAX_CUTS) return;
    withHistory(() => {
      const copy = JSON.parse(JSON.stringify(activeCuts[idx]));
      copy.movementPaths = { players: {} }; // 이동 경로는 컷 간 독립적이어야 함
      const next = [...activeCuts];
      next.splice(idx + 1, 0, copy);
      setActiveCuts(next);
      setActiveCurrentCut(idx + 1);
    });
  };

  const addPlayer = (teamKey) => {
    withHistory(() => {
      const id = uid();
      const countForTeam = Object.values(activeCuts[activeCurrentCut].players).filter((p) => p.team === teamKey).length;
      const number = countForTeam + 1;
      const baseX = 60 + TEAM_KEYS.indexOf(teamKey) * 20;
      const baseY = 60 + countForTeam * 45;
      const newPlayer = {
        id, team: teamKey, number: String(number), name: '',
        x: clamp(baseX, 30, FIELD_W - 30),
        y: clamp(baseY, 30, FIELD_H - 30),
      };
      setActiveCuts(activeCuts.map((c, idx) => {
        if (idx < activeCurrentCut) return c;
        return { ...c, players: { ...c.players, [id]: { ...newPlayer } } };
      }));
      setSelected({ type: 'player', id });
    });
  };

  const addCustomPlayer = () => {
    withHistory(() => {
      const id = uid();
      const allPlayers = Object.values(activeCuts[activeCurrentCut].players);
      const number = allPlayers.length + 1;
      const baseX = clamp(60 + (allPlayers.length % 5) * 30, 30, FIELD_W - 30);
      const baseY = clamp(60 + Math.floor(allPlayers.length / 5) * 45, 30, FIELD_H - 30);
      const newPlayer = {
        id, team: 'A', customColors: { ...customPlayerColors },
        number: String(number), name: '',
        x: baseX, y: baseY,
      };
      setActiveCuts(activeCuts.map((c, idx) => {
        if (idx < activeCurrentCut) return c;
        return { ...c, players: { ...c.players, [id]: { ...newPlayer } } };
      }));
      setSelected({ type: 'player', id });
    });
  };
  const addBall = () => {
    withHistory(() => {
      const id = uid();
      const b = { id, x: FIELD_W / 2, y: FIELD_H / 2, color: defaultBallColor, scale: 1 };
      setActiveCuts(activeCuts.map((c, idx) => {
        if (idx < activeCurrentCut) return c;
        return { ...c, balls: { ...c.balls, [id]: { ...b } } };
      }));
      setSelected({ type: 'ball', id });
    });
  };
  const addCone = () => {
    withHistory(() => {
      const id = uid();
      const c = { id, x: FIELD_W / 2 + 30, y: FIELD_H / 2 - 30, color: defaultConeColor, scale: 1 };
      setActiveCuts(activeCuts.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, cones: { ...cut.cones, [id]: { ...c } } };
      }));
      setSelected({ type: 'cone', id });
    });
  };
  const addHurdle = () => {
    withHistory(() => {
      const id = uid();
      const h = { id, x: FIELD_W / 2 - 40, y: FIELD_H / 2, color: defaultHurdleColor, rotation: 0, scale: 1 };
      setActiveCuts(activeCuts.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, hurdles: { ...(cut.hurdles || {}), [id]: { ...h } } };
      }));
      setSelected({ type: 'hurdle', id });
    });
  };
  const addGoal = () => {
    withHistory(() => {
      const id = uid();
      const g = { id, x: FIELD_W / 2, y: FIELD_H / 2 + 40, color: defaultGoalColor, rotation: 0, scale: 1 };
      setActiveCuts(activeCuts.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, goals: { ...(cut.goals || {}), [id]: { ...g } } };
      }));
      setSelected({ type: 'goal', id });
    });
  };
  // v38: 래더 추가
  const addLadder = () => {
    withHistory(() => {
      const id = uid();
      const l = { id, x: FIELD_W / 2, y: FIELD_H / 2 + 40, color: defaultLadderColor, rotation: 0, scale: 1 };
      setActiveCuts(activeCuts.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, ladders: { ...(cut.ladders || {}), [id]: { ...l } } };
      }));
      setSelected({ type: 'ladder', id });
    });
  };
  // v38: 폴 추가
  const addPole = () => {
    withHistory(() => {
      const id = uid();
      const p = { id, x: FIELD_W / 2, y: FIELD_H / 2, color: defaultPoleColor, scale: 1 };
      setActiveCuts(activeCuts.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, poles: { ...(cut.poles || {}), [id]: { ...p } } };
      }));
      setSelected({ type: 'pole', id });
    });
  };

  // 개선 2: 포메이션 적용 — 현재 컷부터 선택한 팀의 선수만 교체
  // (다른 팀 선수들은 그대로 유지 → 좌/우 양팀 배치 가능)
  const applyFormation = (formationKey, teamKey, side) => {
    withHistory(() => {
      const formation = FORMATIONS[formationKey];
      const idsToRemove = Object.entries(activeCuts[activeCurrentCut].players || {})
        .filter(([, p]) => p.team === teamKey)
        .map(([id]) => id);

      const newPlayers = formation.positions.map((pos, idx) => {
        let localX, localY;

        if (boardOrientation === 'portrait') {
          // v47: 세로 보드 — pos.x(깊이)↔pos.y(너비) 교환
          // 가로에서 x=깊이(GK→FW), y=너비 → 세로에서 y=깊이(GK→FW), x=너비
          const depth = pos.x;  // GK=0.07 ~ FW=0.82 (깊이)
          const width = pos.y;  // 좌=0 ~ 우=1 (너비)
          if (side === 'top') {
            // 상단 절반: GK 위, FW 아래 방향 (y: 0~FH/2)
            localX = width * FW;
            localY = depth * (FH / 2);
          } else if (side === 'bottom') {
            // 하단 절반: GK 아래, FW 위 방향 (y: FH/2~FH)
            localX = width * FW;
            localY = FH - depth * (FH / 2);
          } else if (side === 'top-full') {
            // 전체 필드, GK 위 방향
            localX = width * FW;
            localY = depth * FH;
          } else if (side === 'bottom-full') {
            // 전체 필드, GK 아래 방향
            localX = width * FW;
            localY = FH - depth * FH;
          }
        } else {
          // 가로 보드 (기존)
          if (side === 'left') {
            localX = pos.x * (FW / 2);
            localY = pos.y * FH;
          } else if (side === 'right') {
            localX = FW - pos.x * (FW / 2);
            localY = pos.y * FH;
          } else if (side === 'left-full') {
            localX = pos.x * FW;
            localY = pos.y * FH;
          } else if (side === 'right-full') {
            localX = FW - pos.x * FW;
            localY = pos.y * FH;
          }
        }

        // 세로 모드 역할 flip: top/top-full 배치 시
        const needsFlip = boardOrientation === 'portrait'
          ? (side === 'top' || side === 'top-full')
          : (side === 'left' || side === 'left-full');

        return {
          id: uid(),
          team: teamKey,
          number: String(idx + 1),
          name: '',
          x: clamp(localX, 20, FW - 20),
          y: clamp(localY, 20, FH - 20),
          role: needsFlip ? flipRole(pos.role) : pos.role,
        };
      });

      setActiveCuts((prev) =>
        prev.map((cut, idx) => {
          if (idx < activeCurrentCut) return cut;
          const filteredPlayers = { ...cut.players };
          idsToRemove.forEach((rid) => delete filteredPlayers[rid]);
          newPlayers.forEach((np) => { filteredPlayers[np.id] = { ...np }; });
          return { ...cut, players: filteredPlayers };
        })
      );
      setSelected(null);
    });
    setFormationModal(null);
  };

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    withHistory(() => {
      const { type, id } = selected;
      if (type === 'annotation') {
        setActiveCuts((prev) =>
          prev.map((cut, idx) => {
            if (idx < activeCurrentCut) return cut;
            const { [id]: _, ...rest } = cut.annotations || {};
            return { ...cut, annotations: rest };
          })
        );
      } else {
        const key =
          type === 'player' ? 'players' :
          type === 'ball' ? 'balls' :
          type === 'cone' ? 'cones' :
          type === 'hurdle' ? 'hurdles' :
          type === 'goal' ? 'goals' : null;
        if (!key) { setSelected(null); return; }
        setActiveCuts((prev) =>
          prev.map((cut, idx) => {
            if (idx < activeCurrentCut) return cut;
            const { [id]: _, ...rest } = cut[key] || {};
            return { ...cut, [key]: rest };
          })
        );
      }
      setSelected(null);
    });
  }, [selected, activeCurrentCut, withHistory, setActiveCuts]);

  // v17 개선 3: 선택 시 해당 오브젝트를 SVG 렌더 순서 최상위로 올리기
  const bringToFront = useCallback((type, id) => {
    const keyMap = { player: 'players', ball: 'balls', cone: 'cones', hurdle: 'hurdles', goal: 'goals', ladder: 'ladders', pole: 'poles', annotation: 'annotations' };
    const key = keyMap[type];
    if (!key) return;
    setActiveCuts((prev) => {
      const next = [...prev];
      const cut = { ...next[activeCurrentCut] };
      const map = { ...(cut[key] || {}) };
      if (!map[id]) return prev;
      const item = map[id];
      delete map[id];
      map[id] = item;
      cut[key] = map;
      next[activeCurrentCut] = cut;
      return next;
    });
  }, [activeCurrentCut, setActiveCuts]);

  // v17 개선 2: 보드판 전체 삭제
  const clearBoard = useCallback(() => {
    withHistory(() => {
      setActiveCuts([createEmptyCut()]);
      setActiveCurrentCut(0);
      setSelected(null);
      setPlaying(false);
      setDrawing(null);
      setTextEditor(null);
      setPathVisible(new Set());
    });
  }, [withHistory, setActiveCuts, setActiveCurrentCut]);

  const updateInCurrentCut = (key, id, patch) => {
    setActiveCuts((prev) => {
      const next = [...prev];
      const cut = { ...next[activeCurrentCut] };
      const map = { ...(cut[key] || {}) };
      map[id] = { ...map[id], ...patch };
      cut[key] = map;
      next[activeCurrentCut] = cut;
      return next;
    });
  };

  // 장비 scale은 모든 컷에 동시 적용 (컷 이동 시 크기 유지)
  const updateEquipmentScale = (key, id, scale) => {
    setActiveCuts((prev) =>
      prev.map((cut) => {
        if (!cut[key]?.[id]) return cut;
        return { ...cut, [key]: { ...cut[key], [id]: { ...cut[key][id], scale } } };
      })
    );
  };

  const updateAnnotationIdentity = (id, patch) => {
    setActiveCuts((prev) =>
      prev.map((cut) => {
        if (!cut.annotations?.[id]) return cut;
        return { ...cut, annotations: { ...cut.annotations, [id]: { ...cut.annotations[id], ...patch } } };
      })
    );
  };

  const updateIdentity = (key, id, patch) => {
    setActiveCuts((prev) =>
      prev.map((cut) => {
        if (!cut[key] || !cut[key][id]) return cut;
        return { ...cut, [key]: { ...cut[key], [id]: { ...cut[key][id], ...patch } } };
      })
    );
  };

  const draggingRef = useRef(null);
  const pathControlDragRef = useRef(null); // { playerId, cutIndex, pointKey }
  const dragCommittedRef = useRef(false);
  // v6 개선 1: 클릭 vs 드래그 구분용. 포인터다운 시작 좌표 저장
  const pointerStartRef = useRef(null);

  const startDrag = (type, id, evt) => {
    if (playing) return;
    // cp 드래그 잔류 상태 초기화
    pathControlDragRef.current = null;

    // linkArea 도구: 선수 클릭 시 드래그 대신 playerIds에 추가
    if (tool === 'linkArea' && type === 'player') {
      evt.stopPropagation();
      const draft = linkAreaDraft || { playerIds: [] };
      const ids = draft.playerIds;
      // 3명 이상이고 첫 번째 선수를 다시 클릭 → 닫힘
      if (ids.length >= 3 && id === ids[0]) {
        pushHistory(getSnapshot());
        addAnnotationFromCurrent({
          kind: 'linkArea',
          playerIds: [...ids],
          stroke: annColor,
          fill: annColor,
          opacity: 0.18,
        });
        setLinkAreaDraft(null);
        return;
      }
      // 중복 클릭 방지 (첫 번째 선수 제외)
      if (ids.includes(id)) return;
      setLinkAreaDraft({ playerIds: [...ids, id] });
      return;
    }

    // linkLine 도구: 선수 클릭 시 드래그 대신 playerIds에 추가
    if (tool === 'linkLine' && type === 'player') {
      evt.stopPropagation();
      const draft = linkLineDraft || { playerIds: [] };
      const ids = draft.playerIds;
      // 2명 이상 선택 후 첫 번째 선수 재클릭 → 닫힌 선 허용
      if (ids.length >= 2 && id === ids[0]) {
        setLinkLineDraft({ playerIds: [...ids, id] });
        return;
      }
      // 그 외 중복 클릭 방지
      if (ids.includes(id)) return;
      setLinkLineDraft({ playerIds: [...ids, id] });
      return;
    }

    if (tool !== 'select' && type !== 'annotation') return;
    evt.stopPropagation();
    evt.preventDefault();
    // iPad: SVG에 pointer capture → pointermove가 SVG 밖으로 나가도 유지
    try { svgRef.current?.setPointerCapture(evt.pointerId); } catch(_) {}
    const p = getSVGPoint(evt);
    let obj;
    if (type === 'player') obj = activeCuts[activeCurrentCut].players[id];
    else if (type === 'ball') obj = activeCuts[activeCurrentCut].balls[id];
    else if (type === 'cone') obj = activeCuts[activeCurrentCut].cones[id];
    else if (type === 'hurdle') obj = activeCuts[activeCurrentCut].hurdles?.[id];
    else if (type === 'goal') obj = activeCuts[activeCurrentCut].goals?.[id];
    else if (type === 'ladder') obj = activeCuts[activeCurrentCut].ladders?.[id];
    else if (type === 'pole') obj = activeCuts[activeCurrentCut].poles?.[id];
    else if (type === 'annotation') obj = activeCuts[activeCurrentCut].annotations?.[id];
    if (!obj) return;

    // v67 STEP4: 세로 보드에서 선수 드래그 시
    // v69 STEP5: 모든 장비 오브젝트도 동일하게 projected 좌표로 offset 계산
    const isEquipment = ['player','ball','cone','hurdle','goal','ladder','pole'].includes(type);
    let objDisplayX = obj.x, objDisplayY = obj.y;
    if (isEquipment && viewMode === '2.5d') {
      if (boardOrientation === 'portrait') {
        const proj = projectPoint(obj.x / FIELD_W_V, obj.y / FIELD_H_V);
        objDisplayX = proj.x * FW; objDisplayY = proj.y * FH;
      } else if (boardOrientation === 'landscape') {
        const proj = projectPointLandscape(obj.x / FIELD_W, obj.y / FIELD_H);
        objDisplayX = proj.x * FW; objDisplayY = proj.y * FH;
      }
    }

    // v72: annotation offset은 field 좌표(fp) 기준
    const fp = toFieldCoord(p.x, p.y);

    if (type === 'annotation' && (obj.kind === 'rect' || obj.kind === 'ellipse' || obj.kind === 'text')) {
      draggingRef.current = { type, id, offsetX: fp.x - obj.x, offsetY: fp.y - obj.y, kind: obj.kind };
    } else if (type === 'annotation' && obj.kind === 'pen') {
      draggingRef.current = { type, id, kind: 'pen', startX: fp.x, startY: fp.y, startPoints: obj.points.map((pt) => ({ ...pt })) };
    } else if (type === 'annotation' && obj.kind === 'arrow') {
      draggingRef.current = { type, id, kind: 'arrow', startX: fp.x, startY: fp.y, startX2: obj.x, startY2: obj.y, endX2: obj.x2, endY2: obj.y2 };
    } else {
      draggingRef.current = { type, id, offsetX: p.x - objDisplayX, offsetY: p.y - objDisplayY };
    }
    dragCommittedRef.current = false;
    pointerStartRef.current = { x: p.x, y: p.y, type, id };
    setSelected({ type, id });
    setLastFront({ type, id });
    bringToFront(type, id);

    // iPad PWA: SVG onPointerMove만으로는 끊기므로 window 레벨 리스너 등록
    const onWindowMove = (e) => handleDragMove(e);
    const onWindowUp   = (e) => { handleDragEnd(e); window.removeEventListener('pointermove', onWindowMove); window.removeEventListener('pointerup', onWindowUp); };
    window.addEventListener('pointermove', onWindowMove, { passive: false });
    window.addEventListener('pointerup',   onWindowUp);
  };

  const startResize = (id, handle, evt) => {
    if (playing) return;
    evt.stopPropagation();
    const obj = activeCuts[activeCurrentCut].annotations?.[id];
    if (!obj) return;
    draggingRef.current = {
      type: 'annotation', id, kind: obj.kind, mode: 'resize', handle,
      startX: obj.x, startY: obj.y, startW: obj.w, startH: obj.h,
    };
    dragCommittedRef.current = false;
    setSelected({ type: 'annotation', id });
  };

  // v72: 세로 보드에서 SVG 좌표 → annotation 저장 좌표 역변환
  // annotation은 FIELD_W_V/FIELD_H_V 기준으로 저장됨
  const toFieldCoord = (svgX, svgY) => {
    if (viewMode !== '2.5d') return { x: svgX, y: svgY };
    if (boardOrientation === 'portrait') {
      const field = inverseProjectPoint(svgX / FW, svgY / FH);
      return { x: clamp(field.x * FIELD_W_V, 0, FIELD_W_V), y: clamp(field.y * FIELD_H_V, 0, FIELD_H_V) };
    }
    if (boardOrientation === 'landscape') {
      const field = inverseProjectPointLandscape(svgX / FW, svgY / FH);
      return { x: clamp(field.x * FIELD_W, 0, FIELD_W), y: clamp(field.y * FIELD_H, 0, FIELD_H) };
    }
    return { x: svgX, y: svgY };
  };

  // ── iPad 드래그 핵심: window-level pointermove에서도 호출되는 이동 계산 ──
  const handleDragMove = (evt) => {
    const d = draggingRef.current;
    if (!d) return;
    const p = getSVGPoint(evt);
    const fp = toFieldCoord(p.x, p.y);

    if (d.mode === 'resize') {
      const { startX, startY, startW, startH, handle } = d;
      const maxX = boardOrientation === 'portrait' ? FIELD_W_V : FW;
      const maxY = boardOrientation === 'portrait' ? FIELD_H_V : FH;
      const clampedX = clamp(fp.x, 0, maxX);
      const clampedY = clamp(fp.y, 0, maxY);
      let nx = startX, ny = startY, nw = startW, nh = startH;
      if (handle.includes('n')) { nh = startY + startH - clampedY; ny = clampedY; }
      if (handle.includes('s')) { nh = clampedY - startY; }
      if (handle.includes('w')) { nw = startX + startW - clampedX; nx = clampedX; }
      if (handle.includes('e')) { nw = clampedX - startX; }
      if (nw < MIN_SHAPE_SIZE) { if (handle.includes('w')) nx = startX + startW - MIN_SHAPE_SIZE; nw = MIN_SHAPE_SIZE; }
      if (nh < MIN_SHAPE_SIZE) { if (handle.includes('n')) ny = startY + startH - MIN_SHAPE_SIZE; nh = MIN_SHAPE_SIZE; }
      updateInCurrentCut('annotations', d.id, { x: nx, y: ny, w: nw, h: nh });
      return;
    }
    if (d.type === 'annotation' && d.kind === 'pen') {
      const dx = fp.x - d.startX; const dy = fp.y - d.startY;
      updateInCurrentCut('annotations', d.id, { points: d.startPoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) });
    } else if (d.type === 'annotation' && d.kind === 'arrow') {
      const dx = fp.x - d.startX; const dy = fp.y - d.startY;
      updateInCurrentCut('annotations', d.id, { x: d.startX2 + dx, y: d.startY2 + dy, x2: d.endX2 + dx, y2: d.endY2 + dy });
    } else if (d.type === 'annotation' && (d.kind === 'rect' || d.kind === 'ellipse' || d.kind === 'text')) {
      const maxX = boardOrientation === 'portrait' ? FIELD_W_V : FW;
      const maxY = boardOrientation === 'portrait' ? FIELD_H_V : FH;
      updateInCurrentCut('annotations', d.id, { x: clamp(fp.x - d.offsetX, 0, maxX), y: clamp(fp.y - d.offsetY, 0, maxY) });
    } else {
      const isEquipment = ['player','ball','cone','hurdle','goal','ladder','pole'].includes(d.type);
      if (isEquipment && viewMode === '2.5d') {
        const svgNx = (p.x - d.offsetX) / FW; const svgNy = (p.y - d.offsetY) / FH;
        let nx, ny, key;
        if (boardOrientation === 'portrait') {
          const field = inverseProjectPoint(svgNx, svgNy);
          nx = clamp(field.x * FIELD_W_V, 10, FIELD_W_V - 10); ny = clamp(field.y * FIELD_H_V, 10, FIELD_H_V - 10);
        } else {
          const field = inverseProjectPointLandscape(svgNx, svgNy);
          nx = clamp(field.x * FIELD_W, 10, FIELD_W - 10); ny = clamp(field.y * FIELD_H, 10, FIELD_H - 10);
        }
        key = d.type === 'player' ? 'players' : d.type === 'ball' ? 'balls' : d.type === 'cone' ? 'cones' : d.type === 'hurdle' ? 'hurdles' : d.type === 'goal' ? 'goals' : d.type === 'ladder' ? 'ladders' : d.type === 'pole' ? 'poles' : null;
        if (key) updateInCurrentCut(key, d.id, { x: nx, y: ny });
      } else {
        const nx = clamp(p.x - d.offsetX, 10, FW - 10); const ny = clamp(p.y - d.offsetY, 10, FH - 10);
        const key = d.type === 'player' ? 'players' : d.type === 'ball' ? 'balls' : d.type === 'cone' ? 'cones' : d.type === 'hurdle' ? 'hurdles' : d.type === 'goal' ? 'goals' : d.type === 'ladder' ? 'ladders' : d.type === 'pole' ? 'poles' : null;
        if (key) updateInCurrentCut(key, d.id, { x: nx, y: ny });
      }
    }
  };

  const handleDragEnd = () => {
    draggingRef.current = null;
    dragCommittedRef.current = false;
    pointerStartRef.current = null;
  };

  const onSvgPointerMove = (evt) => {
    const p = getSVGPoint(evt);
    const fp = toFieldCoord(p.x, p.y);

    // cp 조절점 드래그 처리 (최우선)
    if (pathControlDragRef.current) {
      const { playerId, cutIndex, pointKey } = pathControlDragRef.current;
      const maxX = boardOrientation === 'portrait' ? FIELD_W_V : FIELD_W;
      const maxY = boardOrientation === 'portrait' ? FIELD_H_V : FIELD_H;
      const newCpX = Math.max(-maxX * 0.25, Math.min(maxX * 1.25, fp.x));
      const newCpY = Math.max(-maxY * 0.25, Math.min(maxY * 1.25, fp.y));
      setActiveCuts(prev => {
        const next = [...prev];
        const cut = { ...next[cutIndex] };
        const movementPaths = { ...(cut.movementPaths || { players: {} }) };
        const players = { ...(movementPaths.players || {}) };
        const from = prev[cutIndex]?.players?.[playerId];
        const to   = prev[cutIndex + 1]?.players?.[playerId];
        const basePath = players[playerId] || makeDefaultPlayerPath(from, to);
        players[playerId] = { ...basePath, [pointKey]: { x: newCpX, y: newCpY } };
        cut.movementPaths = { ...movementPaths, players };
        next[cutIndex] = cut;
        return next;
      });
      return;
    }

    if (drawing) {
      if (drawing.kind === 'rect' || drawing.kind === 'ellipse') {
        setDrawing({ ...drawing, endX: fp.x, endY: fp.y });
      } else if (drawing.kind === 'pen') {
        setDrawing({ ...drawing, points: [...drawing.points, { x: fp.x, y: fp.y }] });
      } else if (drawing.kind === 'arrow') {
        setDrawing({ ...drawing, endX: fp.x, endY: fp.y });
      }
      return;
    }

    const d = draggingRef.current;
    if (!d) return;

    if (!dragCommittedRef.current) {
      const ps = pointerStartRef.current;
      if (ps && Math.hypot(p.x - ps.x, p.y - ps.y) < 4) return;
      pushHistory(getSnapshot());
      dragCommittedRef.current = true;
    }
    handleDragMove(evt);
  };

  // linkLine / linkArea / 주석 생성 공통 함수 (currentCut 이후 모든 컷에 annotation 추가)
  const addAnnotationFromCurrent = (baseAnn) => {
    const id = uid();
    const ann = { ...baseAnn, id };
    setActiveCuts((prev) =>
      prev.map((cut, idx) => {
        if (idx < activeCurrentCut) return cut;
        return { ...cut, annotations: { ...(cut.annotations || {}), [id]: { ...ann } } };
      })
    );
    setSelected({ type: 'annotation', id });
  };

  const onSvgPointerUp = (evt) => {
    // pointer capture 해제 (svgRef 기준)
    try { if (evt?.pointerId != null) svgRef.current?.releasePointerCapture(evt.pointerId); } catch(_) {}

    // cp 조절점 드래그 종료
    if (pathControlDragRef.current) {
      pathControlDragRef.current = null;
      return;
    }

    if (drawing) {
      if (drawing.kind === 'rect' || drawing.kind === 'ellipse') {
        const x1 = Math.min(drawing.startX, drawing.endX);
        const y1 = Math.min(drawing.startY, drawing.endY);
        const w = Math.abs(drawing.endX - drawing.startX);
        const h = Math.abs(drawing.endY - drawing.startY);
        if (w > 6 && h > 6) {
          pushHistory(getSnapshot());
          addAnnotationFromCurrent({ kind: drawing.kind, x: x1, y: y1, w, h, stroke: annColor, fill: annColor, opacity: 0.25 });
        }
      } else if (drawing.kind === 'pen') {
        if (drawing.points.length >= 2) {
          pushHistory(getSnapshot());
          addAnnotationFromCurrent({ kind: 'pen', points: drawing.points, stroke: annColor, strokeWidth: annStrokeWidth });
        }
      } else if (drawing.kind === 'arrow') {
        const dx = drawing.endX - drawing.startX;
        const dy = drawing.endY - drawing.startY;
        if (Math.hypot(dx, dy) > 8) {
          pushHistory(getSnapshot());
          addAnnotationFromCurrent({
            kind: 'arrow',
            x: drawing.startX, y: drawing.startY,
            x2: drawing.endX, y2: drawing.endY,
            stroke: annColor, strokeWidth: annStrokeWidth,
            arrowStyle: arrowStyle,
          });
        }
      }
      setDrawing(null);
      setTool('select');
      return;
    }

    // 드래그가 실제로 발생했고 선수인 경우 → 경로 자동 켜기
    if (pointerStartRef.current && dragCommittedRef.current) {
      const { type, id } = pointerStartRef.current;
      if (type === 'player') {
        setPathVisible(prev => {
          const next = new Set(prev);
          next.add(`player:${id}`);
          return next;
        });
      }
    }

    // v6 개선 1: 드래그가 없었던 클릭이라면 경로 토글
    // (포인터 이동이 임계치 이하이고, 실제 위치 업데이트가 커밋되지 않았을 때)
    if (pointerStartRef.current && !dragCommittedRef.current) {
      const { type, id } = pointerStartRef.current;
      // 주석은 토글 대상 아님 (경로 개념이 없음)
      if (type === 'player' || type === 'ball' || type === 'cone' || type === 'hurdle' || type === 'goal' || type === 'ladder' || type === 'pole') {
        togglePathVisible(type, id);
      }
    }

    draggingRef.current = null;
    dragCommittedRef.current = false;
    pointerStartRef.current = null;
  };

  const onSvgPointerDown = (evt) => {
    if (playing) return;
    if (isPresentationMode) return; // 발표 모드: 편집 비활성화
    const p = getSVGPoint(evt);
    // v72: 세로 보드에서 annotation 생성 좌표 역변환
    const fp = toFieldCoord(p.x, p.y);

    if (tool === 'text') { setTextEditor({ x: fp.x, y: fp.y }); return; }
    if (tool === 'rect' || tool === 'ellipse') { setDrawing({ kind: tool, startX: fp.x, startY: fp.y, endX: fp.x, endY: fp.y }); return; }
    if (tool === 'pen') { setDrawing({ kind: 'pen', points: [{ x: fp.x, y: fp.y }] }); return; }
    if (tool === 'arrow') { setDrawing({ kind: 'arrow', startX: fp.x, startY: fp.y, endX: fp.x, endY: fp.y }); return; }
    if (tool === 'linkArea') return; // 빈 공간 클릭 시 draft 유지
    if (tool === 'linkLine') return; // 빈 공간 클릭 시 draft 유지
    if (tool === 'select') { setSelected(null); }
  };

  const confirmText = (value) => {
    if (!textEditor) return;
    const trimmed = value.trim();
    if (trimmed) {
      pushHistory(getSnapshot());
      addAnnotationFromCurrent({ kind: 'text', x: textEditor.x, y: textEditor.y, text: trimmed, color: annColor, size: 10 });
    }
    setTextEditor(null);
    setTool('select');
  };

  useEffect(() => {
    if (!playing) { cancelAnimationFrame(rafRef.current); return; }
    if (activeCuts.length < 2) { setPlaying(false); return; }
    let last = performance.now();
    const step = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((p) => {
        const next = p + dt * clampedSpeed;
        if (next >= activeCuts.length - 1) {
          setPlaying(false);
          setActiveCurrentCut(activeCuts.length - 1);
          return activeCuts.length - 1;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, speed, activeCuts.length]);

  const handlePlay = () => {
    if (activeCuts.length < 2) return;
    if (playing) return;
    // 끝에 도달한 상태면 처음부터, 그 외엔 현재 progress에서 이어서 재생
    const atEnd = progress >= activeCuts.length - 1;
    if (atEnd) { setProgress(0); setActiveCurrentCut(0); }
    setPlaying(true);
  };

  const handlePause = () => {
    setPlaying(false);
  };

  // v6 개선 1: pathVisible 세트에 포함된 오브젝트만 흰색 점선 경로 표시
  const EQUIPMENT_KEYS = new Set(['players','balls','cones','hurdles','goals','ladders','poles']);
  // ── STEP 4: cp 조절점 드래그 ─────────────────────────────────────────
  const startPathControlDrag = (e, playerId, cutIndex, pointKey) => {
    if (playing) return;
    e.stopPropagation();
    e.preventDefault();
    pushHistory(getSnapshot());
    // 시작 pointer와 시작 cp 좌표 저장 (sensitivity 계산용)
    const p = getSVGPoint(e);
    const fp = toFieldCoord(p.x, p.y);
    pathControlDragRef.current = { playerId, cutIndex, pointKey };
    setSelected({ type: 'player', id: playerId });
  };

  // ── STEP 2: Bezier 곡선 이동 경로 헬퍼 ──────────────────────────────
  // field 좌표 기준 from→to 직선의 1/3, 2/3 지점을 cp1, cp2로 자동 생성
  const makeDefaultPlayerPath = (from, to) => ({
    cp1: { x: from.x + (to.x - from.x) / 3, y: from.y + (to.y - from.y) / 3 },
    cp2: { x: from.x + (to.x - from.x) * 2 / 3, y: from.y + (to.y - from.y) * 2 / 3 },
  });

  // cutIndex→cutIndex+1 사이 선수 이동 경로 반환 (저장값 우선, 없으면 기본값)
  const getPlayerMovePath = (cutIndex, playerId) => {
    const from = activeCuts[cutIndex]?.players[playerId];
    const to   = activeCuts[cutIndex + 1]?.players[playerId];
    if (!from || !to) return null;
    if (Math.hypot(to.x - from.x, to.y - from.y) < 3) return null;
    const saved = activeCuts[cutIndex]?.movementPaths?.players?.[playerId];
    return saved || makeDefaultPlayerPath(from, to);
  };

  // SVG path d 문자열: M … C cp1, cp2, to (cubic bezier)
  const makeBezierD = (from, cp1, cp2, to) =>
    `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${cp1.x.toFixed(1)} ${cp1.y.toFixed(1)}, ${cp2.x.toFixed(1)} ${cp2.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;

  const toSVGCoord = (px, py, key) => {
    if (viewMode !== '2.5d' || !EQUIPMENT_KEYS.has(key)) return { x: px, y: py };
    if (boardOrientation === 'portrait') {
      const p = projectPoint(px / FIELD_W_V, py / FIELD_H_V);
      return { x: p.x * FW, y: p.y * FH };
    }
    if (boardOrientation === 'landscape') {
      const p = projectPointLandscape(px / FIELD_W, py / FIELD_H);
      return { x: p.x * FW, y: p.y * FH };
    }
    return { x: px, y: py };
  };

  const renderPathsForObject = (key, id, fallbackColor = 'rgba(255,255,255,0.55)') => {
    if (isAnimationPreview) return null;
    const type = key === 'players' ? 'player' : key === 'balls' ? 'ball' : 'cone';
    if (!pathVisible.has(`${type}:${id}`)) return null;
    const rawPositions = activeCuts.map((c) => c[key]?.[id]).filter(Boolean);
    if (rawPositions.length < 2) return null;
    // 세로 보드 선수는 SVG 좌표로 변환
    const positions = rawPositions.map(p => toSVGCoord(p.x, p.y, key));
    let color = fallbackColor;
    if (key === 'players') {
      const teamKey = rawPositions[rawPositions.length - 1]?.team;
      if (teamKey && TEAM_PATH_COLORS[teamKey]) color = TEAM_PATH_COLORS[teamKey];
    }
    const needsOutline = color === '#0f172a' || color === '#000000' || color.toLowerCase() === 'black';
    const path = positions.reduce((acc, p, i) => acc + (i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`), '');
    return (
      <g key={`path-${key}-${id}`} pointerEvents="none">
        {needsOutline && <path d={path} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="3.5" strokeDasharray="4 4" strokeLinecap="round" />}
        <path d={path} fill="none" stroke={color} strokeWidth="1.8" strokeDasharray="4 4" />
        {positions.map((p, i) => (
          <g key={i}>
            {needsOutline && <circle cx={p.x} cy={p.y} r={3.5} fill="rgba(255,255,255,0.6)" />}
            <circle cx={p.x} cy={p.y} r={2.5} fill={color} />
          </g>
        ))}
      </g>
    );
  };

  const renderActiveArrow = (key, id) => {
    if (isAnimationPreview) return null;
    const type = key === 'players' ? 'player' : key === 'balls' ? 'ball' : 'cone';
    if (!pathVisible.has(`${type}:${id}`)) return null;

    // players: 이전 컷->현재 컷 우선, 없으면 현재 컷->다음 컷 fallback
    if (key === 'players') {
      const prevIdx = activeCurrentCut - 1;
      const usePrev = activeCurrentCut > 0 &&
        activeCuts[prevIdx]?.players[id] &&
        activeCuts[activeCurrentCut]?.players[id];

      const fromIdx = usePrev ? prevIdx : activeCurrentCut;
      const toIdx   = usePrev ? activeCurrentCut : activeCurrentCut + 1;

      const rawFrom = activeCuts[fromIdx]?.players[id];
      const rawTo   = activeCuts[toIdx]?.players[id];
      if (!rawFrom || !rawTo) return null;

      const svgFrom = toSVGCoord(rawFrom.x, rawFrom.y, key);
      const svgTo   = toSVGCoord(rawTo.x,   rawTo.y,   key);
      const dx = svgTo.x - svgFrom.x; const dy = svgTo.y - svgFrom.y;
      const len = Math.hypot(dx, dy);
      if (len < 5) return null;
      const ux = dx / len; const uy = dy / len;

      const movePath = getPlayerMovePath(fromIdx, id);
      if (movePath) {
        const cp1Svg  = toSVGCoord(movePath.cp1.x, movePath.cp1.y, key);
        const cp2Svg  = toSVGCoord(movePath.cp2.x, movePath.cp2.y, key);
        const endX = svgTo.x - ux * 10; const endY = svgTo.y - uy * 10;
        const cp2Adj = { x: cp2Svg.x - ux * 10, y: cp2Svg.y - uy * 10 };
        const d = makeBezierD(svgFrom, cp1Svg, cp2Adj, { x: endX, y: endY });
        return (
          <g key={`active-${key}-${id}`}>
            <path d={d} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" pointerEvents="none" />
            <circle cx={cp1Svg.x} cy={cp1Svg.y} r={6} fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5"
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => startPathControlDrag(e, id, fromIdx, 'cp1')} />
            <circle cx={cp2Svg.x} cy={cp2Svg.y} r={6} fill="#fb923c" stroke="#ffffff" strokeWidth="1.5"
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => startPathControlDrag(e, id, fromIdx, 'cp2')} />
          </g>
        );
      }
      return null;
    }

    // 기존 직선 화살표 (players 외)
    const rawA = activeCuts[activeCurrentCut]?.[key]?.[id];
    const rawB = activeCuts[activeCurrentCut + 1]?.[key]?.[id];
    if (!rawA || !rawB) return null;
    const a = toSVGCoord(rawA.x, rawA.y, key);
    const b = toSVGCoord(rawB.x, rawB.y, key);
    const dx = b.x - a.x; const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 5) return null;
    const ux = dx / len; const uy = dy / len;
    const endX = b.x - ux * 10; const endY = b.y - uy * 10;
    const arrowId = `arrow-${key}-${id}`;
    return (
      <g key={`active-${key}-${id}`} pointerEvents="none">
        <defs>
          <marker id={arrowId} markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#fde047" />
          </marker>
        </defs>
        <line x1={a.x} y1={a.y} x2={endX} y2={endY} stroke="#fde047" strokeWidth="2.8" strokeDasharray="7 5" markerEnd={`url(#${arrowId})`} />
      </g>
    );
  };


  const selObj = React.useMemo(() => {
    if (!selected) return null;
    const cut = activeCuts[activeCurrentCut];
    if (selected.type === 'player') return cut.players[selected.id];
    if (selected.type === 'ball') return cut.balls[selected.id];
    if (selected.type === 'cone') return cut.cones[selected.id];
    if (selected.type === 'hurdle') return cut.hurdles?.[selected.id];
    if (selected.type === 'goal') return cut.goals?.[selected.id];
    if (selected.type === 'ladder') return cut.ladders?.[selected.id];
    if (selected.type === 'pole') return cut.poles?.[selected.id];
    if (selected.type === 'annotation') return cut.annotations?.[selected.id];
    return null;
  }, [selected, activeCuts, activeCurrentCut]);

  useEffect(() => {
    const handler = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const isEditable = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
      if (isEditable) return;

      if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); return; }
      if (e.key === 'Escape' && linkAreaDraft) { setLinkAreaDraft(null); return; }
      if (e.key === 'Escape' && linkLineDraft) { setLinkLineDraft(null); return; }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selected && !playing) { e.preventDefault(); deleteSelected(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selected, playing, deleteSelected, undo, linkAreaDraft, linkLineDraft]);

  return (
    <div style={styles.app}>
      {/* v11: 상단 네비게이션 바 */}
      <div style={styles.topNav}>
        <div style={styles.navBrand}>
          <div style={styles.navBrandMark}>⚽</div>
          <div>
            <div style={styles.navTeamName}>{teamInfo.name}</div>
            <div style={styles.navSeason}>{teamInfo.season}</div>
          </div>
        </div>

        <div style={styles.navTabs}>
          {(() => {
            const switchTab = (tab) => {
              if (tab !== 'physical' && activeTab === 'physical' && physicalDirtyRef.current) {
                setPendingTab(tab); // dirty → ConfirmModal 표시 후 이동
                return;
              }
              setActiveTab(tab);
            };
            return (<>
              <NavTab active={activeTab === 'tactics'} onClick={() => switchTab('tactics')} icon={<LayoutGrid size={15} />} label={t.tactics} />
              <NavTab active={activeTab === 'physical'} onClick={() => switchTab('physical')} icon={<Activity size={15} />} label={t.physical} />
              <NavTab active={activeTab === 'squad'} onClick={() => switchTab('squad')} icon={<Users size={15} />} label={t.squad} badge={squad.length || null} />
              <NavTab active={activeTab === 'library'} onClick={() => switchTab('library')} icon={<Library size={15} />} label={t.library} badge={libraryTactics.length || null} />
            </>);
          })()}
        </div>

        <div style={styles.navActions}>
          <button style={styles.navMiniBtn} onClick={handleSave} title="저장">
            <Download size={13} /> {t.save}
          </button>
          <button style={styles.navMiniBtn} onClick={handleLoadClick} title="불러오기">
            <Upload size={13} /> {t.load}
          </button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFileChange} style={{ display: 'none' }} />
          {/* 언어 선택 드롭다운 */}
          <select
            value={language}
            onChange={e => setLanguage(e.target.value)}
            style={{ padding:'4px 6px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.25)', borderRadius:6, color:'#94a3b8', fontSize:11, fontWeight:700, cursor:'pointer', outline:'none' }}
          >
            <option value="ko">🇰🇷 한국어</option>
            <option value="en">🇺🇸 English</option>
          </select>
        </div>
      </div>

      {/* 탭: 선수단 */}
      {activeTab === 'squad' && (
        <SquadView
          squad={squad}
          setSquad={setSquad}
          teamInfo={teamInfo}
          setTeamInfo={setTeamInfo}
          attributeDefs={attributeDefs}
          setAttributeDefs={setAttributeDefs}
        />
      )}

      {/* 탭: 라이브러리 */}
      {activeTab === 'library' && (
        <LibraryView
          libraryTactics={libraryTactics}
          onLoadTactic={loadTacticFromLibrary}
          onDeleteTactic={deleteTacticFromLibrary}
          onRenameTactic={renameTacticInLibrary}
          libraryDrills={libraryDrills}
          onDeleteDrill={(id) => setLibraryDrills((prev) => prev.filter((e) => e.id !== id))}
          onRenameDrill={(id, newName, newCat) => setLibraryDrills((prev) => prev.map((e) => e.id === id ? { ...e, name: newName, category: newCat ?? e.category } : e))}
          onLoadDrill={(entry) => {
            const s = entry.snapshot;
            const normalizedCuts = s.cuts.map((c) => ({
              players: c.players || {}, balls: c.balls || {}, cones: c.cones || {},
              hurdles: c.hurdles || {}, goals: c.goals || {}, annotations: c.annotations || {},
              ladders: c.ladders || {}, poles: c.poles || {},
              movementPaths: c.movementPaths || { players: {} },
            }));
            setCuts(normalizedCuts);
            setCurrentCut(0);
            if (s.teams) setTeams(s.teams);
            if (s.bgColor) setBgColor(s.bgColor);
            if (s.bgMode) setBgMode(s.bgMode);
            if (s.boardOrientation) setBoardOrientation(s.boardOrientation); // v44
            setActiveTab('tactics');
            setToast({ type: 'success', message: `불러옴: ${entry.name}` });
          }}
        />
      )}

      {/* v33: 피지컬 테스트 탭 */}
      {activeTab === 'physical' && (
        <PhysicalView
          language={language}
          physicalTests={physicalTests}
          setPhysicalTests={setPhysicalTests}
          physicalRecords={physicalRecords}
          setPhysicalRecords={setPhysicalRecords}
          physicalBoardData={physicalBoardData}
          setPhysicalBoardData={setPhysicalBoardData}
          squad={squad}
          attributeDefs={attributeDefs}
          setSquad={setSquad}
          physicalDirtyRef={physicalDirtyRef}
        />
      )}

      {/* 전술/훈련 탭: 같은 편집기 레이아웃 공유, 데이터만 분리 */}
      <div style={{ display: activeTab === 'tactics' ? 'flex' : 'none', flex: 1, minHeight: 0 }}>
      <aside style={styles.sidebar}>
        <button style={{ ...styles.undoBtn, opacity: history.length === 0 ? 0.4 : 1 }} onClick={undo} disabled={history.length === 0} title="되돌리기 (Ctrl/Cmd + Z)">
          <Undo2 size={13} />
          {t.undo} <span style={styles.undoBadge}>{history.length}/{HISTORY_LIMIT}</span>
        </button>
        {/* v17 개선 2: 보드판 전체 삭제 버튼 */}
        <button
          style={styles.clearBoardBtn}
          onClick={() => setClearBoardConfirm(true)}
          title={t.clearBoard}
        >
          <Trash2 size={13} /> {t.clearBoard}
        </button>

        {/* v16: 훈련 탭 전용 — 드릴 메타 정보 섹션 */}
        {pathVisible.size > 0 && (
          <div style={styles.pathBadge}>
            <span>🛤️ 경로 표시 중: <strong>{pathVisible.size}개</strong></span>
            <button onClick={() => setPathVisible(new Set())} style={styles.pathBadgeBtn}>{t.allOff}</button>
          </div>
        )}

        <Section title={t.cutMgmt}>
          <div style={styles.cutList}>
            {activeCuts.map((_, idx) => (
              <div key={idx} style={{ ...styles.cutChip, ...(idx === activeCurrentCut ? styles.cutChipActive : {}) }}>
                <button style={styles.cutChipBtn} onClick={() => { setPlaying(false); setProgress(0); setActiveCurrentCut(idx); }}>{idx + 1}</button>
                <button style={styles.cutAction} onClick={() => duplicateCut(idx)} title={t.dupCut}>
                  <Copy size={11} />
                </button>
                {activeCuts.length > 1 && (
                  <button style={styles.cutAction} onClick={() => removeCut(idx)} title={t.deleteSelected}>
                    <X size={11} />
                  </button>
                )}
              </div>
            ))}
            {activeCuts.length < MAX_CUTS && (
              <button style={styles.addCutBtn} onClick={addCut}>
                <Plus size={14} /> {t.addCut}
              </button>
            )}
          </div>
          <div style={styles.hint}>{language === 'ko' ? `최대 ${MAX_CUTS}컷 · 새 컷은 현재 배치 복사` : `Max ${MAX_CUTS} cuts · New cuts copy current layout`}</div>
        </Section>

        {/* 애니메이션 — 컷 관리 다음 */}
        <Section title={t.animation}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 2 }}>
            <button
              style={{ ...styles.playBtn, flex: 1, opacity: activeCuts.length < 2 || playing ? 0.5 : 1 }}
              onClick={handlePlay}
              disabled={activeCuts.length < 2 || playing}
            >
              <Play size={14} /> {progress > 0 && progress < activeCuts.length - 1 ? t.resume : t.play}
            </button>
            <button
              style={{ ...styles.playBtn, flex: 1, opacity: playing ? 1 : 0.4 }}
              onClick={handlePause}
              disabled={!playing}
            >
              <Pause size={14} /> {t.pause}
            </button>
          </div>
          <Field label={language === 'ko' ? `속도: ${speed.toFixed(2)}x` : `Speed: ${speed.toFixed(2)}x`}>
            <input type="range" min="0.05" max="0.5" step="0.01" value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} style={styles.slider} />
          </Field>
          {activeCuts.length < 2 && <div style={styles.hint}>{language === 'ko' ? '컷이 2개 이상이어야 재생 가능' : 'Need 2+ cuts to play'}</div>}
        </Section>

        {/* 개선 2: 포메이션 프리셋 섹션 */}
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={t.sectionFormation} defaultOpen={false}>
        <Section title="">          <div style={styles.formationGrid}>
            {Object.keys(FORMATIONS).map((key) => (
              <button
                key={key}
                onClick={() => setFormationModal(key)}
                style={styles.formationBtn}
              >
                <div style={styles.formationLabel}>{FORMATIONS[key].label}</div>
                <div style={styles.formationDesc}>{(()=>{const d=FORMATIONS[key].desc;const en={'공격적 3톱':'Aggressive Front 3','클래식 밸런스':'Classic Balance','모던 점유':'Modern Possession','공격적 변형':'Attacking Variant','라인 빌드업':'Build-up Shape','극단적 공격':'Ultra Attacking'};return language==='ko'?d:(en[d]||d);})()}</div>
              </button>
            ))}
          </div>
          <div style={styles.hint}>{t.formationAutoPlace11}</div>
        </Section>

        </SidebarAccordion>
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={t.sectionPlayerDisplay} defaultOpen={false}>
        {/* 마커 스타일 선택 */}
        <Section title="">
          <div style={{ display: 'flex', gap: 6 }}>
            {[[`uniform`,t.displayUniform],[`disc`,t.displayDisc]].map(([val, label]) => (
              <button key={val} onClick={() => setMarkerStyle(val)} style={{
                flex: 1, padding: '6px 0', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: markerStyle === val ? 'rgba(34,197,94,0.2)' : 'rgba(30,41,59,0.7)',
                border: `1.5px solid ${markerStyle === val ? '#22c55e' : 'rgba(148,163,184,0.2)'}`,
                color: markerStyle === val ? '#4ade80' : '#94a3b8',
              }}>{label}</button>
            ))}
          </div>
        </Section>

        {/* 선수 크기 */}
        <Section title="">
          <Field label={`${Math.round(playerScale * 100)}%`}>
            <input type="range" min="0.3" max="0.8" step="0.05" value={playerScale}
              onChange={(e) => setPlayerScale(parseFloat(e.target.value))}
              style={{ ...styles.slider, accentColor: '#22c55e' }} />
          </Field>
        </Section>
        </SidebarAccordion>
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={t.sectionTeamUniform} defaultOpen={false}>
        <Section title="">
          <div style={styles.teamLegend}>
            <span>{t.pathColor}</span>
            {TEAM_KEYS.map((k) => (
              <span key={k} style={styles.teamLegendItem}>
                <span style={{ ...styles.teamLegendDot, background: TEAM_PATH_COLORS[k], border: k === 'A' ? '1px solid rgba(255,255,255,0.4)' : 'none' }} />
                {k}
              </span>
            ))}
          </div>
          {TEAM_KEYS.map((k) => {
            const isOpen = expandedTeamKey === k;
            return (
              <div key={k} style={{ marginBottom: 4, borderRadius: 8, border: `1px solid ${isOpen ? teams[k].stripe1 + '88' : 'rgba(148,163,184,0.12)'}`, overflow: 'hidden', background: 'rgba(15,23,42,0.5)' }}>
                {/* 카드 헤더 — 항상 보임 */}
                <button
                  onClick={() => setExpandedTeamKey(isOpen ? null : k)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'transparent', border: 'none', cursor: 'pointer', color: '#e2e8f0' }}
                >
                  <span style={{ fontSize: 11, fontWeight: 700, color: teams[k].stripe1, minWidth: 34 }}>{t.formationTeam} {k}</span>
                  {/* 필드 미리보기 */}
                  <span style={{ fontSize: 9, color: '#64748b', marginRight: 2 }}>{t.teamField}</span>
                  <svg width="22" height="16" viewBox="0 0 22 16">
                    <rect x="1" y="1" width="20" height="14" rx="3" fill={teams[k].stripe1} />
                    {[0,1,2,3].map(i => <rect key={i} x={1+i*5} y="1" width="5" height="14" fill={i%2===0 ? teams[k].stripe1 : teams[k].stripe2} />)}
                    <rect x="1" y="1" width="20" height="14" rx="3" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
                  </svg>
                  {/* GK 미리보기 */}
                  <span style={{ fontSize: 9, color: '#64748b', marginRight: 2 }}>GK</span>
                  <svg width="22" height="16" viewBox="0 0 22 16">
                    <rect x="1" y="1" width="20" height="14" rx="3" fill={teams[k].gkStripe1 || '#f97316'} />
                    {[0,1,2,3].map(i => <rect key={i} x={1+i*5} y="1" width="5" height="14" fill={i%2===0 ? (teams[k].gkStripe1||'#f97316') : (teams[k].gkStripe2||'#fed7aa')} />)}
                    <rect x="1" y="1" width="20" height="14" rx="3" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
                  </svg>
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: '#64748b' }}>{isOpen ? '▲' : '▼'}</span>
                </button>
                {/* 카드 본문 — 펼쳐진 상태에서만 보임 */}
                {isOpen && (
                  <div style={{ padding: '0 10px 10px', borderTop: '1px solid rgba(148,163,184,0.1)' }}>
                    {/* 필드 플레이어 유니폼 */}
                    <div style={styles.teamRow}>
                      <div style={styles.teamSubLabel}>{t.teamField}</div>
                      <div style={styles.teamJerseyPreview}>
                        <MiniJersey team={teams[k]} teamKey={k} />
                      </div>
                      <div style={styles.colorInputs}>
                        <ColorDot color={teams[k].stripe1} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], stripe1: c } })} title={t.colorStr1} />
                        <ColorDot color={teams[k].stripe2} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], stripe2: c } })} title={t.colorStr2} />
                        <ColorDot color={teams[k].text} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], text: c } })} title={t.colorText} />
                      </div>
                    </div>
                    {/* 골키퍼 유니폼 */}
                    <div style={styles.teamRow}>
                      <div style={{ ...styles.teamSubLabel, color: '#fbbf24' }}>GK</div>
                      <div style={styles.teamJerseyPreview}>
                        <MiniJersey team={{ stripe1: teams[k].gkStripe1, stripe2: teams[k].gkStripe2, text: teams[k].gkText }} teamKey={k} />
                      </div>
                      <div style={styles.colorInputs}>
                        <ColorDot color={teams[k].gkStripe1 || '#f97316'} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], gkStripe1: c } })} title={t.colorStr1} />
                        <ColorDot color={teams[k].gkStripe2 || '#fed7aa'} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], gkStripe2: c } })} title={t.colorStr2} />
                        <ColorDot color={teams[k].gkText || '#111827'} onChange={(c) => setTeams({ ...teams, [k]: { ...teams[k], gkText: c } })} title={t.colorText} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </Section>
        </SidebarAccordion>
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={t.sectionAdd} defaultOpen={true}>
        <Section title="">
          <div style={styles.addGrid}>
            {/* 선수 추가 — 색상 팔레트 + 단일 버튼 */}
            <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <button style={{ ...styles.addBtn, flex: 'none', borderColor: 'rgba(148,163,184,0.3)' }} onClick={addCustomPlayer}>
                {t.addPlayer}
              </button>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <input type="color" value={customPlayerColors.stripe1} onChange={(e) => setCustomPlayerColors(c => ({ ...c, stripe1: e.target.value }))} style={styles.colorPicker} title={t.colorStr1} />
                <input type="color" value={customPlayerColors.stripe2} onChange={(e) => setCustomPlayerColors(c => ({ ...c, stripe2: e.target.value }))} style={styles.colorPicker} title={t.colorStr2} />
                <input type="color" value={customPlayerColors.text} onChange={(e) => setCustomPlayerColors(c => ({ ...c, text: e.target.value }))} style={styles.colorPicker} title={t.colorText} />
              </div>
            </div>
            <button style={styles.addBtnWithColor} onClick={addBall}>
              <span>{t.addBall}</span>
              <svg width="22" height="22" viewBox="-11 -11 22 22"><circle cx="0" cy="0" r="8" fill={defaultBallColor} stroke="#111" strokeWidth="0.8"/><polygon points={Array.from({length:5}).map((_,i)=>{const a=(i*2*Math.PI)/5-Math.PI/2;return `${Math.cos(a)*3},${Math.sin(a)*3}`;}).join(' ')} fill="#111"/></svg>
            </button>
            <button style={styles.addBtnWithColor} onClick={addCone}>
              <span>{t.addCone}</span>
              <svg width="16" height="22" viewBox="-8 -11 16 22"><polygon points="-5,8 5,8 1.5,-8 -1.5,-8" fill={defaultConeColor} stroke="#000" strokeWidth="0.5"/><polygon points="-3.5,-1 3.5,-1 2.5,1.5 -2.5,1.5" fill="#fff" opacity="0.85"/></svg>
            </button>
            <button style={styles.addBtnWithColor} onClick={addHurdle}>
              <span>{t.addHurdle}</span>
              <svg width="28" height="18" viewBox="-14 -9 28 18"><path d="M -10 5 L -10 -2 Q -10 -6 -7 -6 L 7 -6 Q 10 -6 10 -2 L 10 5" fill="none" stroke={defaultHurdleColor} strokeWidth="2.5" strokeLinecap="round"/></svg>
            </button>
            <button style={styles.addBtnWithColor} onClick={addGoal}>
              <span>{t.addGoal}</span>
              <svg width="28" height="16" viewBox="-14 -8 28 16"><line x1="-11" y1="-4" x2="11" y2="-4" stroke={defaultGoalColor} strokeWidth="2" strokeLinecap="round"/><line x1="-11" y1="-4" x2="-9" y2="4" stroke={defaultGoalColor} strokeWidth="2" strokeLinecap="round"/><line x1="11" y1="-4" x2="9" y2="4" stroke={defaultGoalColor} strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            <button style={styles.addBtnWithColor} onClick={addLadder}>
              <span>{t.addLadder}</span>
              <svg width="28" height="14" viewBox="-14 -7 28 14"><line x1="-11" y1="-3" x2="11" y2="-3" stroke="#374151" strokeWidth="2" strokeLinecap="round"/><line x1="-11" y1="3" x2="11" y2="3" stroke="#374151" strokeWidth="2" strokeLinecap="round"/>{[-7,-2,3,8].map((x,i)=><line key={i} x1={x} y1="-3" x2={x} y2="3" stroke={defaultLadderColor} strokeWidth="1.8" strokeLinecap="round"/>)}</svg>
            </button>
            <button style={styles.addBtnWithColor} onClick={addPole}>
              <span>{t.addPole}</span>
              <svg width="16" height="22" viewBox="-8 -11 16 22"><ellipse cx="0" cy="8" rx="5" ry="2" fill="#374151"/><line x1="0" y1="8" x2="0" y2="-8" stroke={defaultPoleColor} strokeWidth="2.5" strokeLinecap="round"/><circle cx="0" cy="-8" r="1.5" fill={defaultPoleColor}/></svg>
            </button>
          </div>
          <div style={styles.hint}>{language === 'ko' ? `컷 ${currentCut + 1}부터 등장 · 색상은 선택 후 편집` : `Appears from Cut ${currentCut + 1} · Select color before editing`}</div>
        </Section>
        </SidebarAccordion>
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={language === 'ko' ? '주석도구 및 선택편집' : 'Annotation & Edit'} defaultOpen={true}>
        <Section title="">
          <div style={styles.toolGrid}>
            <ToolBtn active={tool === 'select'} onClick={() => { setTool('select'); setDrawing(null); setTextEditor(null); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<MousePointer2 size={14} />} label={t.toolSelect} />
            <ToolBtn active={tool === 'rect'} onClick={() => { setTool('rect'); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<Square size={14} />} label={t.toolRect} />
            <ToolBtn active={tool === 'ellipse'} onClick={() => { setTool('ellipse'); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<CircleIcon size={14} />} label={t.toolEllipse} />
            <ToolBtn active={tool === 'pen'} onClick={() => { setTool('pen'); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<Pen size={14} />} label={t.toolPen} />
            <ToolBtn active={tool === 'text'} onClick={() => { setTool('text'); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<Type size={14} />} label={t.toolText} />
            <ToolBtn active={tool === 'arrow'} onClick={() => { setTool('arrow'); setLinkAreaDraft(null); setLinkLineDraft(null); }} icon={<MoveRight size={14} />} label={t.toolArrow} />
            <ToolBtn active={tool === 'linkArea'} onClick={() => { setTool('linkArea'); setLinkLineDraft(null); }} icon={<Users size={14} />} label={t.toolLinkArea} />
            <ToolBtn active={tool === 'linkLine'} onClick={() => { setTool('linkLine'); setLinkAreaDraft(null); }} icon={<GitBranch size={14} />} label={t.toolLinkLine} />
          </div>
          <div style={styles.annColorRow}>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{t.fieldColor}</span>
            <input type="color" value={annColor} onChange={(e) => setAnnColor(e.target.value)} style={styles.colorPicker} />
            <div style={styles.swatches}>
              {['#fbbf24', '#ef4444', '#3b82f6', '#10b981', '#ffffff', '#0f172a'].map((c) => (
                <button key={c} onClick={() => setAnnColor(c)} style={{ ...styles.swatch, background: c, borderColor: annColor === c ? '#fde047' : 'rgba(255,255,255,0.15)' }} />
              ))}
            </div>
          </div>
          <div style={styles.hint}>
            {tool === 'select' && '{t.hintSelect}'}
            {tool === 'rect' && '{t.hintRect}'}
            {tool === 'ellipse' && '{t.hintEllipse}'}
            {tool === 'pen' && '{t.hintPen}'}
            {tool === 'text' && t.hintText}
            {tool === 'linkArea' && !linkAreaDraft && (
              <div style={{ color: '#94a3b8', fontSize: 10 }}>{t.linkAreaStart}</div>
            )}
            {tool === 'linkArea' && linkAreaDraft && linkAreaDraft.playerIds.length >= 1 && linkAreaDraft.playerIds.length <= 2 && (
              <div>
                <div style={{ marginBottom: 4 }}>{linkAreaDraft.playerIds.length}명 선택됨 · 최소 3명 필요 ({3 - linkAreaDraft.playerIds.length}명 더 선택)</div>
                <button onClick={() => setLinkAreaDraft(null)} style={{ fontSize: 10, padding: '2px 8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 4, color: '#f87171', cursor: 'pointer' }}>{t.formationCancel} (ESC)</button>
              </div>
            )}
            {tool === 'linkArea' && linkAreaDraft && linkAreaDraft.playerIds.length >= 3 && (
              <div>
                <div style={{ marginBottom: 4, color: '#fde047' }}>{linkAreaDraft.playerIds.length}명 선택됨 · 첫 번째 선수를 다시 클릭하면 영역이 완성됩니다</div>
                <button onClick={() => setLinkAreaDraft(null)} style={{ fontSize: 10, padding: '2px 8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 4, color: '#f87171', cursor: 'pointer' }}>{t.formationCancel} (ESC)</button>
              </div>
            )}
            {tool === 'linkLine' && !linkLineDraft && (
              <div style={{ color: '#94a3b8', fontSize: 10 }}>{t.linkAreaStart}</div>
            )}
            {tool === 'linkLine' && linkLineDraft && linkLineDraft.playerIds.length === 1 && (
              <div>
                <div style={{ marginBottom: 4 }}>1명 선택됨 · 연결할 선수를 더 선택하세요</div>
                <button onClick={() => setLinkLineDraft(null)} style={{ fontSize: 10, padding: '2px 8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 4, color: '#f87171', cursor: 'pointer' }}>{t.formationCancel} (ESC)</button>
              </div>
            )}
            {tool === 'linkLine' && linkLineDraft && linkLineDraft.playerIds.length >= 2 && (
              <div>
                <div style={{ marginBottom: 4, color: '#fde047' }}>{linkLineDraft.playerIds.length}{language === 'ko' ? '명 선택됨 · 링크선 생성 가능' : ' players selected · Link line available'}</div>
                <div style={{ marginBottom: 6, fontSize: 10, color: '#64748b' }}>{t.linkLineCloseTip}</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => {
                      pushHistory(getSnapshot());
                      addAnnotationFromCurrent({
                        kind: 'linkLine',
                        playerIds: [...linkLineDraft.playerIds],
                        stroke: annColor,
                        strokeWidth: 2,
                      });
                      setLinkLineDraft(null);
                    }}
                    style={{ flex: 1, fontSize: 10, padding: '3px 8px', background: 'rgba(34,197,94,0.25)', border: '1px solid rgba(34,197,94,0.5)', borderRadius: 4, color: '#4ade80', cursor: 'pointer', fontWeight: 700 }}
                  >
                    {t.linkLineCreate}
                  </button>
                  <button onClick={() => setLinkLineDraft(null)} style={{ fontSize: 10, padding: '3px 8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 4, color: '#f87171', cursor: 'pointer' }}>{t.cancel}</button>
                </div>
              </div>
            )}
            {tool === 'arrow' && (
              <div style={{ marginTop: 4 }}>
                <div style={{ fontSize: 10, color: '#64748b', marginBottom: 4 }}>{t.arrowStyle}</div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[
                    { k: 'solid',         l: '─→',  title: t.arrowSolid },
                    { k: 'dashed',        l: '╌→',  title: t.arrowDashed },
                    { k: 'curve',         l: '⌒→',  title: t.arrowCurveL },
                    { k: 'curve-reverse', l: '⌣→',  title: t.arrowCurveR },
                  ].map(({ k, l, title }) => (
                    <button key={k} onClick={() => setArrowStyle(k)} title={title}
                      style={{ flex: 1, padding: '4px 0', background: arrowStyle === k ? 'rgba(251,191,36,0.25)' : 'rgba(30,41,59,0.7)', border: `1px solid ${arrowStyle === k ? '#fbbf24' : 'rgba(148,163,184,0.2)'}`, borderRadius: 5, color: arrowStyle === k ? '#fde047' : '#94a3b8', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {['pen', 'arrow'].includes(tool) && (
            <Field label={`굵기: ${annStrokeWidth}px`}>
              <input type="range" min="1" max="10" step="1" value={annStrokeWidth} onChange={(e) => setAnnStrokeWidth(parseInt(e.target.value))} style={styles.slider} />
            </Field>
          )}
        </Section>

        <Section title="">
          {!selObj && <div style={styles.empty}>{t.noObjectSelected}</div>}

          {selObj && selected?.type === 'player' && (
            <div style={styles.editBlock}>
              <Field label={t.formationTeam}>
                <div style={styles.teamPicker}>
                  {TEAM_KEYS.map((k) => (
                    <button key={k} onClick={() => updateIdentity('players', selected.id, { team: k })} style={{ ...styles.teamPickBtn, background: selObj.team === k ? teams[k].stripe1 : 'transparent', color: selObj.team === k ? teams[k].text : '#cbd5e1', borderColor: teams[k].stripe1 }}>
                      {k}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t.fieldNumber}>
                <input style={styles.input} value={selObj.number} onChange={(e) => updateIdentity('players', selected.id, { number: e.target.value.slice(0, 3) })} />
              </Field>
              <Field label={t.fieldName}>
                <input style={styles.input} value={selObj.name} placeholder={t.fieldName} onChange={(e) => updateIdentity('players', selected.id, { name: e.target.value.slice(0, 12) })} />
              </Field>
              {/* v21: GK 토글 */}
              <Field label={t.fieldPosition}>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <button
                    onClick={() => updateIdentity('players', selected.id, { isGK: !(selObj.isGK || selObj.role === 'GK'), role: (selObj.isGK || selObj.role === 'GK') ? 'FP' : 'GK' })}
                    style={{
                      padding: '5px 12px',
                      background: (selObj.isGK || selObj.role === 'GK') ? '#fbbf24' : 'rgba(30,41,59,0.8)',
                      color: (selObj.isGK || selObj.role === 'GK') ? '#0f172a' : '#cbd5e1',
                      border: `1px solid ${(selObj.isGK || selObj.role === 'GK') ? '#fbbf24' : 'rgba(148,163,184,0.2)'}`,
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {(selObj.isGK || selObj.role === 'GK') ? '🧤 GK (클릭 시 해제)' : '🧤 GK로 설정'}
                  </button>
                  {selObj.role && selObj.role !== 'GK' && selObj.role !== 'FP' && (
                    <div style={{ fontSize: 10, color: '#94a3b8', fontFamily: 'monospace' }}>{selObj.role}</div>
                  )}
                </div>
              </Field>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delPlayer}
              </button>
            </div>
          )}

          {selObj && selected?.type === 'ball' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#ffffff'} onChange={(e) => updateInCurrentCut('balls', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('balls', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delBall}
              </button>
            </div>
          )}

          {selObj && selected?.type === 'cone' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#f97316'} onChange={(e) => updateInCurrentCut('cones', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('cones', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delCone}
              </button>
            </div>
          )}

          {/* v8 개선 2: 허들 편집 */}
          {selObj && selected?.type === 'hurdle' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#eab308'} onChange={(e) => updateInCurrentCut('hurdles', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('hurdles', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <Field label={`방향: ${Math.round(selObj.rotation || 0)}°`}>
                <input
                  type="range"
                  min="0"
                  max="359"
                  step="1"
                  value={selObj.rotation || 0}
                  onChange={(e) => updateInCurrentCut('hurdles', selected.id, { rotation: parseInt(e.target.value) })}
                  style={styles.slider}
                />

              </Field>
              <div style={styles.hint}>※ 방향은 컷마다 다르게 설정 가능 (애니메이션됨)</div>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delHurdle}
              </button>
            </div>
          )}

          {/* v8 개선 3: 미니골대 편집 */}
          {selObj && selected?.type === 'goal' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#ffffff'} onChange={(e) => updateInCurrentCut('goals', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('goals', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <Field label={`방향: ${Math.round(selObj.rotation || 0)}°`}>
                <input
                  type="range"
                  min="0"
                  max="359"
                  step="1"
                  value={selObj.rotation || 0}
                  onChange={(e) => updateInCurrentCut('goals', selected.id, { rotation: parseInt(e.target.value) })}
                  style={styles.slider}
                />

              </Field>
              <div style={styles.hint}>※ 노란 화살표 방향이 골대 입구입니다</div>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delGoal}
              </button>
            </div>
          )}

          {/* v38: 래더 편집 */}
          {selObj && selected?.type === 'ladder' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#22c55e'} onChange={(e) => updateInCurrentCut('ladders', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('ladders', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <Field label={`방향: ${Math.round(selObj.rotation || 0)}°`}>
                <input
                  type="range"
                  min="0"
                  max="359"
                  step="1"
                  value={selObj.rotation || 0}
                  onChange={(e) => updateInCurrentCut('ladders', selected.id, { rotation: parseInt(e.target.value) })}
                  style={styles.slider}
                />

              </Field>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delLadder}
              </button>
            </div>
          )}

          {/* v38: 폴 편집 */}
          {selObj && selected?.type === 'pole' && (
            <div style={styles.editBlock}>
              <Field label={t.fieldColor}>
                <input type="color" value={selObj.color || '#ef4444'} onChange={(e) => updateInCurrentCut('poles', selected.id, { color: e.target.value })} style={styles.colorPicker} />
              </Field>
              <Field label={`크기: ${(selObj.scale || 1).toFixed(2)}x`}>
                <input type="range" min="0.5" max="2" step="0.05" value={selObj.scale || 1} onChange={(e) => updateEquipmentScale('poles', selected.id, parseFloat(e.target.value))} style={styles.slider} />
              </Field>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.delPole}
              </button>
            </div>
          )}

          {selObj && selected?.type === 'annotation' && (
            <div style={styles.editBlock}>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>
                {selObj.kind === 'rect' && t.kindRect}
                {selObj.kind === 'ellipse' && t.kindEllipse}
                {selObj.kind === 'pen' && t.kindPen}
                {selObj.kind === 'text' && t.kindText}
                {selObj.kind === 'arrow' && t.kindArrow}
                {selObj.kind === 'linkArea' && t.kindLinkArea}
                {selObj.kind === 'linkLine' && t.kindLinkLine}
              </div>
              {selObj.kind === 'linkArea' && (
                <>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.stroke || '#fbbf24'} onChange={(e) => updateAnnotationIdentity(selected.id, { stroke: e.target.value, fill: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={language === 'ko' ? `채우기 투명도: ${Math.round((selObj.opacity ?? 0.18) * 100)}%` : `Fill opacity: ${Math.round((selObj.opacity ?? 0.18) * 100)}%`}>
                    <input type="range" min="0" max="0.6" step="0.05" value={selObj.opacity ?? 0.18} onChange={(e) => updateAnnotationIdentity(selected.id, { opacity: parseFloat(e.target.value) })} style={styles.slider} />
                  </Field>
                  <div style={{ ...styles.hint, marginTop: 2 }}>{language === 'ko' ? `선수 ${selObj.playerIds?.length ?? 0}명 연결됨` : `${selObj.playerIds?.length ?? 0} players connected`}</div>
                </>
              )}
              {selObj.kind === 'linkLine' && (
                <>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.stroke || '#fbbf24'} onChange={(e) => updateAnnotationIdentity(selected.id, { stroke: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={`굵기: ${selObj.strokeWidth ?? 2}px`}>
                    <input type="range" min="1" max="8" step="1" value={selObj.strokeWidth ?? 2} onChange={(e) => updateAnnotationIdentity(selected.id, { strokeWidth: parseInt(e.target.value) })} style={styles.slider} />
                  </Field>
                  <div style={{ ...styles.hint, marginTop: 2 }}>{language === 'ko' ? `선수 ${selObj.playerIds?.length ?? 0}명 연결됨` : `${selObj.playerIds?.length ?? 0} players connected`}</div>
                </>
              )}
              {(selObj.kind === 'rect' || selObj.kind === 'ellipse') && (
                <>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.stroke} onChange={(e) => updateAnnotationIdentity(selected.id, { stroke: e.target.value, fill: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={language === 'ko' ? `채우기 투명도: ${Math.round((selObj.opacity || 0.25) * 100)}%` : `Fill opacity: ${Math.round((selObj.opacity || 0.25) * 100)}%`}>
                    <input type="range" min="0" max="0.6" step="0.05" value={selObj.opacity || 0.25} onChange={(e) => updateAnnotationIdentity(selected.id, { opacity: parseFloat(e.target.value) })} style={styles.slider} />
                  </Field>
                  <div style={{ ...styles.hint, marginTop: 2 }}>💡 크기는 필드의 노란 꼭지점을 드래그해 조절</div>
                </>
              )}
              {selObj.kind === 'pen' && (
                <>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.stroke} onChange={(e) => updateAnnotationIdentity(selected.id, { stroke: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={`굵기: ${selObj.strokeWidth || 3}px`}>
                    <input type="range" min="1" max="10" step="1" value={selObj.strokeWidth || 3} onChange={(e) => updateAnnotationIdentity(selected.id, { strokeWidth: parseInt(e.target.value) })} style={styles.slider} />
                  </Field>
                </>
              )}
              {selObj.kind === 'text' && (
                <>
                  <Field label={t.fieldContent}>
                    <input style={styles.input} value={selObj.text} onChange={(e) => updateAnnotationIdentity(selected.id, { text: e.target.value.slice(0, 30) })} />
                  </Field>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.color} onChange={(e) => updateAnnotationIdentity(selected.id, { color: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={`크기: ${selObj.size || 10}pt`}>
                    <input type="range" min="8" max="28" step="1" value={selObj.size || 10} onChange={(e) => updateAnnotationIdentity(selected.id, { size: parseInt(e.target.value) })} style={styles.slider} />
                  </Field>
                </>
              )}
              {selObj.kind === 'arrow' && (
                <>
                  <Field label={t.fieldColor}>
                    <input type="color" value={selObj.stroke || '#fbbf24'} onChange={(e) => updateAnnotationIdentity(selected.id, { stroke: e.target.value })} style={styles.colorPicker} />
                  </Field>
                  <Field label={`굵기: ${selObj.strokeWidth || 3}px`}>
                    <input type="range" min="1" max="10" step="1" value={selObj.strokeWidth || 3} onChange={(e) => updateAnnotationIdentity(selected.id, { strokeWidth: parseInt(e.target.value) })} style={styles.slider} />
                  </Field>
                </>
              )}
              <div style={{ ...styles.hint, marginTop: 2 }}>
                {language === 'ko' ? `※ 주석은 컷 ${currentCut + 1}부터 유지됩니다.` : `Annotations persist from Cut ${currentCut + 1}.`}
              </div>
              <button style={styles.deleteBtn} onClick={deleteSelected}>
                <Trash2 size={12} /> {t.annDeleteFrom}
              </button>
            </div>
          )}
        </Section>
        </SidebarAccordion>
        <div style={{ borderTop:'2px solid rgba(255,255,255,0.10)', marginTop:14, paddingTop:2 }} />
        <SidebarAccordion title={t.sectionBg} defaultOpen={false}>
        <Section title="">
          {/* v7 개선 2: 기본/전술 모드 토글 */}
          <div style={styles.bgModeRow}>
            <button
              onClick={() => setBgMode('default')}
              style={{ ...styles.bgModeBtn, ...(bgMode === 'default' ? styles.bgModeBtnActive : {}) }}
            >
              {t.bgDefault}
            </button>
            <button
              onClick={() => setBgMode('tactical')}
              style={{ ...styles.bgModeBtn, ...(bgMode === 'tactical' ? styles.bgModeBtnActive : {}) }}
            >
              {t.bgTactical}
            </button>
          </div>
          <div style={styles.bgRow}>
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={styles.colorPicker} />
            <div style={styles.bgSwatches}>
              {['#2f8f4e', '#1e6b3a', '#3da860', '#264d3b', '#4a7c59', '#1e293b'].map((c) => (
                <button key={c} onClick={() => setBgColor(c)} style={{ ...styles.bgSwatch, background: c, borderColor: bgColor === c ? '#fde047' : 'rgba(255,255,255,0.15)' }} />
              ))}
            </div>
          </div>
          {bgMode === 'tactical' && (
            <div style={styles.hint}>좌/우 각 4×4 = 총 32구획으로 분할됨</div>
          )}
        </Section>
        </SidebarAccordion>
      </aside>

      <main style={styles.main}>
        {/* ── v185: 발표 모드 — floating controls (canvasWrap이 fullscreen 처리) ── */}
        {isPresentationMode && (
          <div style={{ position:'fixed', inset:0, zIndex:9000, pointerEvents:'none' }}>
            {/* 편집 막는 투명 오버레이 (canvasWrap 위) */}
            <div style={{ position:'absolute', inset:0, zIndex:9001, pointerEvents:'all', cursor:'default' }} />
            {/* Floating control bar */}
            <div style={{ position:'absolute', bottom:20, left:'50%', transform:'translateX(-50%)', display:'flex', alignItems:'center', gap:10, background:'rgba(15,23,42,0.92)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:40, padding:'10px 20px', backdropFilter:'blur(8px)', zIndex:9002, pointerEvents:'all', boxShadow:'0 4px 24px rgba(0,0,0,0.5)', whiteSpace:'nowrap' }}>
              <button onClick={() => { setPlaying(false); setActiveCurrentCut(0); }}
                style={{ background:'none', border:'none', color:'#94a3b8', fontSize:18, cursor:'pointer', padding:'0 4px' }} title="처음으로">⏮</button>
              <button onClick={() => { setPlaying(false); setActiveCurrentCut(Math.max(0, activeCurrentCut - 1)); }}
                style={{ background:'none', border:'none', color:'#94a3b8', fontSize:18, cursor:'pointer', padding:'0 4px' }} title="이전 컷">◀</button>
              <button onClick={() => { if (playing) { setPlaying(false); } else { if (activeCurrentCut >= activeCuts.length - 1) setActiveCurrentCut(0); setPlaying(true); } }}
                style={{ background:'rgba(99,102,241,0.25)', border:'1px solid rgba(99,102,241,0.5)', color:'#a5b4fc', fontSize:20, cursor:'pointer', borderRadius:'50%', width:44, height:44, display:'flex', alignItems:'center', justifyContent:'center' }}>
                {playing ? '⏸' : '▶'}
              </button>
              <button onClick={() => { setPlaying(false); setActiveCurrentCut(Math.min(activeCuts.length - 1, activeCurrentCut + 1)); }}
                style={{ background:'none', border:'none', color:'#94a3b8', fontSize:18, cursor:'pointer', padding:'0 4px' }} title="다음 컷">▶</button>
              <div style={{ color:'#cbd5e1', fontSize:13, fontWeight:700, minWidth:50, textAlign:'center' }}>
                {displayCut + 1} / {activeCuts.length}
              </div>
              <button onClick={() => { setPlaying(false); setIsPresentationMode(false); }}
                style={{ background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.35)', color:'#f87171', fontSize:11, fontWeight:700, cursor:'pointer', borderRadius:20, padding:'5px 14px', marginLeft:6 }}>
                ✕ 나가기
              </button>
            </div>
          </div>
        )}

        <div style={{ ...styles.canvasHeader, ...(isPresentationMode ? { display:'none' } : {}) }}>
          <div style={styles.cutIndicator}>
            <span style={styles.cutIndicatorLabel}>{language === 'ko' ? '컷' : 'Cut'}</span>
            <span style={styles.cutIndicatorValue}>{displayCut + 1}</span>
            <span style={styles.cutIndicatorOf}>/ {activeCuts.length}</span>
          </div>
          {playing && <div style={styles.livePulse}>● PLAYING</div>}
          {tool !== 'select' && !playing && (
            <div style={{ ...styles.toolIndicator, whiteSpace: 'nowrap' }}>
              {tool === 'rect' && t.toolRect}
              {tool === 'ellipse' && t.toolEllipse}
              {tool === 'pen' && t.toolPen}
              {tool === 'text' && t.toolText}
              {tool === 'arrow' && t.toolArrow}
              {tool === 'linkArea' && `${t.toolLinkArea}${linkAreaDraft ? ` (${linkAreaDraft.playerIds.length})` : ''}`}
              {tool === 'linkLine' && `${t.toolLinkLine}${linkLineDraft ? ` (${linkLineDraft.playerIds.length})` : ''}`}
            </div>
          )}
          <div style={{ flex: 1 }} />
          {/* v183: 발표 모드 버튼 */}
          <button
            onClick={() => { setPlaying(false); setIsPresentationMode(true); }}
            style={{ display:'flex', alignItems:'center', gap:3, padding:'3px 7px', background:'rgba(99,102,241,0.15)', border:'1px solid rgba(99,102,241,0.35)', borderRadius:6, color:'#a5b4fc', fontSize:10, fontWeight:700, cursor:'pointer', marginRight:4, whiteSpace:'nowrap' }}
            title="발표 모드 — 보드만 크게 보기"
          >
            ⛶ {language === 'ko' ? '발표' : 'Present Mode'}
          </button>
          {/* v52: 가로/세로 방향 토글 */}
          <div style={styles.viewToggle}>
            <button
              onClick={() => {
                if (boardOrientation === 'landscape') return;
                if (!isBoardEmpty()) {
                  setToast({ type: 'error', message: '진행중인 세로형 보드판에서 가로형으로의 변경은 불가합니다.' });
                  return;
                }
                handleOrientationChange('landscape');
              }}
              style={{ ...styles.viewToggleBtn, ...(boardOrientation === 'landscape' ? styles.viewToggleBtnActive : {}) }}
            >
              {t.landscape}
            </button>
            <button
              onClick={() => {
                if (boardOrientation === 'portrait') return;
                if (!isBoardEmpty()) {
                  setToast({ type: 'error', message: '진행중인 가로형 보드판에서 세로형으로의 변경은 불가합니다.' });
                  return;
                }
                handleOrientationChange('portrait');
              }}
              style={{ ...styles.viewToggleBtn, ...(boardOrientation === 'portrait' ? styles.viewToggleBtnActive : {}) }}
            >
              {t.portrait}
            </button>
          </div>
          {/* 2D / 2.5D 토글 */}
          <div style={styles.viewToggle}>
            <button
              onClick={() => setViewMode('2d')}
              style={{ ...styles.viewToggleBtn, ...(viewMode === '2d' ? styles.viewToggleBtnActive : {}) }}
            >2D</button>
            <button
              onClick={() => setViewMode('2.5d')}
              style={{ ...styles.viewToggleBtn, ...(viewMode === '2.5d' ? styles.viewToggleBtnActive : {}) }}
            >2.5D</button>
          </div>
          {/* v22: 2D/3D 토글 제거 */}
          {/* v14: 라이브러리 저장만 유지 */}
          <button style={styles.libSaveBtn} onClick={() => setSaveTacticModal(true)} title="현재 전술을 라이브러리에 저장">
            <Save size={12} /> {language === 'ko' ? '라이브저장' : 'Save Lib'}
          </button>
        </div>

        <div style={isPresentationMode
          ? { position:'fixed', inset:0, zIndex:8999, display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0f1a', paddingBottom:80 }
          : { ...styles.canvasWrap, minHeight: 0, overflow: 'hidden' }}>
          {/* 2D/2.5D 모두 동일 캔버스 표시 */}
          <div style={{
            display: (viewMode === '2d' || viewMode === '2.5d') ? 'flex' : 'none',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            height: '100%',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${FW} ${FH}`}
            style={{
              display: 'block',
              width: 'auto',
              height: 'auto',
              maxWidth: isPresentationMode ? '100vw' : '100%',
              maxHeight: isPresentationMode ? 'calc(100vh - 100px)' : '100%',
              borderRadius: 12,
              boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
              background: '#000',
              cursor: (isPresentationMode || tool !== 'select') ? (isPresentationMode ? 'default' : 'crosshair') : 'default',
              touchAction: 'none',
            }}
            onPointerDown={onSvgPointerDown}
            onPointerMove={onSvgPointerMove}
            onPointerUp={onSvgPointerUp}
            onPointerLeave={onSvgPointerUp}
          >
            {/* 세로=2.5D, 가로=2.5D, 그 외=기존 2D */}
            {boardOrientation === 'portrait' && viewMode === '2.5d'
              ? <FieldBackground25D bgColor={bgColor} fw={FW} fh={FH} mode={bgMode} />
              : boardOrientation === 'landscape' && viewMode === '2.5d'
              ? <FieldBackground25DLandscape bgColor={bgColor} fw={FW} fh={FH} mode={bgMode} />
              : <FieldBackground bgColor={bgColor} mode={bgMode} fw={FW} fh={FH} />
            }

            {allAnnIds.map((id) => {
              if (lastFront?.type === 'annotation' && lastFront.id === id) return null;
              const ann = getAnnDisplay(id);
              if (!ann) return null;
              const sel = selected?.type === 'annotation' && selected.id === id;
              const handler = (e) => startDrag('annotation', id, e);
              const handleResize = (e, h) => startResize(id, h, e);
              if (ann.kind === 'rect') return <ZoneRect key={id} ann={ann} onPointerDown={handler} selected={sel && !playing} onHandlePointerDown={handleResize} />;
              if (ann.kind === 'ellipse') return <ZoneEllipse key={id} ann={ann} onPointerDown={handler} selected={sel && !playing} onHandlePointerDown={handleResize} />;
              if (ann.kind === 'pen') return <PenPath key={id} ann={ann} onPointerDown={handler} selected={sel} />;
              if (ann.kind === 'text') return <TextLabel key={id} ann={ann} onPointerDown={handler} selected={sel} />;
              if (ann.kind === 'arrow') return <ArrowAnnotation key={id} ann={ann} onPointerDown={handler} selected={sel} />;
              if (ann.kind === 'linkArea') {
                const pts = (ann.playerIds || []).map(pid => {
                  const p = getPlayerDisplay(pid);
                  if (!p) return null;
                  const proj = applyPlayerProjection(p);
                  return proj ? { x: proj.x, y: proj.y } : null;
                }).filter(Boolean);
                if (pts.length < 3) return null;
                return <LinkAreaAnnotation key={id} ann={ann} points={pts} onPointerDown={handler} selected={sel} />;
              }
              if (ann.kind === 'linkLine') {
                const pts = (ann.playerIds || []).map(pid => {
                  const p = getPlayerDisplay(pid);
                  if (!p) return null;
                  const proj = applyPlayerProjection(p);
                  return proj ? { x: proj.x, y: proj.y } : null;
                }).filter(Boolean);
                if (pts.length < 2) return null;
                return <LinkLineAnnotation key={id} ann={ann} points={pts} onPointerDown={handler} selected={sel} />;
              }
              return null;
            })}

            {allPlayerIds.map((id) => renderPathsForObject('players', id))}
            {allBallIds.map((id) => renderPathsForObject('balls', id, 'rgba(255,255,200,0.55)'))}
            {allConeIds.map((id) => renderPathsForObject('cones', id, 'rgba(255,200,100,0.45)'))}
            {allHurdleIds.map((id) => renderPathsForObject('hurdles', id, 'rgba(234,179,8,0.55)'))}
            {allGoalIds.map((id) => renderPathsForObject('goals', id, 'rgba(255,255,255,0.55)'))}

            {allPlayerIds.map((id) => renderActiveArrow('players', id))}
            {allBallIds.map((id) => renderActiveArrow('balls', id))}
            {allConeIds.map((id) => renderActiveArrow('cones', id))}
            {allHurdleIds.map((id) => renderActiveArrow('hurdles', id))}
            {allGoalIds.map((id) => renderActiveArrow('goals', id))}

            {allConeIds.map((id) => {
              if (lastFront?.type === 'cone' && lastFront.id === id) return null;
              const c = getConeDisplay(id); if (!c) return null;
              return <Cone key={id} cone={c} onPointerDown={(e) => startDrag('cone', id, e)} selected={selected?.type === 'cone' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (c.scale || 1)} />;
            })}
            {allHurdleIds.map((id) => {
              if (lastFront?.type === 'hurdle' && lastFront.id === id) return null;
              const h = getHurdleDisplay(id); if (!h) return null;
              return <Hurdle key={id} hurdle={h} onPointerDown={(e) => startDrag('hurdle', id, e)} selected={selected?.type === 'hurdle' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (h.scale || 1)} />;
            })}
            {allGoalIds.map((id) => {
              if (lastFront?.type === 'goal' && lastFront.id === id) return null;
              const g = getGoalDisplay(id); if (!g) return null;
              return <MiniGoal key={id} goal={g} onPointerDown={(e) => startDrag('goal', id, e)} selected={selected?.type === 'goal' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (g.scale || 1)} />;
            })}
            {Object.keys(activeCuts[activeCurrentCut]?.ladders || {}).map((id) => {
              if (lastFront?.type === 'ladder' && lastFront.id === id) return null;
              const l = applyObjProjection(activeCuts[activeCurrentCut].ladders[id]); if (!l) return null;
              return <Ladder key={id} ladder={l} onPointerDown={(e) => startDrag('ladder', id, e)} selected={selected?.type === 'ladder' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (l.scale || 1)} />;
            })}
            {Object.keys(activeCuts[activeCurrentCut]?.poles || {}).map((id) => {
              if (lastFront?.type === 'pole' && lastFront.id === id) return null;
              const p = applyObjProjection(activeCuts[activeCurrentCut].poles[id]); if (!p) return null;
              return <Pole key={id} pole={p} onPointerDown={(e) => startDrag('pole', id, e)} selected={selected?.type === 'pole' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (p.scale || 1)} />;
            })}
            {allBallIds.map((id) => {
              if (lastFront?.type === 'ball' && lastFront.id === id) return null;
              const b = getBallDisplay(id); if (!b) return null;
              return <SoccerBall key={id} ball={b} onPointerDown={(e) => startDrag('ball', id, e)} selected={selected?.type === 'ball' && selected.id === id} eqScale={(boardOrientation === 'portrait' ? 0.5 : 1) * (b.scale || 1)} />;
            })}
            {allPlayerIds.map((id) => {
              if (lastFront?.type === 'player' && lastFront.id === id) return null;
              const raw = getPlayerDisplay(id); if (!raw) return null;
              const p = applyPlayerProjection(raw);
              return <Jersey key={id} player={p} team={p.customColors ? { ...(teams[p.team] || DEFAULT_TEAMS.A), ...p.customColors } : (teams[p.team] || DEFAULT_TEAMS.A)} scale={markerStyle === 'disc' ? playerScale * DISC_SCALE_BOOST : playerScale} onPointerDown={(e) => startDrag('player', id, e)} selected={selected?.type === 'player' && selected.id === id} markerStyle={markerStyle} />;
            })}

            {/* v54: lastFront 오브젝트를 항상 맨 마지막(맨 앞)에 렌더 */}
            {lastFront && (() => {
              const { type, id } = lastFront;
              const sel = selected?.type === type && selected.id === id;
              const eqs = boardOrientation === 'portrait' ? 0.5 : 1;
              if (type === 'annotation') {
                const ann = getAnnDisplay(id); if (!ann) return null;
                const handler = (e) => startDrag('annotation', id, e);
                const handleResize = (e, h) => startResize(id, h, e);
                if (ann.kind === 'rect') return <ZoneRect key={`lf-${id}`} ann={ann} onPointerDown={handler} selected={sel && !playing} onHandlePointerDown={handleResize} />;
                if (ann.kind === 'ellipse') return <ZoneEllipse key={`lf-${id}`} ann={ann} onPointerDown={handler} selected={sel && !playing} onHandlePointerDown={handleResize} />;
                if (ann.kind === 'pen') return <PenPath key={`lf-${id}`} ann={ann} onPointerDown={handler} selected={sel} />;
                if (ann.kind === 'text') return <TextLabel key={`lf-${id}`} ann={ann} onPointerDown={handler} selected={sel} />;
                if (ann.kind === 'arrow') return <ArrowAnnotation key={`lf-${id}`} ann={ann} onPointerDown={handler} selected={sel} />;
                if (ann.kind === 'linkArea') {
                  const pts = (ann.playerIds || []).map(pid => {
                    const p = getPlayerDisplay(pid);
                    if (!p) return null;
                    const proj = applyPlayerProjection(p);
                    return proj ? { x: proj.x, y: proj.y } : null;
                  }).filter(Boolean);
                  if (pts.length < 3) return null;
                  return <LinkAreaAnnotation key={`lf-${id}`} ann={ann} points={pts} onPointerDown={handler} selected={sel} />;
                }
                if (ann.kind === 'linkLine') {
                  const pts = (ann.playerIds || []).map(pid => {
                    const p = getPlayerDisplay(pid);
                    if (!p) return null;
                    const proj = applyPlayerProjection(p);
                    return proj ? { x: proj.x, y: proj.y } : null;
                  }).filter(Boolean);
                  if (pts.length < 2) return null;
                  return <LinkLineAnnotation key={`lf-${id}`} ann={ann} points={pts} onPointerDown={handler} selected={sel} />;
                }
              }
              if (type === 'cone') { const c = getConeDisplay(id); const raw = activeCuts[activeCurrentCut].cones?.[id]; return c ? <Cone key={`lf-${id}`} cone={c} onPointerDown={(e) => startDrag('cone', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'hurdle') { const h = getHurdleDisplay(id); const raw = activeCuts[activeCurrentCut].hurdles?.[id]; return h ? <Hurdle key={`lf-${id}`} hurdle={h} onPointerDown={(e) => startDrag('hurdle', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'goal') { const g = getGoalDisplay(id); const raw = activeCuts[activeCurrentCut].goals?.[id]; return g ? <MiniGoal key={`lf-${id}`} goal={g} onPointerDown={(e) => startDrag('goal', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'ladder') { const raw = activeCuts[activeCurrentCut].ladders?.[id]; const l = applyObjProjection(raw); return l ? <Ladder key={`lf-${id}`} ladder={l} onPointerDown={(e) => startDrag('ladder', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'pole') { const raw = activeCuts[activeCurrentCut].poles?.[id]; const p = applyObjProjection(raw); return p ? <Pole key={`lf-${id}`} pole={p} onPointerDown={(e) => startDrag('pole', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'ball') { const b = getBallDisplay(id); const raw = activeCuts[activeCurrentCut].balls?.[id]; return b ? <SoccerBall key={`lf-${id}`} ball={b} onPointerDown={(e) => startDrag('ball', id, e)} selected={sel} eqScale={eqs * (raw?.scale ?? 1)} /> : null; }
              if (type === 'player') { const raw = getPlayerDisplay(id); const p = applyPlayerProjection(raw); return p ? <Jersey key={`lf-${id}`} player={p} team={p.customColors ? { ...(teams[p.team] || DEFAULT_TEAMS.A), ...p.customColors } : (teams[p.team] || DEFAULT_TEAMS.A)} scale={markerStyle === 'disc' ? playerScale * DISC_SCALE_BOOST : playerScale} onPointerDown={(e) => startDrag('player', id, e)} selected={sel} markerStyle={markerStyle} /> : null; }
              return null;
            })()}

            {/* v73: drawing preview — field 좌표를 projectPoint로 변환해서 렌더 */}
            {drawing && drawing.kind === 'rect' && (() => {
              // field 좌표의 4꼭짓점을 projectPoint로 변환
              const toSVG = (fx, fy) => {
                if (boardOrientation === 'portrait' && viewMode === '2.5d') {
                  const p = projectPoint(fx / FIELD_W_V, fy / FIELD_H_V);
                  return { x: p.x * FW, y: p.y * FH };
                }
                if (boardOrientation === 'landscape' && viewMode === '2.5d') {
                  const p = projectPointLandscape(fx / FIELD_W, fy / FIELD_H);
                  return { x: p.x * FW, y: p.y * FH };
                }
                return { x: fx, y: fy };
              };
              const x1f = Math.min(drawing.startX, drawing.endX);
              const y1f = Math.min(drawing.startY, drawing.endY);
              const x2f = Math.max(drawing.startX, drawing.endX);
              const y2f = Math.max(drawing.startY, drawing.endY);
              const tl = toSVG(x1f, y1f), tr = toSVG(x2f, y1f);
              const br = toSVG(x2f, y2f), bl = toSVG(x1f, y2f);
              const d = `M ${tl.x} ${tl.y} L ${tr.x} ${tr.y} L ${br.x} ${br.y} L ${bl.x} ${bl.y} Z`;
              return <path d={d} fill={annColor} fillOpacity="0.2" stroke={annColor} strokeWidth="2.5" strokeDasharray="6 4" pointerEvents="none" />;
            })()}
            {drawing && drawing.kind === 'ellipse' && (() => {
              const toSVG = (fx, fy) => {
                if (boardOrientation === 'portrait' && viewMode === '2.5d') {
                  const p = projectPoint(fx / FIELD_W_V, fy / FIELD_H_V);
                  return { x: p.x * FW, y: p.y * FH };
                }
                if (boardOrientation === 'landscape' && viewMode === '2.5d') {
                  const p = projectPointLandscape(fx / FIELD_W, fy / FIELD_H);
                  return { x: p.x * FW, y: p.y * FH };
                }
                return { x: fx, y: fy };
              };
              const cx = (drawing.startX + drawing.endX) / 2;
              const cy = (drawing.startY + drawing.endY) / 2;
              const rx = Math.abs(drawing.endX - drawing.startX) / 2;
              const ry = Math.abs(drawing.endY - drawing.startY) / 2;
              if (viewMode !== '2.5d') {
                return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={annColor} fillOpacity="0.2" stroke={annColor} strokeWidth="2.5" strokeDasharray="6 4" pointerEvents="none" />;
              }
              // 2.5D(portrait/landscape 모두): 타원을 점 샘플링으로 그리기
              const pts = Array.from({ length: 32 }, (_, i) => {
                const a = (i / 32) * Math.PI * 2;
                return toSVG(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
              });
              const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
              return <path d={pathD} fill={annColor} fillOpacity="0.2" stroke={annColor} strokeWidth="2.5" strokeDasharray="6 4" pointerEvents="none" />;
            })()}
            {drawing && drawing.kind === 'pen' && drawing.points.length >= 2 && (() => {
              const pts = drawing.points.map(pt => {
                if (boardOrientation === 'portrait' && viewMode === '2.5d') {
                  const p = projectPoint(pt.x / FIELD_W_V, pt.y / FIELD_H_V);
                  return { x: p.x * FW, y: p.y * FH };
                }
                if (boardOrientation === 'landscape' && viewMode === '2.5d') {
                  const p = projectPointLandscape(pt.x / FIELD_W, pt.y / FIELD_H);
                  return { x: p.x * FW, y: p.y * FH };
                }
                return pt;
              });
              const d = pts.reduce((acc, p, i) => acc + (i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`), '');
              return <path d={d} fill="none" stroke={annColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />;
            })()}
            {/* v73: 화살표 미리보기 — field 좌표를 projectPoint로 변환 */}
            {drawing && drawing.kind === 'arrow' && (() => {
              const toSVG = (fx, fy) => {
                if (boardOrientation === 'portrait' && viewMode === '2.5d') {
                  const p = projectPoint(fx / FIELD_W_V, fy / FIELD_H_V);
                  return { x: p.x * FW, y: p.y * FH };
                }
                if (boardOrientation === 'landscape' && viewMode === '2.5d') {
                  const p = projectPointLandscape(fx / FIELD_W, fy / FIELD_H);
                  return { x: p.x * FW, y: p.y * FH };
                }
                return { x: fx, y: fy };
              };
              const s = toSVG(drawing.startX, drawing.startY);
              const e = toSVG(drawing.endX, drawing.endY);
              const x1 = s.x, y1 = s.y, x2 = e.x, y2 = e.y;
              const dx = x2 - x1, dy = y2 - y1;
              const len = Math.hypot(dx, dy);
              if (len < 4) return null;
              const arrowId = `arrow-preview`;
              const nx = -dy / len, ny = dx / len;
              const bulge = len * 0.28;
              const mx2 = (x1 + x2) / 2, my2 = (y1 + y2) / 2;
              const cpx = arrowStyle === 'curve-reverse' ? mx2 - nx * bulge : mx2 + nx * bulge;
              const cpy = arrowStyle === 'curve-reverse' ? my2 - ny * bulge : my2 + ny * bulge;
              const isCurve = arrowStyle === 'curve' || arrowStyle === 'curve-reverse';
              const pathD = isCurve ? `M ${x1} ${y1} Q ${cpx} ${cpy} ${x2} ${y2}` : `M ${x1} ${y1} L ${x2} ${y2}`;
              return (
                <g pointerEvents="none">
                  <defs>
                    <marker id={arrowId} markerWidth="5" markerHeight="3.5" refX="4.5" refY="1.75" orient="auto">
                      <polygon points="0 0, 5 1.75, 0 3.5" fill={annColor} />
                    </marker>
                  </defs>
                  <path d={pathD} stroke={annColor} strokeWidth="3" strokeLinecap="round"
                    strokeDasharray={arrowStyle === 'dashed' ? '10 6' : 'none'}
                    fill="none" markerEnd={`url(#${arrowId})`} opacity="0.75" />
                </g>
              );
            })()}
            {/* linkAreaDraft 임시 선 preview */}
            {tool === 'linkArea' && linkAreaDraft && linkAreaDraft.playerIds.length >= 1 && (() => {
              const pts = linkAreaDraft.playerIds.map(pid => {
                const p = getPlayerDisplay(pid);
                if (!p) return null;
                const proj = applyPlayerProjection(p);
                return proj ? { x: proj.x, y: proj.y } : null;
              }).filter(Boolean);
              if (pts.length < 1) return null;
              const canClose = pts.length >= 3;
              const d = pts.length >= 2
                ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
                : null;
              return (
                <g pointerEvents="none">
                  {d && <path d={d} fill="none" stroke={annColor} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" opacity="0.7" />}
                  {pts.map((p, i) => (
                    <g key={i}>
                      {/* 첫 번째 선수: 큰 강조 링 */}
                      {i === 0 && (
                        <>
                          <circle cx={p.x} cy={p.y} r={13} fill="none" stroke={canClose ? '#fde047' : annColor} strokeWidth={2} opacity="0.5" />
                          <circle cx={p.x} cy={p.y} r={8} fill={canClose ? '#fde047' : annColor} fillOpacity="0.35" stroke={canClose ? '#fde047' : annColor} strokeWidth={2} />
                        </>
                      )}
                      {/* 나머지 선수: 작은 점 */}
                      {i > 0 && (
                        <circle cx={p.x} cy={p.y} r={5} fill="rgba(255,255,255,0.7)" stroke={annColor} strokeWidth={1.5} />
                      )}
                    </g>
                  ))}
                </g>
              );
            })()}
            {/* linkLineDraft 임시 선 preview */}
            {tool === 'linkLine' && linkLineDraft && linkLineDraft.playerIds.length >= 1 && (() => {
              const pts = linkLineDraft.playerIds.map(pid => {
                const p = getPlayerDisplay(pid);
                if (!p) return null;
                const proj = applyPlayerProjection(p);
                return proj ? { x: proj.x, y: proj.y } : null;
              }).filter(Boolean);
              if (pts.length < 1) return null;
              const canClose = pts.length >= 3;
              const d = pts.length >= 2
                ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
                : null;
              return (
                <g pointerEvents="none">
                  {d && <path d={d} fill="none" stroke={annColor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />}
                  {pts.map((p, i) => (
                    <g key={i}>
                      {/* 첫 번째 선수: 닫기 가능 여부에 따라 강조 */}
                      {i === 0 && (
                        <>
                          <circle cx={p.x} cy={p.y} r={12} fill="none" stroke={canClose ? '#fde047' : annColor} strokeWidth={1.5} opacity={0.4} />
                          <circle cx={p.x} cy={p.y} r={7} fill={canClose ? '#fde047' : annColor} fillOpacity={0.45} stroke={canClose ? '#fde047' : annColor} strokeWidth={1.5} />
                        </>
                      )}
                      {/* 나머지 선수: 작은 점 */}
                      {i > 0 && (
                        <circle cx={p.x} cy={p.y} r={4} fill="rgba(255,255,255,0.7)" stroke={annColor} strokeWidth={1.5} />
                      )}
                    </g>
                  ))}
                </g>
              );
            })()}
          </svg>
          </div>  {/* portrait/landscape wrapper div 끝 */}

          {textEditor && (() => {
            let tx = textEditor.x, ty = textEditor.y;
            if (viewMode === '2.5d') {
              if (boardOrientation === 'portrait') {
                const p = projectPoint(textEditor.x / FIELD_W_V, textEditor.y / FIELD_H_V);
                tx = p.x * FW; ty = p.y * FH;
              } else if (boardOrientation === 'landscape') {
                const p = projectPointLandscape(textEditor.x / FIELD_W, textEditor.y / FIELD_H);
                tx = p.x * FW; ty = p.y * FH;
              }
            }
            return (
              <TextEditorOverlay
                x={tx}
                y={ty}
                fieldSize={{ w: FW, h: FH }}
                svgRef={svgRef}
                color={annColor}
                onConfirm={confirmText}
                onCancel={() => { setTextEditor(null); setTool('select'); }}
              />
            );
          })()}
        </div>


      </main>
      </div>{/* end of tactics tab wrapper */}

      {/* v14: 라이브러리 저장 모달 */}
      {saveTacticModal && (
        <SaveTacticModal
          language={language}
          isDrill={false}
          initialName={''}
          initialCategory={'match'}
          libraryTactics={libraryTactics}
          libraryDrills={libraryDrills}
          onSave={(meta) => {
            saveTacticToLibrary(meta);
            setSaveTacticModal(false);
          }}
          onCancel={() => setSaveTacticModal(false)}
          stats={{
            cuts: activeCuts.length,
            players: Object.values(activeCuts[activeCurrentCut]?.players || {}).length,
          }}
        />
      )}

      {/* v17 개선 2: 보드판 전체 삭제 확인 모달 */}
      {clearBoardConfirm && (
        <ConfirmModal
          title="보드판 전체 삭제"
          message={
            <div style={{ lineHeight: 1.7 }}>
              <div>보드판 위에 생성된 <strong style={{ color: '#fca5a5' }}>모든 내용을 삭제</strong>합니다.</div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#94a3b8' }}>
                💡 필요하다면 <strong style={{ color: '#4ade80' }}>라이브러리에 저장</strong>하시고 삭제하세요
              </div>
            </div>
          }
          confirmLabel="전체 삭제"
          confirmColor="#ef4444"
          onConfirm={() => { clearBoard(); setClearBoardConfirm(false); }}
          onCancel={() => setClearBoardConfirm(false)}
        />
      )}

      {formationModal && (
        <FormationModal
          language={language}
          formationKey={formationModal}
          teams={teams}
          boardOrientation={boardOrientation}
          onConfirm={(teamKey, side) => applyFormation(formationModal, teamKey, side)}
          onCancel={() => setFormationModal(null)}
        />
      )}

      {/* v182: 탭 전환 dirty confirm 모달 */}
      {pendingTab && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 }}
          onPointerDown={() => setPendingTab(null)}>
          <div style={{ background:'#1e293b', border:'1px solid rgba(148,163,184,0.2)', borderRadius:12, padding:'24px 28px', maxWidth:380, width:'90%' }}
            onPointerDown={e => e.stopPropagation()}>
            <div style={{ fontSize:15, fontWeight:900, color:'#f1f5f9', marginBottom:8 }}>저장되지 않은 기록</div>
            <div style={{ fontSize:13, color:'#cbd5e1', lineHeight:1.7, marginBottom:6 }}>
              <span style={{ color:'#fde047' }}>아직 저장되지 않은 기록이 있습니다.</span>
            </div>
            <div style={{ fontSize:12, color:'#94a3b8', lineHeight:1.7, marginBottom:20 }}>
              기록 저장 버튼을 먼저 눌러 저장하지 않으면<br />입력한 기록이 사라질 수 있습니다.<br /><br />계속 이동하시겠습니까?
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
              <button onClick={() => setPendingTab(null)}
                style={{ padding:'7px 16px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:7, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                취소
              </button>
              <button onClick={() => { setActiveTab(pendingTab); setPendingTab(null); }}
                style={{ padding:'7px 16px', background:'rgba(249,115,22,0.2)', border:'1px solid rgba(249,115,22,0.4)', borderRadius:7, color:'#fb923c', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                이동
              </button>
            </div>
          </div>
        </div>
      )}

      {/* v10: 불러오기 확인 다이얼로그 */}
      {loadConfirm && (
        <div style={modalStyles.backdrop} onPointerDown={() => setLoadConfirm(null)}>
          <div style={{ ...modalStyles.modal, maxWidth: 400 }} onPointerDown={(e) => e.stopPropagation()}>
            <div style={modalStyles.header}>
              <div>
                <div style={modalStyles.title}>불러오기</div>
                <div style={modalStyles.subtitle}>{loadConfirm.name}</div>
              </div>
              <button style={modalStyles.closeBtn} onClick={() => setLoadConfirm(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={modalStyles.body}>
              <div style={modalStyles.notice}>
                ⚠ 불러오기를 진행하면 현재 작업 중인 내용이 불러온 파일로 <strong>덮어쓰기됩니다</strong>.<br />현재 작업을 먼저 저장한 뒤 불러오기를 진행하는 것을 권장합니다.
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.6 }}>
                저장일: {loadConfirm.data.savedAt ? new Date(loadConfirm.data.savedAt).toLocaleString('ko-KR') : '알 수 없음'}<br />
                컷 수: {loadConfirm.data.state.cuts.length}개<br />
                선수 수: {Object.keys(loadConfirm.data.state.cuts[0]?.players || {}).length}명 (컷 1 기준)
              </div>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                💡 덮어쓴 뒤에도 Ctrl/⌘+Z로 한 번은 이전 상태로 되돌릴 수 있어요
              </div>
            </div>
            <div style={modalStyles.footer}>
              <button style={modalStyles.cancelBtn} onClick={() => setLoadConfirm(null)}>{language === 'ko' ? '취소' : 'Cancel'}</button>
              <button style={{ ...modalStyles.applyBtn, background: '#22c55e', color: '#0f172a' }} onClick={applyLoadedData}>
                <Upload size={14} /> 불러오기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* v10: 토스트 알림 */}
      {toast && (
        <div style={{ ...styles.toast, ...(toast.type === 'error' ? styles.toastError : styles.toastSuccess) }}>
          {toast.type === 'success' ? '✓' : '✕'} {toast.message}
        </div>
      )}
    </div>
  );
}

// ---------- 보조 ----------
const Section = ({ title, children }) => (
  <div style={styles.section}>
    <div style={styles.sectionTitle}>{title}</div>
    <div style={styles.sectionBody}>{children}</div>
  </div>
);

const Field = ({ label, children }) => (
  <div style={styles.field}>
    <div style={styles.fieldLabel}>{label}</div>
    {children}
  </div>
);

// v11: 상단 네비게이션 탭
const NavTab = ({ active, onClick, icon, label, disabled, badge }) => (
  <button
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    style={{
      ...styles.navTab,
      ...(active ? styles.navTabActive : {}),
      ...(disabled ? styles.navTabDisabled : {}),
    }}
  >
    {icon}
    <span>{label}</span>
    {badge != null && <span style={styles.navTabBadge}>{badge}</span>}
    {disabled && <span style={styles.navTabSoon}>곧</span>}
  </button>
);

// v11: "준비 중" 페이지
// ─────────────────────────────────────────────
// v33: PhysicalView — 피지컬 테스트 탭
// ─────────────────────────────────────────────
const PhysicalView = ({ physicalTests, setPhysicalTests, physicalRecords, setPhysicalRecords, physicalBoardData, setPhysicalBoardData, squad, attributeDefs, setSquad, physicalDirtyRef }) => {
  const [selectedTest, setSelectedTest] = React.useState(null); // 선택된 테스트
  const [filterCat, setFilterCat] = React.useState('all');
  const [showAddTest, setShowAddTest] = React.useState(false);
  const [newTestName, setNewTestName] = React.useState('');
  const [newTestUnit, setNewTestUnit] = React.useState('');
  const [newTestDesc, setNewTestDesc] = React.useState('');
  const [deleteConfirm, setDeleteConfirm] = React.useState(null);

  const filtered = physicalTests.filter(t =>
    filterCat === 'all' || t.category === filterCat
  );

  if (selectedTest) {
    return (
      <PhysicalTestDetail
        test={selectedTest}
        records={physicalRecords[selectedTest.id] || {}}
        boardData={physicalBoardData[selectedTest.id] || null}
        onSaveBoardData={(data) => setPhysicalBoardData(prev => ({ ...prev, [selectedTest.id]: data }))}
        squad={squad}
        onBack={() => setSelectedTest(null)}
        physicalDirtyRef={physicalDirtyRef}
        onSaveRecords={(sessionId, rows) => {
          setPhysicalRecords(prev => ({
            ...prev,
            [selectedTest.id]: {
              ...(prev[selectedTest.id] || {}),
              [sessionId]: rows,
            },
          }));
        }}
        onDeleteSession={(sessionId) => {
          setPhysicalRecords(prev => {
            const next = { ...prev };
            const sessions = { ...(next[selectedTest.id] || {}) };
            delete sessions[sessionId];
            next[selectedTest.id] = sessions;
            return next;
          });
        }}
        onDeleteTest={() => {
          setPhysicalTests(prev => prev.filter(t => t.id !== selectedTest.id));
          setSelectedTest(null);
        }}
        attributeDefs={attributeDefs}
        setSquad={setSquad}
      />
    );
  }

  return (
    <div style={physStyles.container}>
      {/* 헤더 */}
      <div style={physStyles.header}>
        <div>
          <div style={physStyles.title}>📊 피지컬 테스트</div>
          <div style={physStyles.subtitle}>측정 항목을 선택해 선수별 기록을 입력하세요</div>
        </div>
        <button
          style={physStyles.addBtn}
          onClick={() => setShowAddTest(true)}
        >
          <Plus size={14} /> 테스트 추가
        </button>
      </div>

      {/* 카테고리 필터 */}
      <div style={physStyles.filterRow}>
        {PHYSICAL_CATEGORIES.map(c => (
          <button
            key={c.key}
            onClick={() => setFilterCat(c.key)}
            style={{
              ...physStyles.filterBtn,
              ...(filterCat === c.key ? { background: `${c.color}22`, borderColor: c.color, color: c.color } : {}),
            }}
          >
            {c.emoji} {c.label}
            <span style={physStyles.filterCount}>
              {c.key === 'all' ? physicalTests.length : physicalTests.filter(t => t.category === c.key).length}
            </span>
          </button>
        ))}
      </div>

      {/* 테스트 카드 그리드 */}
      <div style={physStyles.grid}>
        {filtered.map(test => {
          const sessions = physicalRecords[test.id] || {};
          const sessionCount = Object.keys(sessions).length;
          const totalRows = Object.values(sessions).reduce((s, rows) => s + (rows?.length || 0), 0);
          const catInfo = PHYSICAL_CATEGORIES.find(c => c.key === test.category) || PHYSICAL_CATEGORIES[0];
          return (
            <div
              key={test.id}
              style={physStyles.card}
              onClick={() => setSelectedTest(test)}
            >
              <div style={{ ...physStyles.cardAccent, background: test.color }} />
              <div style={physStyles.cardIcon}>{test.icon}</div>
              <div style={physStyles.cardName}>{getTestDisplayName(test)}</div>
              <div style={physStyles.cardDesc}>{test.desc}</div>
              <div style={physStyles.cardMeta}>
                <span style={{ ...physStyles.catBadge, background: `${test.color}22`, color: test.color, borderColor: `${test.color}44` }}>
                  {catInfo.emoji} {catInfo.label}
                </span>
                <span style={physStyles.cardUnit}>단위: {test.unit}</span>
              </div>
              <div style={physStyles.cardStats}>
                <span>📅 {sessionCount}회 측정</span>
                <span>👥 {totalRows}명 기록</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 테스트 추가 모달 */}
      {showAddTest && (
        <div style={physStyles.modalBackdrop} onClick={() => setShowAddTest(false)}>
          <div style={physStyles.modal} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#f1f5f9', marginBottom: 16 }}>새 테스트 항목 추가</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={physStyles.modalLabel}>테스트 이름 *</div>
                <input
                  value={newTestName}
                  onChange={e => setNewTestName(e.target.value.slice(0, 40))}
                  placeholder="예: Illinois Agility Test"
                  style={physStyles.modalInput}
                  autoFocus
                />
              </div>
              <div>
                <div style={physStyles.modalLabel}>측정 단위 *</div>
                <input
                  value={newTestUnit}
                  onChange={e => setNewTestUnit(e.target.value.slice(0, 20))}
                  placeholder="예: 초 / m / 개"
                  style={physStyles.modalInput}
                />
              </div>
              <div>
                <div style={physStyles.modalLabel}>설명 (선택)</div>
                <input
                  value={newTestDesc}
                  onChange={e => setNewTestDesc(e.target.value.slice(0, 100))}
                  placeholder="테스트 방법이나 기준 설명"
                  style={physStyles.modalInput}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
              <button style={physStyles.modalCancelBtn} onClick={() => setShowAddTest(false)}>취소</button>
              <button
                style={{ ...physStyles.modalSaveBtn, opacity: newTestName.trim() && newTestUnit.trim() ? 1 : 0.5 }}
                disabled={!newTestName.trim() || !newTestUnit.trim()}
                onClick={() => {
                  const newTest = {
                    id: `custom_${Date.now()}`,
                    name: newTestName.trim(),
                    icon: '⚙️',
                    category: 'custom',
                    desc: newTestDesc.trim() || '커스텀 테스트',
                    unit: newTestUnit.trim(),
                    lowerIsBetter: false,
                    fields: [
                      { key: 'trial1', label: `1차 기록 (${newTestUnit.trim()})`, type: 'number', placeholder: '직접 입력' },
                      { key: 'trial2', label: `2차 기록 (${newTestUnit.trim()})`, type: 'number', placeholder: '직접 입력' },
                      { key: 'best',   label: `최고 기록 (${newTestUnit.trim()})`, type: 'number', placeholder: '자동 계산 또는 직접 입력' },
                      { key: 'note',   label: '비고', type: 'text', placeholder: '특이사항' },
                    ],
                    color: '#8b5cf6',
                  };
                  setPhysicalTests(prev => [...prev, newTest]);
                  setNewTestName(''); setNewTestUnit(''); setNewTestDesc('');
                  setShowAddTest(false);
                }}
              >
                <Plus size={13} /> 추가
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── 테스트 상세 화면 ─────────────────────────
const PHYS_BASE_VISUAL_SCALE = 0.7;

// 테스트 표시명 치환
const getTestDisplayName = (test) => {
  const overrides = { 'test_505_cod': '505 COD' };
  return overrides[test.id] || test.name;
};

// 테스트별 가이드 다이어그램 (SVG 코드 기반)
const PhysicalTestDiagram = ({ testId }) => {
  if (testId === 'test_sprint_30') {
    return (
      <svg viewBox="0 0 240 130" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitch30" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="lane30" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(34,197,94,0.18)"/><stop offset="50%" stopColor="rgba(34,197,94,0.08)"/><stop offset="100%" stopColor="rgba(239,68,68,0.18)"/>
          </linearGradient>
          <marker id="arrowhead30" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#fbbf24"/>
          </marker>
        </defs>
        <rect x="0" y="0" width="240" height="130" fill="url(#pitch30)" rx="6"/>
        <rect x="20" y="40" width="200" height="50" fill="url(#lane30)" rx="3"/>
        {[0,1,2,3].map(i => <line key={i} x1="20" y1={50+i*10} x2="220" y2={50+i*10} stroke="rgba(148,163,184,0.06)" strokeWidth="0.5"/>)}
        <line x1="40" y1="38" x2="40" y2="92" stroke="#22c55e" strokeWidth="2.5"/>
        <text x="40" y="30" fill="#4ade80" fontSize="7" fontWeight="800" textAnchor="middle" letterSpacing="0.5">출발선</text>
        <line x1="210" y1="38" x2="210" y2="92" stroke="#ef4444" strokeWidth="2.5"/>
        <text x="210" y="30" fill="#f87171" fontSize="7" fontWeight="800" textAnchor="middle" letterSpacing="0.5">30m 도착선</text>
        <g transform="translate(40,45)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(40,80)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(210,45)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(210,80)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(30,65)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#3b82f6" rx="1"/>
          <line x1="-3" y1="2" x2="-5" y2="6" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="3" y1="2" x2="6" y2="5" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
        </g>
        <line x1="48" y1="65" x2="200" y2="65" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arrowhead30)" opacity="0.85"/>
        <rect x="109" y="55" width="30" height="14" rx="3" fill="#0f172a" stroke="#fbbf24" strokeWidth="1"/>
        <text x="124" y="62" fill="#fbbf24" fontSize="9" fontWeight="900" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">30m</text>
        <text x="120" y="108" fill="#94a3b8" fontSize="7.5" fontWeight="600" textAnchor="middle" letterSpacing="0.5">30m 기록 측정</text>
        <text x="120" y="119" fill="#64748b" fontSize="6.5" textAnchor="middle" letterSpacing="0.3">직선 전력질주</text>
      </svg>
    );
  }
  if (testId === 'test_acceleration_10m') {
    return (
      <svg viewBox="0 0 240 130" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitch10" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="lane10" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(34,197,94,0.18)"/><stop offset="60%" stopColor="rgba(251,191,36,0.12)"/><stop offset="100%" stopColor="rgba(239,68,68,0.18)"/>
          </linearGradient>
          <marker id="arrowhead10" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#fbbf24"/>
          </marker>
        </defs>
        <rect x="0" y="0" width="240" height="130" fill="url(#pitch10)" rx="6"/>
        <rect x="60" y="40" width="120" height="50" fill="url(#lane10)" rx="3"/>
        {[0,1,2,3].map(i => <line key={i} x1="60" y1={50+i*10} x2="180" y2={50+i*10} stroke="rgba(148,163,184,0.06)" strokeWidth="0.5"/>)}
        <line x1="80" y1="38" x2="80" y2="92" stroke="#22c55e" strokeWidth="2.5"/>
        <text x="80" y="30" fill="#4ade80" fontSize="7" fontWeight="800" textAnchor="middle" letterSpacing="0.5">출발선</text>
        <line x1="170" y1="38" x2="170" y2="92" stroke="#ef4444" strokeWidth="2.5"/>
        <text x="170" y="30" fill="#f87171" fontSize="7" fontWeight="800" textAnchor="middle" letterSpacing="0.5">10m 도착선</text>
        <g transform="translate(80,45)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(80,80)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(170,45)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(170,80)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.8" fill="#9a3412"/></g>
        <g transform="translate(70,65)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#3b82f6" rx="1"/>
          <line x1="-3" y1="2" x2="-5.5" y2="6" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="3" y1="2" x2="6.5" y2="4.5" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
        </g>
        <line x1="88" y1="65" x2="160" y2="65" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arrowhead10)" opacity="0.85"/>
        <rect x="110" y="55" width="30" height="14" rx="3" fill="#0f172a" stroke="#fbbf24" strokeWidth="1"/>
        <text x="125" y="62" fill="#fbbf24" fontSize="9" fontWeight="900" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">10m</text>
        <text x="120" y="108" fill="#94a3b8" fontSize="7.5" fontWeight="700" textAnchor="middle" letterSpacing="0.5">10m 기록 측정</text>
        <text x="120" y="119" fill="#64748b" fontSize="6.5" textAnchor="middle" letterSpacing="0.3">초반 가속 질주</text>
      </svg>
    );
  }
  if (testId === 'test_505_cod') {
    return (
      <svg viewBox="0 0 240 148" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitch505" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="lane505" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(34,197,94,0.14)"/><stop offset="62%" stopColor="rgba(99,102,241,0.08)"/><stop offset="100%" stopColor="rgba(239,68,68,0.18)"/>
          </linearGradient>
          <marker id="arrowFwd" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#fbbf24"/>
          </marker>
          <marker id="arrowBwd" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#a78bfa"/>
          </marker>
        </defs>
        <rect x="0" y="0" width="240" height="148" fill="url(#pitch505)" rx="6"/>
        <rect x="16" y="50" width="214" height="44" fill="url(#lane505)" rx="3"/>
        {[0,1,2,3].map(i => <line key={i} x1="16" y1={57+i*10} x2="230" y2={57+i*10} stroke="rgba(148,163,184,0.05)" strokeWidth="0.5"/>)}
        <line x1="28" y1="48" x2="28" y2="96" stroke="#22c55e" strokeWidth="2"/>
        <text x="28" y="40" fill="#4ade80" fontSize="6" fontWeight="800" textAnchor="middle">출발선</text>
        <g transform="translate(28,52)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(28,84)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <line x1="148" y1="48" x2="148" y2="96" stroke="#f97316" strokeWidth="2.5"/>
        <text x="148" y="40" fill="#fb923c" fontSize="6" fontWeight="800" textAnchor="middle">10m 기록선</text>
        <g transform="translate(148,52)"><polygon points="0,0 -2.5,4.5 2.5,4.5" fill="#f97316" stroke="#7c2d12" strokeWidth="0.3"/><ellipse cx="0" cy="4.5" rx="2.5" ry="0.6" fill="#7c2d12"/></g>
        <g transform="translate(148,84)"><polygon points="0,0 -2.5,4.5 2.5,4.5" fill="#f97316" stroke="#7c2d12" strokeWidth="0.3"/><ellipse cx="0" cy="4.5" rx="2.5" ry="0.6" fill="#7c2d12"/></g>
        <line x1="208" y1="48" x2="208" y2="96" stroke="#ef4444" strokeWidth="2"/>
        <text x="208" y="40" fill="#f87171" fontSize="6" fontWeight="800" textAnchor="middle">방향전환선</text>
        <g transform="translate(208,52)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(208,84)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(17,72)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#3b82f6" rx="1"/>
          <line x1="-3" y1="2" x2="-5.5" y2="6" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="3" y1="2" x2="6.5" y2="4.5" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
        </g>
        <path d="M 36 63 L 201 63" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arrowFwd)" fill="none" opacity="0.9"/>
        <path d="M 208 63 Q 227 72 208 81" stroke="#f87171" strokeWidth="2" fill="none" strokeLinecap="round"/>
        <polygon points="0,-4 4,0 0,4" fill="#f87171" transform="translate(208,81) rotate(180)"/>
        <path d="M 201 81 L 154 81" stroke="#a78bfa" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arrowBwd)" fill="none" opacity="0.9"/>
        <rect x="78" y="18" width="28" height="14" rx="3" fill="rgba(15,23,42,0.95)" stroke="#fbbf24" strokeWidth="1"/>
        <text x="92" y="25" fill="#fbbf24" fontSize="8.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">15m</text>
        <line x1="92" y1="32" x2="92" y2="60" stroke="#fbbf24" strokeWidth="0.6" strokeDasharray="2 2" opacity="0.35"/>
        <rect x="166" y="102" width="24" height="14" rx="3" fill="rgba(15,23,42,0.95)" stroke="#a78bfa" strokeWidth="1"/>
        <text x="178" y="109" fill="#a78bfa" fontSize="8.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">5m</text>
        <line x1="178" y1="102" x2="178" y2="84" stroke="#a78bfa" strokeWidth="0.6" strokeDasharray="2 2" opacity="0.35"/>
        <text x="120" y="125" fill="#94a3b8" fontSize="7.5" fontWeight="700" textAnchor="middle" letterSpacing="0.5">505 COD 기록 측정</text>
        <text x="120" y="136" fill="#64748b" fontSize="6" textAnchor="middle" letterSpacing="0.3">15m 접근 · 5m 복귀 · 좌/우 방향전환</text>
      </svg>
    );
  }
  if (testId === 'test_30_15_ift') {
    return (
      <svg viewBox="0 0 290 130" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitchIft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="laneIft" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(99,102,241,0.14)"/>
            <stop offset="50%" stopColor="rgba(99,102,241,0.04)"/>
            <stop offset="100%" stopColor="rgba(99,102,241,0.14)"/>
          </linearGradient>
          <marker id="arrowIftR" markerWidth="7" markerHeight="5" refX="6" refY="2.5" orient="auto">
            <polygon points="0 0, 7 2.5, 0 5" fill="#6366f1"/>
          </marker>
          <marker id="arrowIftL" markerWidth="7" markerHeight="5" refX="1" refY="2.5" orient="auto-start-reverse">
            <polygon points="0 0, 7 2.5, 0 5" fill="#818cf8"/>
          </marker>
        </defs>

        {/* 배경 */}
        <rect x="0" y="0" width="290" height="130" fill="url(#pitchIft)" rx="6"/>

        {/* ── 잔디 lane A~C (x=28~256) ── */}
        <rect x="28" y="40" width="228" height="50" fill="url(#laneIft)" rx="2"/>
        {[0,1,2].map(i => (
          <line key={i} x1="28" y1={48+i*14} x2="256" y2={48+i*14}
            stroke="rgba(148,163,184,0.05)" strokeWidth="0.5"/>
        ))}

        {/* ═══ 3m zone 4개 — 통일 스타일, 라벨 "3m"으로 단순화 ═══ */}
        {/* A 바깥 recovery zone */}
        <rect x="4" y="40" width="24" height="50" rx="2"
          fill="rgba(148,163,184,0.07)" stroke="rgba(148,163,184,0.28)"
          strokeWidth="0.7" strokeDasharray="3 2"/>
        <text x="16" y="50" fill="#94a3b8" fontSize="6.5" fontWeight="700"
          textAnchor="middle" dominantBaseline="middle">3m</text>

        {/* B-left zone */}
        <rect x="118" y="40" width="22" height="50" rx="2"
          fill="rgba(148,163,184,0.07)" stroke="rgba(148,163,184,0.28)"
          strokeWidth="0.7" strokeDasharray="3 2"/>
        <text x="129" y="50" fill="#94a3b8" fontSize="6.5" fontWeight="700"
          textAnchor="middle" dominantBaseline="middle">3m</text>

        {/* B-right zone */}
        <rect x="144" y="40" width="22" height="50" rx="2"
          fill="rgba(148,163,184,0.07)" stroke="rgba(148,163,184,0.28)"
          strokeWidth="0.7" strokeDasharray="3 2"/>
        <text x="155" y="50" fill="#94a3b8" fontSize="6.5" fontWeight="700"
          textAnchor="middle" dominantBaseline="middle">3m</text>

        {/* C 바깥 recovery zone */}
        <rect x="256" y="40" width="24" height="50" rx="2"
          fill="rgba(148,163,184,0.07)" stroke="rgba(148,163,184,0.28)"
          strokeWidth="0.7" strokeDasharray="3 2"/>
        <text x="268" y="50" fill="#94a3b8" fontSize="6.5" fontWeight="700"
          textAnchor="middle" dominantBaseline="middle">3m</text>

        {/* ═══ A / B / C 라인 ═══ */}
        {/* A 라인 x=28 (녹색) */}
        <line x1="28" y1="38" x2="28" y2="92" stroke="#22c55e" strokeWidth="2.5"/>
        <text x="28" y="33" fill="#4ade80" fontSize="8" fontWeight="900" textAnchor="middle">A</text>

        {/* B 라인 x=142 (노란 실선, B zone 사이 중앙) */}
        <line x1="142" y1="38" x2="142" y2="92" stroke="#fbbf24" strokeWidth="2"/>
        <text x="142" y="33" fill="#fde68a" fontSize="8" fontWeight="900" textAnchor="middle">B</text>

        {/* C 라인 x=256 (인디고) */}
        <line x1="256" y1="38" x2="256" y2="92" stroke="#818cf8" strokeWidth="2.5"/>
        <text x="256" y="33" fill="#a5b4fc" fontSize="8" fontWeight="900" textAnchor="middle">C</text>

        {/* ═══ 콘 배치 — 실제 현장 세팅 (각 라인 상/하 + 외곽 zone 끝) ═══ */}
        {/* A 라인 콘: 상단 y=39, 하단 y=91 */}
        <g transform="translate(28,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(28,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* B 라인 콘: 상단/하단 */}
        <g transform="translate(142,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(142,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* C 라인 콘: 상단/하단 */}
        <g transform="translate(256,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(256,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* A 바깥 recovery 끝 콘 (x=6): 상/하 */}
        <g transform="translate(6,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(6,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* C 바깥 recovery 끝 콘 (x=278): 상/하 */}
        <g transform="translate(278,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(278,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* B-left zone 외곽 콘 (x=118): 상/하 */}
        <g transform="translate(118,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(118,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* B-right zone 외곽 콘 (x=166): 상/하 */}
        <g transform="translate(166,39)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(166,91)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* ── 선수: A 바깥 recovery zone, 텍스트(y=50) 아래쪽 y=72 ── */}
        <g transform="translate(16, 72)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#6366f1" rx="1"/>
          <line x1="-3" y1="2" x2="-5" y2="6" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="3" y1="2" x2="6" y2="5" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
        </g>

        {/* ── 왕복 화살표 ── */}
        <line x1="36" y1="60" x2="250" y2="60"
          stroke="#6366f1" strokeWidth="1.6" strokeDasharray="5 3"
          markerEnd="url(#arrowIftR)" opacity="0.85"/>
        <line x1="250" y1="76" x2="36" y2="76"
          stroke="#818cf8" strokeWidth="1.6" strokeDasharray="5 3"
          markerEnd="url(#arrowIftL)" opacity="0.85"/>

        {/* ── 거리 라벨 ── */}
        <rect x="59" y="62" width="28" height="12" rx="2.5"
          fill="rgba(15,23,42,0.92)" stroke="#6366f1" strokeWidth="0.9"/>
        <text x="73" y="68" fill="#a5b4fc" fontSize="7" fontWeight="900"
          textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">20m</text>

        <rect x="197" y="62" width="28" height="12" rx="2.5"
          fill="rgba(15,23,42,0.92)" stroke="#818cf8" strokeWidth="0.9"/>
        <text x="211" y="68" fill="#a5b4fc" fontSize="7" fontWeight="900"
          textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">20m</text>

        {/* ── 하단 한 줄 보조 설명 ── */}
        <text x="145" y="108" fill="#64748b" fontSize="6.5" fontWeight="600"
          textAnchor="middle" letterSpacing="0.4">30초 운동 / 15초 회복 반복</text>
      </svg>
    );
  }
  if (testId === 'test_rsa_6x30') {
    const reps = [1,2,3,4,5,6];
    return (
      <svg viewBox="0 0 240 158" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitchRsa" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="laneRsa" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(34,197,94,0.18)"/><stop offset="50%" stopColor="rgba(99,102,241,0.08)"/><stop offset="100%" stopColor="rgba(239,68,68,0.18)"/>
          </linearGradient>
          <marker id="arrowRsa" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#fbbf24"/>
          </marker>
        </defs>
        <rect x="0" y="0" width="240" height="158" fill="url(#pitchRsa)" rx="6"/>
        <line x1="12" y1="30" x2="228" y2="30" stroke="rgba(148,163,184,0.08)" strokeWidth="0.8"/>
        {reps.map((n, i) => {
          const x = 32 + i * 30;
          const isFirst = i === 0;
          return (
            <g key={n} transform={`translate(${x}, 14)`}>
              <circle cx="0" cy="0" r="9" fill={isFirst ? 'rgba(34,197,94,0.25)' : 'rgba(99,102,241,0.18)'}
                stroke={isFirst ? '#22c55e' : '#6366f1'} strokeWidth="0.8"/>
              <text x="0" y="0" fill={isFirst ? '#4ade80' : '#a5b4fc'} fontSize="7" fontWeight="800"
                textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">{n}</text>
            </g>
          );
        })}
        <text x="214" y="14" fill="#94a3b8" fontSize="7.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">× 6</text>
        <rect x="20" y="54" width="200" height="46" fill="url(#laneRsa)" rx="3"/>
        {[0,1,2,3].map(i => <line key={i} x1="20" y1={62+i*10} x2="220" y2={62+i*10} stroke="rgba(148,163,184,0.06)" strokeWidth="0.5"/>)}
        <line x1="40" y1="52" x2="40" y2="102" stroke="#22c55e" strokeWidth="2.5"/>
        <text x="40" y="45" fill="#4ade80" fontSize="6.5" fontWeight="800" textAnchor="middle">출발선</text>
        <g transform="translate(40,58)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(40,90)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <line x1="210" y1="52" x2="210" y2="102" stroke="#ef4444" strokeWidth="2.5"/>
        <text x="210" y="45" fill="#f87171" fontSize="6.5" fontWeight="800" textAnchor="middle">30m 도착선</text>
        <g transform="translate(210,58)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(210,90)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="3" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(30,77)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#3b82f6" rx="1"/>
          <line x1="-3" y1="2" x2="-5" y2="6" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="3" y1="2" x2="6" y2="5" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round"/>
        </g>
        <line x1="50" y1="77" x2="200" y2="77" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#arrowRsa)" opacity="0.9"/>
        <rect x="109" y="67" width="30" height="14" rx="3" fill="#0f172a" stroke="#fbbf24" strokeWidth="1"/>
        <text x="124" y="74" fill="#fbbf24" fontSize="9" fontWeight="900" textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">30m</text>
        <text x="120" y="120" fill="#94a3b8" fontSize="7.5" fontWeight="700" textAnchor="middle" letterSpacing="0.5">30m 반복질주</text>
        <text x="120" y="131" fill="#64748b" fontSize="6.5" textAnchor="middle" letterSpacing="0.3">6회 반복 · 기록 저하율 확인</text>
      </svg>
    );
  }

  if (testId === 'test_broad_jump') {
    // 눈금: 출발선 x=40, 1m=93, 2m=145, 3m=198, 4m=250 (1m=52.5px)
    // 착지 예시: 2.5m → x=171
    const bjScale = 52.5;
    const bjOrigin = 40;
    return (
      <svg viewBox="0 0 290 130" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="pitchBJ" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b"/><stop offset="100%" stopColor="#0f172a"/>
          </linearGradient>
          <linearGradient id="laneBJ" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(167,139,250,0.05)"/>
            <stop offset="60%" stopColor="rgba(167,139,250,0.15)"/>
            <stop offset="100%" stopColor="rgba(167,139,250,0.05)"/>
          </linearGradient>
          <marker id="arrowBJ" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#a78bfa"/>
          </marker>
        </defs>

        {/* 배경 */}
        <rect x="0" y="0" width="290" height="130" fill="url(#pitchBJ)" rx="6"/>

        {/* 측정 lane */}
        <rect x="40" y="60" width="210" height="34" fill="url(#laneBJ)" rx="2"/>

        {/* ── 거리 눈금 (1m~4m) ── */}
        {[1,2,3,4].map(m => {
          const x = bjOrigin + m * bjScale;
          const isLanding = m === 2;  // 2m 강조 (착지 예시 근처)
          return (
            <g key={m}>
              <line x1={x} y1="58" x2={x} y2="68"
                stroke={isLanding ? 'rgba(167,139,250,0.5)' : 'rgba(148,163,184,0.3)'}
                strokeWidth={isLanding ? 1 : 0.7}/>
              <text x={x} y="54" fill="#64748b" fontSize="6" textAnchor="middle">{m}m</text>
            </g>
          );
        })}

        {/* ── 출발선 (x=40) ── */}
        <line x1="40" y1="52" x2="40" y2="96" stroke="#22c55e" strokeWidth="2.5"/>
        <text x="40" y="44" fill="#4ade80" fontSize="6.5" fontWeight="800" textAnchor="middle">출발선</text>
        {/* 출발선 콘 상/하 */}
        <g transform="translate(40,52)"><polygon points="0,-5 -3,0 3,0" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="0" rx="2.8" ry="0.7" fill="#9a3412"/></g>
        <g transform="translate(40,96)"><polygon points="0,0 -3,5 3,5" fill="#fb923c" stroke="#9a3412" strokeWidth="0.3"/><ellipse cx="0" cy="5" rx="2.8" ry="0.7" fill="#9a3412"/></g>

        {/* ── 착지 예시 라인 x=171 (2.5m) ── */}
        <line x1="171" y1="52" x2="171" y2="96"
          stroke="#ef4444" strokeWidth="2" strokeDasharray="4 2" opacity="0.85"/>
        <text x="171" y="44" fill="#f87171" fontSize="6.5" fontWeight="800" textAnchor="middle">착지</text>
        <text x="171" y="104" fill="#f87171" fontSize="5.5" textAnchor="middle" opacity="0.8">(예: 2.5m)</text>

        {/* ── 시작 자세: 발끝이 출발선에 정확히 닿은 선수 ── */}
        {/* 발끝이 출발선(x=40)에 딱 맞게, 몸은 x=35 정도 */}
        <g transform="translate(32, 80)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#a78bfa" rx="1"/>
          {/* 무릎 굽힌 자세 */}
          <line x1="-2" y1="5" x2="-2" y2="10" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="2" y1="5" x2="2" y2="10" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          {/* 발 - 발끝이 출발선(상대좌표 +8)에 닿음 */}
          <line x1="-2" y1="10" x2="2" y2="11" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round"/>
          <line x1="2" y1="10" x2="6" y2="11" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round"/>
          {/* 팔 뒤로 */}
          <line x1="-2" y1="0" x2="-6" y2="-2" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="2" y1="0" x2="6" y2="-2" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
        </g>
        {/* 발끝~출발선 연결 표시 (작은 삼각 강조) */}
        <circle cx="40" cy="91" r="1.8" fill="#22c55e" opacity="0.7"/>
        <text x="40" y="99" fill="#4ade80" fontSize="5" textAnchor="middle" opacity="0.8">발끝</text>

        {/* ── 점프 포물선 (출발 x=40 ~ 착지 x=171) ── */}
        <path d="M 40 80 Q 106 32 168 80"
          stroke="#a78bfa" strokeWidth="1.8" strokeDasharray="5 3" fill="none"
          markerEnd="url(#arrowBJ)" opacity="0.9"/>

        {/* ── 착지 자세 x=171 ── */}
        <g transform="translate(174, 80)">
          <circle cx="0" cy="-4" r="3" fill="#e2e8f0"/>
          <rect x="-2.5" y="-1" width="5" height="6" fill="#a78bfa" rx="1"/>
          <line x1="-2" y1="5" x2="-3" y2="10" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="2" y1="5" x2="3" y2="10" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="-2" y1="0" x2="-5" y2="-3" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="2" y1="0" x2="5" y2="-3" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round"/>
        </g>

        {/* ── 측정 거리 라벨 (중앙 하단) ── */}
        {/* 측정 화살표: 출발선~착지 */}
        <line x1="40" y1="107" x2="171" y2="107"
          stroke="#a78bfa" strokeWidth="1" opacity="0.5"/>
        <line x1="40" y1="104" x2="40" y2="110" stroke="#a78bfa" strokeWidth="1" opacity="0.5"/>
        <line x1="171" y1="104" x2="171" y2="110" stroke="#a78bfa" strokeWidth="1" opacity="0.5"/>
        <rect x="87" y="110" width="40" height="13" rx="3"
          fill="rgba(15,23,42,0.92)" stroke="#a78bfa" strokeWidth="0.9"/>
        <text x="107" y="116.5" fill="#c4b5fd" fontSize="7" fontWeight="900"
          textAnchor="middle" dominantBaseline="middle" alignmentBaseline="middle">측정 거리</text>

        {/* 보조 설명 제거 — SVG와 PROCEDURE에서 충분히 전달됨 */}
      </svg>
    );
  }

  return (
    <div style={{ textAlign:'center', color:'#334155' }}>
      <div style={{ fontSize:24, marginBottom:4 }}>🖼</div>
      <div style={{ fontSize:9 }}>Test Guide Image</div>
    </div>
  );
};


const PhysicalTestDetail = ({ test, records, boardData, onSaveBoardData, squad, onBack, onSaveRecords, onDeleteSession, onDeleteTest, attributeDefs, setSquad, physicalDirtyRef }) => {
  const today = new Date().toISOString().slice(0, 10);

  // ── 보드판 state (전술/훈련과 동일 구조) — boardData에서 복원 ──
  const [physCuts, setPhysCuts] = React.useState(() => boardData?.cuts || [createEmptyCut()]);
  const [physCurrentCut, setPhysCurrentCut] = React.useState(() => boardData?.currentCut || 0);
  // v43: 피지컬 보드 Undo 히스토리
  const [physHistory, setPhysHistory] = React.useState([]);
  const pushPhysHistory = (snapshot) => setPhysHistory(h => { const n=[...h, snapshot]; if(n.length>10)n.shift(); return n; });
  const undoPhys = () => {
    if (physHistory.length === 0) return;
    const prev = physHistory[physHistory.length - 1];
    setPhysHistory(h => h.slice(0, -1));
    setPhysCuts(prev.cuts);
    setPhysCurrentCut(prev.currentCut);
  };
  const [physSelected, setPhysSelected] = React.useState(null);
  const [physTool, setPhysTool] = React.useState('select');

  // 테스트 정보 카드 펼치기/숨기기 (localStorage 유지)
  const [infoExpanded, setInfoExpanded] = React.useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('physCardExpanded') || '{}');
      return saved[test.id] ?? false;
    } catch { return false; }
  });
  const toggleInfo = () => {
    setInfoExpanded(prev => {
      const next = !prev;
      try {
        const saved = JSON.parse(localStorage.getItem('physCardExpanded') || '{}');
        localStorage.setItem('physCardExpanded', JSON.stringify({ ...saved, [test.id]: next }));
      } catch {}
      return next;
    });
  };
  const [physAnnColor, setPhysAnnColor] = React.useState('#fbbf24');
  const [physDrawing, setPhysDrawing] = React.useState(null);
  const [physPlaying, setPhysPlaying] = React.useState(false);
  // v37: 오브젝트별 기본 색상
  const [physObjColors, setPhysObjColors] = React.useState({
    playerColor1: '#e11d48', playerColor2: '#ffffff', playerTextColor: '#111827',
    ballColor: '#ffffff', coneColor: '#f97316', hurdleColor: '#eab308', goalColor: '#ffffff',
  });
  const [physProgress, setPhysProgress] = React.useState(0);
  const [physSpeed, setPhysSpeed] = React.useState(1);
  const [physPathVisible, setPhysPathVisible] = React.useState(new Set());
  const [defaultBallColor2] = React.useState('#ffffff');
  const [defaultConeColor2] = React.useState('#f97316');
  const [defaultHurdleColor2] = React.useState('#eab308');
  const [defaultGoalColor2] = React.useState('#ffffff');
  const physSvgRef = React.useRef(null);
  const physDragRef = React.useRef(null);
  const physDragCommitted = React.useRef(false);
  const physPointerStart = React.useRef(null);
  const physRafRef = React.useRef(null);
  const physLastTime = React.useRef(null);

  // v43: Ctrl+Z 단축키
  React.useEffect(() => {
    const handler = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undoPhys(); } };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [physHistory]);

  // v36: 보드 데이터 자동 저장 (cuts/currentCut 변경 시)
  React.useEffect(() => {
    if (onSaveBoardData) {
      onSaveBoardData({ cuts: physCuts, currentCut: physCurrentCut });
    }
  }, [physCuts, physCurrentCut]);

  // ── 애니메이션 ──
  React.useEffect(() => {
    if (!physPlaying) { cancelAnimationFrame(physRafRef.current); physLastTime.current = null; return; }
    const loop = (ts) => {
      if (!physLastTime.current) physLastTime.current = ts;
      const dt = (ts - physLastTime.current) / 1000;
      physLastTime.current = ts;
      setPhysProgress(prev => {
        const next = prev + dt * physSpeed;
        if (next >= physCuts.length - 1) { setPhysPlaying(false); return physCuts.length - 1; }
        return next;
      });
      physRafRef.current = requestAnimationFrame(loop);
    };
    physRafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(physRafRef.current);
  }, [physPlaying, physSpeed, physCuts.length]);

  const handlePhysPlay = () => {
    if (physCuts.length < 2) return;
    if (physProgress >= physCuts.length - 1) setPhysProgress(0);
    setPhysPlaying(true);
  };

  // 현재 표시 컷
  const displayPhysCut = physPlaying ? Math.min(Math.floor(physProgress), physCuts.length - 1) : physCurrentCut;
  const cut = physCuts[displayPhysCut] || {};

  // 보간
  const getPhysDisplay = (key, id) => {
    if (!physPlaying || physCuts.length < 2) return physCuts[physCurrentCut]?.[key]?.[id];
    const i = Math.min(Math.floor(physProgress), physCuts.length - 2);
    const t = physProgress - i;
    const a = physCuts[i]?.[key]?.[id];
    const b = physCuts[i+1]?.[key]?.[id];
    if (!a) return undefined;
    if (!b) return a;
    return { ...a, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };

  // ── SVG 헬퍼 ──
  const physGetSVGPoint = (evt) => {
    const svg = physSvgRef.current; if (!svg) return {x:0,y:0};
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const m = svg.getScreenCTM(); if (!m) return {x:0,y:0};
    return pt.matrixTransform(m.inverse());
  };

  const physStartDrag = (type, id, evt) => {
    if (physPlaying || physTool !== 'select') return;
    evt.stopPropagation();
    const p = physGetSVGPoint(evt);
    const keyMap = { player:'players', ball:'balls', cone:'cones', hurdle:'hurdles', goal:'goals', ladder:'ladders', pole:'poles', annotation:'annotations' };
    const key = keyMap[type];
    const obj = physCuts[physCurrentCut]?.[key]?.[id];
    if (!obj) return;
    physDragRef.current = { type, id, key, offsetX: p.x - (obj.x||0), offsetY: p.y - (obj.y||0) };
    physDragCommitted.current = false;
    physPointerStart.current = { x: p.x, y: p.y, type, id };
    setPhysSelected({ type, id });
    // bringToFront
    setPhysCuts(prev => {
      const next = [...prev];
      const c2 = { ...next[physCurrentCut] };
      const map = { ...(c2[key]||{}) };
      const item = map[id]; delete map[id]; map[id] = item;
      c2[key] = map; next[physCurrentCut] = c2; return next;
    });
  };

  const physOnPointerDown = (evt) => {
    if (physPlaying) return;
    const p = physGetSVGPoint(evt);
    if (physTool === 'rect' || physTool === 'ellipse') { setPhysDrawing({ kind: physTool, startX:p.x, startY:p.y, endX:p.x, endY:p.y }); return; }
    if (physTool === 'pen') { setPhysDrawing({ kind:'pen', points:[{x:p.x,y:p.y}] }); return; }
    if (physTool === 'arrow') { setPhysDrawing({ kind:'arrow', startX:p.x, startY:p.y, endX:p.x, endY:p.y }); return; }
    if (physTool === 'select') setPhysSelected(null);
  };

  // v43: 피지컬 보드 리사이즈 핸들
  const physStartResize = (id, handle, evt) => {
    evt.stopPropagation();
    const obj = physCuts[physCurrentCut]?.annotations?.[id];
    if (!obj) return;
    physDragRef.current = {
      type: 'annotation', id, key: 'annotations', mode: 'resize', handle,
      startX: obj.x, startY: obj.y, startW: obj.w, startH: obj.h,
    };
    physDragCommitted.current = true;
    setPhysSelected({ type: 'annotation', id });
  };

  const physOnPointerMove = (evt) => {
    const p = physGetSVGPoint(evt);
    if (physDrawing) {
      if (physDrawing.kind === 'rect' || physDrawing.kind === 'ellipse') setPhysDrawing({ ...physDrawing, endX:p.x, endY:p.y });
      else if (physDrawing.kind === 'pen') setPhysDrawing({ ...physDrawing, points:[...physDrawing.points,{x:p.x,y:p.y}] });
      else if (physDrawing.kind === 'arrow') setPhysDrawing({ ...physDrawing, endX:p.x, endY:p.y });
      return;
    }
    const d = physDragRef.current; if (!d) return;
    if (d.mode === 'resize') {
      // 전술탭과 동일한 리사이즈 로직
      const { startX, startY, startW, startH, handle } = d;
      let nx = startX, ny = startY, nw = startW, nh = startH;
      if (handle === 'se') { nw = Math.max(10, p.x - startX); nh = Math.max(10, p.y - startY); }
      else if (handle === 'sw') { nx = Math.min(p.x, startX + startW - 10); nw = startX + startW - nx; nh = Math.max(10, p.y - startY); }
      else if (handle === 'ne') { nw = Math.max(10, p.x - startX); ny = Math.min(p.y, startY + startH - 10); nh = startY + startH - ny; }
      else if (handle === 'nw') { nx = Math.min(p.x, startX + startW - 10); ny = Math.min(p.y, startY + startH - 10); nw = startX + startW - nx; nh = startY + startH - ny; }
      else if (handle === 'n') { ny = Math.min(p.y, startY + startH - 10); nh = startY + startH - ny; }
      else if (handle === 's') { nh = Math.max(10, p.y - startY); }
      else if (handle === 'e') { nw = Math.max(10, p.x - startX); }
      else if (handle === 'w') { nx = Math.min(p.x, startX + startW - 10); nw = startX + startW - nx; }
      setPhysCuts(prev => {
        const n=[...prev]; const c2={...n[physCurrentCut]};
        c2.annotations={...c2.annotations,[d.id]:{...c2.annotations[d.id],x:nx,y:ny,w:nw,h:nh}};
        n[physCurrentCut]=c2; return n;
      });
      return;
    }
    const dx = p.x - physPointerStart.current?.x || 0, dy = p.y - physPointerStart.current?.y || 0;
    if (!physDragCommitted.current && Math.hypot(dx,dy) > 4) physDragCommitted.current = true;
    if (!physDragCommitted.current) return;
    setPhysCuts(prev => {
      const next = [...prev];
      const c2 = { ...next[physCurrentCut] };
      const map = { ...(c2[d.key]||{}) };
      map[d.id] = { ...map[d.id], x: clamp(p.x - d.offsetX, 10, FW-10), y: clamp(p.y - d.offsetY, 10, FH-10) };
      c2[d.key] = map; next[physCurrentCut] = c2; return next;
    });
  };

  const physOnPointerUp = () => {
    if (physDrawing) {
      // 히스토리 저장
      pushPhysHistory({ cuts: JSON.parse(JSON.stringify(physCuts)), currentCut: physCurrentCut });
      const ann = { id: uid() };
      if (physDrawing.kind === 'rect' || physDrawing.kind === 'ellipse') {
        const w = Math.abs(physDrawing.endX - physDrawing.startX), h = Math.abs(physDrawing.endY - physDrawing.startY);
        if (w > 6 && h > 6) {
          const newAnn = { ...ann, kind: physDrawing.kind, x: Math.min(physDrawing.startX, physDrawing.endX), y: Math.min(physDrawing.startY, physDrawing.endY), w, h, stroke: physAnnColor, fill: physAnnColor, opacity: 0.25 };
          setPhysCuts(prev => { const n=[...prev]; const c2={...n[physCurrentCut]}; c2.annotations={...(c2.annotations||{}),[ann.id]:newAnn}; n[physCurrentCut]=c2; return n; });
        }
      } else if (physDrawing.kind === 'pen' && physDrawing.points.length >= 2) {
        const newAnn = { ...ann, kind:'pen', points: physDrawing.points, stroke: physAnnColor, strokeWidth:3 };
        setPhysCuts(prev => { const n=[...prev]; const c2={...n[physCurrentCut]}; c2.annotations={...(c2.annotations||{}),[ann.id]:newAnn}; n[physCurrentCut]=c2; return n; });
      } else if (physDrawing.kind === 'arrow') {
        const dx=physDrawing.endX-physDrawing.startX, dy=physDrawing.endY-physDrawing.startY;
        if (Math.hypot(dx,dy) > 8) {
          const newAnn = { ...ann, kind:'arrow', x:physDrawing.startX, y:physDrawing.startY, x2:physDrawing.endX, y2:physDrawing.endY, stroke:physAnnColor, strokeWidth:3 };
          setPhysCuts(prev => { const n=[...prev]; const c2={...n[physCurrentCut]}; c2.annotations={...(c2.annotations||{}),[ann.id]:newAnn}; n[physCurrentCut]=c2; return n; });
        }
      }
      setPhysDrawing(null); setPhysTool('select'); return;
    }
    physDragRef.current = null; physDragCommitted.current = false; physPointerStart.current = null;
  };

  const addPhysObject = (type) => {
    pushPhysHistory({ cuts: JSON.parse(JSON.stringify(physCuts)), currentCut: physCurrentCut });
    const id = uid();
    const x = clamp(FIELD_W*(0.25+Math.random()*0.5), 30, FIELD_W-30);
    const y = clamp(FIELD_H*(0.25+Math.random()*0.5), 30, FIELD_H-30);
    const obj = type === 'player' ? { id, team:'A', number:'?', name:'', x, y, role:'' }
      : type === 'ball' ? { id, x, y, color: defaultBallColor2 }
      : type === 'cone' ? { id, x, y, color: defaultConeColor2 }
      : type === 'hurdle' ? { id, x, y, color: defaultHurdleColor2, rotation:0 }
      : { id, x, y, color: defaultGoalColor2, rotation:0 };
    const keyMap = { player:'players', ball:'balls', cone:'cones', hurdle:'hurdles', goal:'goals', ladder:'ladders', pole:'poles' };
    setPhysCuts(prev => {
      const n=[...prev]; const c2={...n[physCurrentCut]};
      c2[keyMap[type]] = { ...(c2[keyMap[type]]||{}), [id]: obj };
      n[physCurrentCut]=c2; return n;
    });
    setPhysSelected({ type, id });
  };

  const deletePhysSelected = () => {
    if (!physSelected) return;
    pushPhysHistory({ cuts: JSON.parse(JSON.stringify(physCuts)), currentCut: physCurrentCut });
    const keyMap = { player:'players', ball:'balls', cone:'cones', hurdle:'hurdles', goal:'goals', ladder:'ladders', pole:'poles', annotation:'annotations' };
    const key = keyMap[physSelected.type];
    if (!key) return;
    setPhysCuts(prev => prev.map((c2, idx) => {
      if (idx < physCurrentCut) return c2;
      const { [physSelected.id]:_, ...rest } = (c2[key]||{});
      return { ...c2, [key]: rest };
    }));
    setPhysSelected(null);
  };

  const addPhysCut = () => {
    if (physCuts.length >= MAX_CUTS) return;
    const newCut = JSON.parse(JSON.stringify(physCuts[physCurrentCut]));
    setPhysCuts(prev => { const n=[...prev]; n.splice(physCurrentCut+1, 0, newCut); return n; });
    setPhysCurrentCut(physCurrentCut+1);
  };

  const removePhysCut = (idx) => {
    if (physCuts.length <= 1) return;
    setPhysCuts(prev => prev.filter((_,i)=>i!==idx));
    setPhysCurrentCut(Math.min(physCurrentCut, physCuts.length-2));
  };

  // ── 기록 state ──
  const [expandedDates, setExpandedDates] = React.useState(() => {
    const dates = Object.keys(records).sort().reverse();
    return new Set(dates.slice(0,1));
  });
  const [sessionRows, setSessionRows] = React.useState(() => {
    const copy = {};
    Object.entries(records).forEach(([d,rows]) => { copy[d] = rows ? [...rows] : []; });
    return copy;
  });
  const [newDateInput, setNewDateInput] = React.useState(today);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [showDirtyConfirm, setShowDirtyConfirm] = React.useState(false);
  const [showApplyModal, setShowApplyModal] = React.useState(false);
  const [applyDate, setApplyDate] = React.useState('');
  const [applyAttrKey, setApplyAttrKey] = React.useState('');
  const [applyBasis, setApplyBasis] = React.useState('name');
  // v43: 필드 라벨 인라인 수정
  const [editingField, setEditingField] = React.useState(null); // { key, value }
  const [localFields, setLocalFields] = React.useState(() => test.fields.map(f => ({ ...f }))); // 'name' | 'number'

  const allDates = Object.keys(sessionRows).sort().reverse();

  const toggleDate = (d) => setExpandedDates(prev => { const n=new Set(prev); n.has(d)?n.delete(d):n.add(d); return n; });
  const addNewDate = () => {
    if (!newDateInput) return;
    if (!sessionRows[newDateInput]) setSessionRows(prev => ({...prev,[newDateInput]:[]}));
    setExpandedDates(prev => new Set([...prev, newDateInput]));
  };
  const addRow = (date) => setSessionRows(prev => ({
    ...prev,
    [date]: [...(prev[date]||[]), {
      id:`row_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
      playerName:'', playerNumber:'',
      ...Object.fromEntries(localFields.map(f=>[f.key,''])),
    }],
  }));
  const updateRow = (date, rowId, field, value) => setSessionRows(prev => ({
    ...prev,
    [date]: (prev[date]||[]).map(r => {
      if (r.id !== rowId) return r;
      const updated = { ...r, [field]: value };
      // 30m Sprint: trial1/trial2 → best 자동계산
      if ((field==='trial1'||field==='trial2') && 'best' in r) {
        const v1=parseFloat(field==='trial1'?value:r.trial1), v2=parseFloat(field==='trial2'?value:r.trial2);
        const vals=[v1,v2].filter(v=>!isNaN(v));
        if (vals.length>0) updated.best = String(test.lowerIsBetter?Math.min(...vals):Math.max(...vals));
      }
      // 505 COD: left/right → average/asymmetry 자동계산
      if (field==='left' || field==='right') {
        const l = parseFloat(field==='left' ? value : r.left);
        const rr = parseFloat(field==='right' ? value : r.right);
        if (!isNaN(l) && !isNaN(rr)) {
          updated.average = String(((l + rr) / 2).toFixed(3));
          const faster = Math.min(l, rr);
          const slower = Math.max(l, rr);
          updated.asymmetry = String(((slower - faster) / faster * 100).toFixed(1));
        }
      }
      // RSA: s1~s6 → best/decrement 자동계산
      if (['s1','s2','s3','s4','s5','s6'].includes(field)) {
        const vals = ['s1','s2','s3','s4','s5','s6'].map(k => parseFloat(k===field ? value : r[k])).filter(v => !isNaN(v));
        if (vals.length > 0) {
          const best = Math.min(...vals);
          updated.best = String(best.toFixed(3));
          const sum = vals.reduce((a, b) => a + b, 0);
          updated.decrement = String(((sum / (best * vals.length) - 1) * 100).toFixed(2));
        }
      }
      // 30-15 IFT: startSpeed / stage → vift 자동계산
      if (field === 'startSpeed' || field === 'stage') {
        const sp = parseFloat(field === 'startSpeed' ? value : (r.startSpeed || '8'));
        const st = parseFloat(field === 'stage' ? value : r.stage);
        if (!isNaN(sp) && !isNaN(st)) {
          updated.vift = String((sp + (st - 1) * 0.5).toFixed(1));
        }
      }
      return updated;
    }),
  }));
  const removeRow = (date, rowId) => setSessionRows(prev => ({...prev,[date]:(prev[date]||[]).filter(r=>r.id!==rowId)}));
  const saveAll = () => Object.entries(sessionRows).forEach(([date,rows]) => onSaveRecords(date,rows));

  // ── v181: 이탈 경고 guard ──
  // records(prop)와 sessionRows를 비교해 저장되지 않은 변경이 있는지 판단
  const isDirty = (() => {
    try {
      const savedKeys = Object.keys(records).sort();
      const editKeys = Object.keys(sessionRows).sort();
      if (JSON.stringify(savedKeys) !== JSON.stringify(editKeys)) return true;
      for (const date of editKeys) {
        const savedRows = records[date] || [];
        const editRows = sessionRows[date] || [];
        if (JSON.stringify(savedRows) !== JSON.stringify(editRows)) return true;
      }
      return false;
    } catch { return false; }
  })();

  const DIRTY_MSG = '아직 저장되지 않은 기록이 있습니다.\n기록 저장 버튼을 먼저 눌러 저장하지 않으면 입력한 기록이 사라질 수 있습니다.\n\n계속 이동하시겠습니까?';

  // isDirty를 외부 ref에 동기화 (탭 전환 guard용)
  React.useEffect(() => {
    if (physicalDirtyRef) physicalDirtyRef.current = isDirty;
    return () => { if (physicalDirtyRef) physicalDirtyRef.current = false; };
  }, [isDirty, physicalDirtyRef]);

  const guardedBack = () => {
    if (isDirty) {
      // iframe sandbox에서 window.confirm 대신 커스텀 방식 사용
      // React state로 confirm 대화상자를 표시
      setShowDirtyConfirm(true);
    } else {
      onBack();
    }
  };
  const deleteDate = (date) => {
    setSessionRows(prev => { const n={...prev}; delete n[date]; return n; });
    onDeleteSession(date);
    setExpandedDates(prev => { const n=new Set(prev); n.delete(date); return n; });
  };

  // ── 선수단 적용 ──
  const doApply = () => {
    if (!applyAttrKey || !applyDate || !setSquad) return;
    const rows = sessionRows[applyDate] || [];
    let applied = 0;
    const skippedNames = [];

    setSquad(prev => prev.map(player => {
      const match = rows.find(r => {
        if (applyBasis === 'name') return r.playerName && r.playerName.trim() === player.name;
        return r.playerNumber && r.playerNumber.trim() === String(player.number);
      });
      if (!match) {
        // 기록 없는 선수 → 기존 값 그대로 유지
        skippedNames.push(player.name || `#${player.number}`);
        return player;
      }
      const fieldKey = test?.applyFieldKey;
      const rawVal = fieldKey ? match[fieldKey] : (match.best || match.trial1);
      const bestVal = parseFloat(rawVal || '');
      if (isNaN(bestVal)) {
        skippedNames.push(player.name || `#${player.number}`);
        return player;
      }
      const attrDef = (attributeDefs||[]).find(a => a.key === applyAttrKey);
      let score = Math.round(bestVal);
      if (attrDef) {
        const { min1, min20, lowerIsBetter } = attrDef;
        const clamped = lowerIsBetter ? Math.max(min20,Math.min(min1,bestVal)) : Math.max(min1,Math.min(min20,bestVal));
        score = Math.round(1 + 19*(lowerIsBetter?(min1-clamped)/(min1-min20):(clamped-min1)/(min20-min1)));
      }
      applied++;
      return { ...player, attributes: { ...(player.attributes||{}), [applyAttrKey]: Math.max(1,Math.min(20,score)) } };
    }));

    setShowApplyModal(false);
    // 결과 알림
    const attrLabel = (attributeDefs||[]).find(a=>a.key===applyAttrKey)?.label || applyAttrKey;
    let msg = `✅ [${applyDate}] 기록 → [${attrLabel}] 적용 완료\n\n`;
    msg += `· 업데이트: ${applied}명\n`;
    if (skippedNames.length > 0) {
      msg += `· 기록 없어 유지: ${skippedNames.length}명`;
      if (skippedNames.length <= 5) msg += ` (${skippedNames.join(', ')})`;
    }
    alert(msg);
  };

  // 오브젝트 ID 목록
  const playerIds = Object.keys(cut.players||{});
  const ballIds = Object.keys(cut.balls||{});
  const coneIds = Object.keys(cut.cones||{});
  const hurdleIds = Object.keys(cut.hurdles||{});
  const goalIds = Object.keys(cut.goals||{});
  const annIds = Object.keys(cut.annotations||{});

  const selObj = physSelected ? (() => {
    const c2 = physCuts[physCurrentCut];
    if (physSelected.type==='player') return c2.players?.[physSelected.id];
    if (physSelected.type==='ball') return c2.balls?.[physSelected.id];
    if (physSelected.type==='cone') return c2.cones?.[physSelected.id];
    if (physSelected.type==='hurdle') return c2.hurdles?.[physSelected.id];
    if (physSelected.type==='goal') return c2.goals?.[physSelected.id];
    if (physSelected.type==='ladder') return c2.ladders?.[physSelected.id];
    if (physSelected.type==='pole') return c2.poles?.[physSelected.id];
    if (physSelected.type==='annotation') return c2.annotations?.[physSelected.id];
    return null;
  })() : null;

  return (
    <div style={{ display:'flex', flex:1, minHeight:0, overflow:'hidden' }}>
      {/* ═══ 새 레이아웃: 측정 기록 중심 UI ═══ */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', minHeight:0, overflow:'hidden', background:'#0f172a' }}>

        {/* ── 상단 헤더 바 ── */}
        <div style={{ display:'flex', alignItems:'center', gap:12, padding:'14px 20px 12px', borderBottom:'1px solid rgba(148,163,184,0.1)', flexShrink:0 }}>
          <button onClick={() => guardedBack()}
            style={{ display:'flex', alignItems:'center', gap:5, padding:'6px 12px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:7, color:'#94a3b8', fontSize:11, fontWeight:700, cursor:'pointer', whiteSpace:'nowrap' }}>
            ← 목록
          </button>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:16, fontWeight:900, color:'#f1f5f9', letterSpacing:0.3, lineHeight:1.2 }}>{test.icon} {getTestDisplayName(test)}</div>
          </div>
          {(attributeDefs||[]).length > 0 && allDates.length > 0 && (
            <button style={physStyles.applyBtn} onClick={() => {
              setApplyDate(allDates[0]);
              const defaultKey = test.applyAttributeKey || (attributeDefs||[])[0]?.key || '';
              setApplyAttrKey(defaultKey);
              setShowApplyModal(true);
            }}>
              📥 선수단에 적용
            </button>
          )}
          {test.category === 'custom' && (
            <button style={physStyles.deleteTestBtn} onClick={() => setShowDeleteConfirm(true)}>
              🗑 테스트 삭제
            </button>
          )}
        </div>

        {/* ── 테스트 정보 카드 (토글) ── */}
        <div style={{ padding:'0 20px 14px', flexShrink:0 }}>
          {(() => {
            const testContent = {
              'test_sprint_30': { description:'30m Sprint는 선수가 직선 구간을 최대 속도로 질주하는 시간을 측정하는 테스트입니다. 기록은 낮을수록 우수하며, 같은 조건에서 반복 측정해 선수의 스피드 변화를 추적할 수 있습니다.', equipment:['30m 직선 구간','콘 또는 라인 마커','스톱워치 또는 타이밍 게이트','기록지 또는 앱'], procedure:['선수를 출발선 뒤에 준비시킵니다.','신호에 맞춰 30m 구간을 최대 속도로 질주합니다.','출발부터 30m 도착선 통과까지의 시간을 기록합니다.','필요 시 2~3회 측정 후 가장 좋은 기록을 사용합니다.'], note:'Straight-line max speed test' },
              'test_acceleration_10m': { description:'10m Sprint는 짧은 직선 구간에서 선수가 얼마나 빠르게 가속하는지 측정합니다. 초반 가속 능력을 확인하는 데 사용됩니다. 기록은 낮을수록 우수합니다.', equipment:['10m 직선 구간','콘 또는 라인 마커','스톱워치 또는 타이밍 게이트','기록지 또는 앱'], procedure:['선수를 출발선 뒤에 준비시킵니다.','신호에 맞춰 10m 구간을 최대한 빠르게 가속하며 질주합니다.','출발부터 10m 도착선 통과까지의 시간을 기록합니다.','필요 시 2~3회 측정 후 가장 좋은 기록을 사용합니다.'], note:'Short acceleration test' },
              'test_505_cod': { description:'505 COD는 짧은 거리에서 감속·180도 방향전환·재가속 능력을 측정합니다. 좌우 방향을 각각 측정하여 평균 기록과 비대칭 정도를 확인합니다. 기록은 낮을수록 우수합니다.', equipment:['직선 15m 구간','출발선·10m 라인·15m 방향전환선 마커','스톱워치 또는 타이밍 게이트','기록지 또는 앱'], procedure:['선수를 출발선 뒤에 준비시킵니다.','출발선에서 15m 방향전환선까지 전력 질주합니다.','15m 지점에서 180도 방향전환합니다.','5m를 되돌아와 10m 라인을 통과하는 시간을 기록합니다.','왼쪽·오른쪽 방향전환을 각각 측정합니다.'], note:'180° change of direction test · left & right' },
              'test_30_15_ift': { description:'30-15 IFT는 A-B-C 구간(총 40m) 왕복 달리기로 간헐적 지구력을 평가합니다. beep 리듬에 맞춰 pacing을 유지하며 30초 달리기·15초 회복을 반복합니다. 마지막 완료 stage 속도로 VIFT를 산출합니다.', equipment:['A~B 20m + B~C 20m 구간 설치 (콘 또는 마커)','A/C 바깥 3m recovery zone 표시','30-15 IFT 오디오 비프 파일','스피커 또는 오디오 재생 장치','기록지 또는 앱'], procedure:['A~B = 20m, B~C = 20m 구간을 설치하고 A/C 바깥에 3m recovery zone을 표시합니다.','선수를 A 라인에 준비시킵니다.','beep 신호에 맞춰 A→B→C→B→A 순서로 리듬을 유지하며 왕복합니다.','30초 달리기 후 15초 passive recovery를 실시합니다.','stage마다 속도가 증가하며 반복합니다.','beep 리듬을 유지하지 못하면 테스트가 종료됩니다.','마지막 완료 stage 속도를 기반으로 VIFT를 확인합니다.'], note:'Intermittent fitness · 30s run / 15s rest · VIFT' },
              'test_rsa_6x30': { description:'RSA Test는 30m 스프린트를 6회 반복하여 반복 고강도 질주 능력을 평가합니다. Best 기록과 Decrement(저하율)를 함께 확인합니다. 동일한 recovery protocol을 일관되게 적용해야 합니다.', equipment:['30m 직선 구간','콘 또는 라인 마커','스톱워치 또는 타이밍 게이트','회복 시간 타이머','기록지 또는 앱'], procedure:['선수를 출발선 뒤에 준비시킵니다.','신호에 맞춰 30m 최대 속도로 질주합니다.','각 sprint 후 20초 passive recovery를 실시합니다.','총 6회 반복합니다.','모든 기록 입력 후 Best 및 Decrement를 확인합니다.'], note:'6 × 30m repeated sprint test' },
              'test_broad_jump': { description:'Standing Broad Jump는 제자리 최대 멀리 점프 거리로 하지 수평 파워를 평가합니다. 장비가 거의 없어 현장 적용이 쉽고, sprint·acceleration과 연관성이 높습니다. 거리가 멀수록 우수합니다.', equipment:['평평하고 미끄럽지 않은 점프 공간','출발선 라인 테이프 또는 콘','거리 측정용 줄자','기록지 또는 앱'], procedure:['양발 앞부분(발끝)을 시작선에 맞추고 어깨 너비로 섭니다.','팔을 뒤로 스윙하며 무릎을 굽혀 반동을 준비합니다.','팔을 앞으로 강하게 스윙하면서 최대한 멀리 점프합니다.','착지 시 양발이 동시에 닿아야 하며 손을 짚으면 무효입니다.','출발선부터 착지 지점(가장 뒤쪽)까지의 거리를 측정합니다.','2~3회 시도 후 최고 기록을 사용합니다.'], note:'Standing horizontal power test' },
            };
            const tc = testContent[test.id];
            const hasContent = !!tc;
            return (
              <div style={{ background:'rgba(15,23,42,0.6)', border:'1px solid rgba(148,163,184,0.1)', borderRadius:12, overflow:'hidden' }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 16px', cursor:'pointer' }} onClick={toggleInfo}>
                  <div style={{ fontSize:11, color:'#64748b', fontStyle:'italic', flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {hasContent ? tc.note : '—'}
                  </div>
                  <button style={{ background:'none', border:'1px solid rgba(148,163,184,0.2)', borderRadius:6, color:'#64748b', fontSize:10, fontWeight:700, padding:'3px 9px', cursor:'pointer', whiteSpace:'nowrap', marginLeft:10 }}>
                    {infoExpanded ? '▲ 숨기기' : 'ⓘ 자세히'}
                  </button>
                </div>
                {infoExpanded && (
                  <div style={{ borderTop:'1px solid rgba(148,163,184,0.08)', display:'flex', gap:16, padding:'16px 18px', maxHeight:360 }}>
                    <div style={{ flex:1, minWidth:0, overflowY:'auto', maxHeight:'100%', paddingRight:6, WebkitOverflowScrolling:'touch' }}>
                      <div style={{ fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>TEST DESCRIPTION</div>
                      <div style={{ fontSize:12.5, color:'#cbd5e1', lineHeight:1.7, marginBottom:14 }}>{hasContent ? tc.description : '—'}</div>
                      <div style={{ fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>EQUIPMENT</div>
                      <div style={{ marginBottom:14 }}>
                        {(hasContent ? tc.equipment : []).map((item, i) => (
                          <div key={i} style={{ display:'flex', gap:8, fontSize:12, color:'#cbd5e1', lineHeight:1.7 }}>
                            <span style={{ color:'#64748b', flexShrink:0 }}>-</span><span>{item}</span>
                          </div>
                        ))}
                      </div>
                      {hasContent && (
                        <>
                          <div style={{ fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>PROCEDURE</div>
                          <div>
                            {tc.procedure.map((step, i) => (
                              <div key={i} style={{ display:'flex', gap:8, fontSize:12, color:'#cbd5e1', lineHeight:1.7, marginBottom:2 }}>
                                <span style={{ color:'#94a3b8', fontWeight:700, flexShrink:0, minWidth:14 }}>{i+1}.</span>
                                <span style={{ flex:1 }}>{step}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    <div style={{ width:'56%', minWidth:280, maxWidth:600, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', background:'rgba(30,41,59,0.7)', border:'1px solid rgba(148,163,184,0.15)', borderRadius:10, padding:12, overflow:'hidden' }}>
                      <PhysicalTestDiagram testId={test.id} />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

                <div style={{ flex:1, overflowY:'auto', minHeight:0 }}>
        {/* 기록표 */}
        <div style={{ padding:'14px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14 }}>
            <div style={{ fontSize:13, fontWeight:800, color:'#f1f5f9' }}>📅 측정 기록</div>
            <div style={{ flex:1 }} />
            <input type="date" value={newDateInput} onChange={e=>setNewDateInput(e.target.value)}
              style={{ ...physStyles.miniInput, width:'auto', padding:'5px 8px' }} />
            <button onClick={addNewDate}
              style={{ padding:'5px 10px', background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.3)', borderRadius:6, color:'#4ade80', fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4, whiteSpace:'nowrap' }}>
              <Plus size={11}/> 측정일 추가
            </button>
          </div>

          {allDates.length === 0 && (
            <div style={{ textAlign:'center', color:'#475569', fontSize:12, padding:'20px 0' }}>
              측정일을 추가하고 선수 기록을 입력해보세요
            </div>
          )}

          {allDates.map(date => {
            const rows = sessionRows[date]||[];
            const isOpen = expandedDates.has(date);
            return (
              <div key={date} style={{ marginBottom:8, border:'1px solid rgba(148,163,184,0.14)', borderRadius:10, overflow:'hidden' }}>
                <div onClick={()=>toggleDate(date)}
                  style={{ display:'flex', alignItems:'center', padding:'9px 12px', background:'rgba(30,41,59,0.65)', cursor:'pointer', userSelect:'none', gap:6 }}>
                  <span style={{ fontSize:11, fontWeight:800, color:'#cbd5e1' }}>📅 {date}</span>
                  <span style={{ fontSize:10, color:'#64748b' }}>{rows.length}명</span>
                  <span style={{ marginLeft:'auto', color:'#64748b', fontSize:11, transform: isOpen?'rotate(90deg)':'rotate(0deg)', transition:'transform 0.15s' }}>▶</span>
                  <button onClick={e=>{e.stopPropagation();saveAll();}}
                    style={{ padding:'2px 7px', background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.3)', borderRadius:4, color:'#4ade80', fontSize:9, fontWeight:700, cursor:'pointer' }}>기록 저장</button>
                  <button onClick={e=>{e.stopPropagation();deleteDate(date);}}
                    style={{ padding:'2px 7px', background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:4, color:'#fca5a5', fontSize:9, cursor:'pointer' }}>기록 삭제</button>
                </div>
                {isOpen && (
                  <div style={{ background:'rgba(15,23,42,0.45)' }}>
                    <div style={{ overflowX:'auto' }}>
                      <table style={physStyles.table}>
                        <thead><tr>
                          <th style={{...physStyles.th,width:28}}>#</th>
                          <th style={{...physStyles.th,minWidth:90}}>이름</th>
                          <th style={{...physStyles.th,width:48}}>번호</th>
                          {localFields.map(f=>(
                            <th key={f.key} style={{...physStyles.th,minWidth:95}}>
                              {editingField?.key === f.key ? (
                                <input
                                  autoFocus
                                  value={editingField.value}
                                  onChange={e => setEditingField({ ...editingField, value: e.target.value })}
                                  onBlur={() => {
                                    setLocalFields(prev => prev.map(ff => ff.key === f.key ? { ...ff, label: editingField.value } : ff));
                                    setEditingField(null);
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter' || e.key === 'Escape') e.target.blur();
                                  }}
                                  style={{ width: '80px', background: 'rgba(99,102,241,0.2)', border: '1px solid #6366f1', borderRadius: 4, color: '#f1f5f9', fontSize: 11, padding: '2px 4px', outline: 'none' }}
                                />
                              ) : (
                                <span
                                  title="더블클릭하여 수정"
                                  onDoubleClick={() => setEditingField({ key: f.key, value: f.label })}
                                  style={{ cursor: 'text', borderBottom: '1px dashed rgba(148,163,184,0.3)', paddingBottom: 1 }}
                                >
                                  {f.label}
                                </span>
                              )}
                            </th>
                          ))}
                          <th style={{...physStyles.th,width:30}}></th>
                        </tr></thead>
                        <tbody>
                          {rows.length===0 ? (
                            <tr><td colSpan={3+test.fields.length+1} style={physStyles.emptyRow}>아래 버튼으로 선수를 추가하세요</td></tr>
                          ) : rows.map((row,idx)=>(
                            <tr key={row.id} style={idx%2===0?physStyles.trEven:physStyles.trOdd}>
                              <td style={physStyles.td}>{idx+1}</td>
                              <td style={physStyles.td}>
                                {squad.length>0 ? (
                                  <select value={row.playerName} onChange={e=>{const pl=squad.find(p=>p.name===e.target.value);updateRow(date,row.id,'playerName',e.target.value);if(pl)updateRow(date,row.id,'playerNumber',String(pl.number||''));}} style={physStyles.selectInput}>
                                    <option value="">선택</option>
                                    {squad.map(p=><option key={p.id} value={p.name}>{p.name}</option>)}
                                  </select>
                                ) : (
                                  <input value={row.playerName} onChange={e=>updateRow(date,row.id,'playerName',e.target.value)} placeholder="이름" style={physStyles.cellInput} />
                                )}
                              </td>
                              <td style={physStyles.td}><input value={row.playerNumber} onChange={e=>updateRow(date,row.id,'playerNumber',e.target.value)} placeholder="번호" style={{...physStyles.cellInput,width:38,textAlign:'center'}} /></td>
                              {localFields.map(f=>(
                                <td key={f.key} style={physStyles.td}>
                                  <input type={f.type==='number'?'number':'text'} value={row[f.key]||''} onChange={e=>updateRow(date,row.id,f.key,e.target.value)} placeholder={f.placeholder} style={{...physStyles.cellInput,...(f.key==='best'?{color:test.color,fontWeight:800}:{}),...((f.key==='asymmetry'||f.key==='decrement')&&(()=>{const v=parseFloat(row[f.key]);if(isNaN(v)||row[f.key]==='')return{};if(v<=5)return{borderColor:'#22c55e',color:'#4ade80',background:'rgba(34,197,94,0.10)',boxShadow:'0 0 0 1px rgba(34,197,94,0.20)'};if(v<=10)return{borderColor:'#f59e0b',color:'#fbbf24',background:'rgba(245,158,11,0.10)',boxShadow:'0 0 0 1px rgba(245,158,11,0.20)'};return{borderColor:'#ef4444',color:'#f87171',background:'rgba(239,68,68,0.10)',boxShadow:'0 0 0 1px rgba(239,68,68,0.20)'};})())}} />
                                </td>
                              ))}
                              <td style={physStyles.td}><button onClick={()=>removeRow(date,row.id)} style={physStyles.removeRowBtn}><X size={10}/></button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div style={{ padding:'6px 10px' }}>
                      <button onClick={()=>addRow(date)} style={{ padding:'4px 10px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.18)', borderRadius:5, color:'#cbd5e1', fontSize:10, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                        <Plus size={11}/> 선수 추가
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

        </div>

      {/* ── 모달들 ── */}
      {showDeleteConfirm && (
        <ConfirmModal title="테스트 삭제"
          message={<>커스텀 테스트 <strong style={{color:'#fca5a5'}}>"{test.name}"</strong>을 삭제할까요?<br/><span style={{fontSize:11,color:'#94a3b8'}}>모든 기록이 함께 삭제됩니다.</span></>}
          confirmLabel="삭제" confirmColor="#ef4444"
          onConfirm={()=>{onDeleteTest();setShowDeleteConfirm(false);}}
          onCancel={()=>setShowDeleteConfirm(false)} />
      )}

      {showDirtyConfirm && (
        <ConfirmModal title="저장되지 않은 기록"
          message={<><span style={{color:'#fde047'}}>아직 저장되지 않은 기록이 있습니다.</span><br/><span style={{fontSize:12,color:'#cbd5e1',lineHeight:1.7}}>기록 저장 버튼을 먼저 눌러 저장하지 않으면<br/>입력한 기록이 사라질 수 있습니다.</span><br/><span style={{fontSize:11,color:'#94a3b8'}}>계속 이동하시겠습니까?</span></>}
          confirmLabel="이동" confirmColor="#f97316"
          onConfirm={()=>{setShowDirtyConfirm(false); onBack();}}
          onCancel={()=>setShowDirtyConfirm(false)} />
      )}

      {showApplyModal && (
        <div style={physStyles.modalBackdrop} onClick={()=>setShowApplyModal(false)}>
          <div style={{...physStyles.modal,maxWidth:380}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:15,fontWeight:900,color:'#f1f5f9',marginBottom:4}}>📥 선수단 능력치에 적용</div>
            <div style={{fontSize:11,color:'#64748b',marginBottom:14,lineHeight:1.6}}>
              선택한 날짜의 <strong style={{color:'#fde047'}}>최고 기록(best)</strong>을 능력치 항목에 반영해요.
            </div>

            <div style={{marginBottom:10}}>
              <div style={physStyles.modalLabel}>적용할 측정일</div>
              <select value={applyDate} onChange={e=>setApplyDate(e.target.value)} style={{...physStyles.modalInput,padding:'7px 10px'}}>
                {allDates.map(d=><option key={d} value={d}>{d} ({(sessionRows[d]||[]).length}명)</option>)}
              </select>
            </div>

            <div style={{marginBottom:10}}>
              <div style={physStyles.modalLabel}>적용 기준</div>
              <div style={{display:'flex',gap:6}}>
                {[{k:'name',l:'이름으로 매칭'},{k:'number',l:'번호로 매칭'}].map(({k,l})=>(
                  <button key={k} onClick={()=>setApplyBasis(k)}
                    style={{flex:1,padding:'6px',background:applyBasis===k?'rgba(99,102,241,0.25)':'rgba(30,41,59,0.7)',border:`1px solid ${applyBasis===k?'rgba(99,102,241,0.5)':'rgba(148,163,184,0.2)'}`,borderRadius:6,color:applyBasis===k?'#a5b4fc':'#94a3b8',fontSize:11,fontWeight:700,cursor:'pointer'}}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div style={{marginBottom:14}}>
              <div style={physStyles.modalLabel}>반영할 능력치 항목</div>
              <div style={{display:'flex',flexDirection:'column',gap:4,maxHeight:160,overflowY:'auto'}}>
                {(attributeDefs||[]).map(attr=>(
                  <button key={attr.key} onClick={()=>setApplyAttrKey(attr.key)}
                    style={{padding:'7px 10px',background:applyAttrKey===attr.key?'rgba(34,197,94,0.15)':'rgba(30,41,59,0.7)',border:`1px solid ${applyAttrKey===attr.key?'rgba(34,197,94,0.4)':'rgba(148,163,184,0.15)'}`,borderRadius:6,color:applyAttrKey===attr.key?'#4ade80':'#cbd5e1',fontSize:12,fontWeight:600,cursor:'pointer',textAlign:'left',display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontWeight:800}}>{attr.label}</span>
                    <span style={{fontSize:10,color:'#64748b',marginLeft:'auto'}}>{attr.unit}</span>
                  </button>
                ))}
              </div>
            </div>

            <div style={{display:'flex',gap:6}}>
              <button style={physStyles.modalCancelBtn} onClick={()=>setShowApplyModal(false)}>취소</button>
              <button
                disabled={!applyDate||!applyAttrKey}
                onClick={doApply}
                style={{...physStyles.modalSaveBtn,opacity:applyDate&&applyAttrKey?1:0.5}}>
                적용
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// 피지컬 뷰 스타일
const physStyles = {
  container: { flex:1, overflowY:'auto', background:'#0f172a', padding:'20px 24px', minHeight:0 },
  header: { display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:18 },
  title: { fontSize:22, fontWeight:900, color:'#f1f5f9', fontFamily:"'Bebas Neue', Impact, sans-serif", letterSpacing:1.5 },
  subtitle: { fontSize:12, color:'#64748b', marginTop:2 },
  addBtn: { display:'flex', alignItems:'center', gap:6, padding:'8px 14px', background:'linear-gradient(135deg,#6366f1,#4f46e5)', border:'none', borderRadius:8, color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer' },
  filterRow: { display:'flex', flexWrap:'wrap', gap:6, marginBottom:18 },
  filterBtn: { padding:'5px 10px', background:'rgba(30,41,59,0.6)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:20, color:'#94a3b8', fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:5 },
  filterCount: { background:'rgba(148,163,184,0.15)', padding:'1px 6px', borderRadius:10, fontSize:10 },
  grid: { display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:14 },
  card: { position:'relative', background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.15)', borderRadius:12, padding:'16px 16px 14px 20px', cursor:'pointer', transition:'all 0.18s', overflow:'hidden' },
  cardAccent: { position:'absolute', left:0, top:0, bottom:0, width:4, borderRadius:'12px 0 0 12px' },
  cardIcon: { fontSize:28, marginBottom:8 },
  cardName: { fontSize:14, fontWeight:800, color:'#f1f5f9', marginBottom:5, lineHeight:1.3 },
  cardDesc: { fontSize:11, color:'#64748b', lineHeight:1.5, marginBottom:10 },
  cardMeta: { display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8 },
  catBadge: { padding:'2px 8px', borderRadius:10, fontSize:10, fontWeight:700, border:'1px solid' },
  cardUnit: { fontSize:10, color:'#475569', fontFamily:'monospace' },
  cardStats: { display:'flex', gap:10, fontSize:10, color:'#475569' },
  // 상세 화면
  miniSidebar: { width:180, flexShrink:0, background:'rgba(15,23,42,0.95)', borderRight:'1px solid rgba(148,163,184,0.1)', padding:'14px 12px', display:'flex', flexDirection:'column', overflowY:'auto' },
  backBtn: { padding:'6px 10px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:7, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer', marginBottom:10, textAlign:'left' },
  miniInput: { width:'100%', padding:'6px 8px', background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:5, color:'#e2e8f0', fontSize:11, outline:'none', boxSizing:'border-box' },
  applyBtn: { padding:'7px 10px', background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.25)', borderRadius:7, color:'#4ade80', fontSize:11, fontWeight:700, cursor:'pointer', marginBottom:5, textAlign:'center' },
  deleteTestBtn: { padding:'7px 10px', background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:7, color:'#fca5a5', fontSize:11, cursor:'pointer', textAlign:'center' },
  // 테이블
  table: { width:'100%', borderCollapse:'collapse', fontSize:12 },
  th: { padding:'8px 10px', background:'rgba(15,23,42,0.9)', color:'#64748b', fontWeight:700, fontSize:11, textAlign:'left', whiteSpace:'nowrap', borderBottom:'1px solid rgba(148,163,184,0.1)' },
  td: { padding:'6px 8px', borderBottom:'1px solid rgba(148,163,184,0.06)' },
  trEven: { background:'rgba(15,23,42,0.5)' },
  trOdd: { background:'rgba(30,41,59,0.25)' },
  emptyRow: { padding:'18px', textAlign:'center', color:'#475569', fontSize:11 },
  cellInput: { background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.15)', borderRadius:5, color:'#e2e8f0', fontSize:11, padding:'4px 7px', width:'100%', outline:'none', boxSizing:'border-box' },
  selectInput: { background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.15)', borderRadius:5, color:'#e2e8f0', fontSize:11, padding:'4px 5px', width:'100%', outline:'none' },
  removeRowBtn: { background:'transparent', border:'none', color:'#475569', cursor:'pointer', padding:3, display:'flex', alignItems:'center' },
  // 모달
  modalBackdrop: { position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center' },
  modal: { background:'#1e293b', border:'1px solid rgba(148,163,184,0.2)', borderRadius:14, padding:'20px 22px', width:'90%', maxWidth:420 },
  modalLabel: { fontSize:11, fontWeight:700, color:'#94a3b8', marginBottom:5, letterSpacing:0.5 },
  modalInput: { width:'100%', padding:'8px 10px', background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.25)', borderRadius:7, color:'#f1f5f9', fontSize:13, outline:'none', boxSizing:'border-box' },
  modalCancelBtn: { flex:1, padding:'8px', background:'rgba(30,41,59,0.8)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:7, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer' },
  modalSaveBtn: { flex:1, padding:'8px', background:'linear-gradient(135deg,#22c55e,#16a34a)', border:'none', borderRadius:7, color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:5 },
};


const ComingSoonView = ({ title, desc }) => (
  <div style={styles.comingSoon}>
    <div style={styles.comingSoonCard}>
      <div style={styles.comingSoonIcon}>🚧</div>
      <div style={styles.comingSoonTitle}>{title}</div>
      <div style={styles.comingSoonDesc}>{desc}</div>
      <div style={styles.comingSoonBadge}>곧 만나볼 수 있어요</div>
    </div>
  </div>
);

// v15: 훈련 탭 임시 안내 (다음 회차에 본격 편집기 추가 예정)
const TrainingComingSoon = ({ drillCount, onGoToTactics }) => (
  <div style={styles.comingSoon}>
    <div style={{ ...styles.comingSoonCard, maxWidth: 520 }}>
      <div style={styles.comingSoonIcon}>🏃</div>
      <div style={styles.comingSoonTitle}>훈련</div>
      <div style={{ ...styles.comingSoonDesc, marginBottom: 24 }}>
        훈련 탭은 전술 탭과 동일한 시뮬레이션 환경에<br />
        <strong style={{ color: '#cbd5e1' }}>드릴 메타정보</strong> (시간 · 강도 · 세트 · 반복)를 더한<br />
        <strong style={{ color: '#cbd5e1' }}>독립적인 작업 공간</strong>으로 구축됩니다.
      </div>
      <div style={trainPreviewStyles.featureGrid}>
        <div style={trainPreviewStyles.featureCard}>
          <div style={trainPreviewStyles.featureIcon}>⏱️</div>
          <div style={trainPreviewStyles.featureLabel}>드릴 타이머</div>
          <div style={trainPreviewStyles.featureDesc}>세트 × 반복 × 휴식 자동 진행</div>
        </div>
        <div style={trainPreviewStyles.featureCard}>
          <div style={trainPreviewStyles.featureIcon}>👥</div>
          <div style={trainPreviewStyles.featureLabel}>선수 투입</div>
          <div style={trainPreviewStyles.featureDesc}>스쿼드에서 드릴 참여 선수 선택</div>
        </div>
        <div style={trainPreviewStyles.featureCard}>
          <div style={trainPreviewStyles.featureIcon}>📦</div>
          <div style={trainPreviewStyles.featureLabel}>장비 체크</div>
          <div style={trainPreviewStyles.featureDesc}>필요한 콘 · 허들 · 골대 자동 카운트</div>
        </div>
        <div style={trainPreviewStyles.featureCard}>
          <div style={trainPreviewStyles.featureIcon}>📚</div>
          <div style={trainPreviewStyles.featureLabel}>라이브러리 저장</div>
          <div style={trainPreviewStyles.featureDesc}>완성된 드릴은 카드로 보관 ({drillCount}개 저장됨)</div>
        </div>
      </div>
      <div style={{ ...styles.comingSoonBadge, marginTop: 20 }}>
        다음 업데이트에 공개됩니다
      </div>
      <div style={{ marginTop: 14, fontSize: 12, color: '#94a3b8' }}>
        그동안 <button onClick={onGoToTactics} style={trainPreviewStyles.linkBtn}>전술 탭</button>에서<br />
        시뮬레이션을 만들어 라이브러리에 저장해보세요
      </div>
    </div>
  </div>
);

// v11: 선수단 뷰
const SquadView = ({ squad, setSquad, teamInfo, setTeamInfo, attributeDefs, setAttributeDefs }) => {
  const [filterGroup, setFilterGroup] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingTeamName, setEditingTeamName] = useState(false);
  const [attributeEditorOpen, setAttributeEditorOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  // v42: 체크 토글 안내 토스트
  const [checkToast, setCheckToast] = useState(null); // { msg, timer }

  // 체크 토글 처리
  const toggleIncluded = (player) => {
    const newVal = !player.included;
    setSquad(squad.map(p => p.id === player.id ? { ...p, included: newVal } : p));
    // 1초 안내 토스트
    if (checkToast?.timer) clearTimeout(checkToast.timer);
    const msg = newVal
      ? `✓ ${player.name || '선수'}의 능력치를 평균에 포함합니다`
      : `✗ ${player.name || '선수'}의 능력치를 평균에 포함하지 않습니다`;
    const timer = setTimeout(() => setCheckToast(null), 1500);
    setCheckToast({ msg, timer, positive: newVal });
  };

  // 체크된 선수들의 능력치 평균 계산
  const includedPlayers = squad.filter(p => p.included);
  const avgAttributes = React.useMemo(() => {
    if (includedPlayers.length === 0 || attributeDefs.length === 0) return null;
    const sums = {};
    attributeDefs.forEach(def => { sums[def.key] = 0; });
    includedPlayers.forEach(p => {
      attributeDefs.forEach(def => {
        sums[def.key] += (p.attributes?.[def.key] || 0);
      });
    });
    const avgs = {};
    attributeDefs.forEach(def => {
      avgs[def.key] = sums[def.key] / includedPlayers.length;
    });
    return avgs;
  }, [includedPlayers, attributeDefs]);

  const filtered = squad
    .filter((p) => (filterGroup === 'ALL' ? true : getPositionGroup(p.position) === filterGroup))
    .filter((p) => {
      if (!searchQ.trim()) return true;
      const q = searchQ.toLowerCase();
      return p.name.toLowerCase().includes(q) || String(p.number).includes(q) || (p.position || '').toLowerCase().includes(q);
    })
    .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));

  const groupCounts = {
    ALL: squad.length,
    GK: squad.filter((p) => getPositionGroup(p.position) === 'GK').length,
    DF: squad.filter((p) => getPositionGroup(p.position) === 'DF').length,
    MF: squad.filter((p) => getPositionGroup(p.position) === 'MF').length,
    FW: squad.filter((p) => getPositionGroup(p.position) === 'FW').length,
  };

  const addNewPlayer = () => {
    const usedNumbers = new Set(squad.map((p) => parseInt(p.number) || 0));
    let n = 1;
    while (usedNumbers.has(n)) n++;
    // v12: attributeDefs 기반으로 기본 능력치 채움
    const defaultAttributes = {};
    attributeDefs.forEach((a) => { defaultAttributes[a.key] = 10; });
    const newPlayer = {
      id: Math.random().toString(36).slice(2, 10),
      name: '새 선수',
      number: String(n),
      age: 18,
      position: 'CM',
      foot: 'R',
      attributes: defaultAttributes,
      condition: 'good',
      notes: '',
    };
    setSquad([...squad, newPlayer]);
    setEditingId(newPlayer.id);
  };

  const updatePlayer = (id, patch) => {
    setSquad(squad.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removePlayer = (id) => {
    setSquad(squad.filter((p) => p.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const editingPlayer = squad.find((p) => p.id === editingId);

  const stats = React.useMemo(() => {
    if (squad.length === 0) return null;
    const avgAttr = {};
    attributeDefs.forEach(({ key }) => {
      avgAttr[key] = squad.reduce((s, p) => s + (p.attributes?.[key] || 0), 0) / squad.length;
    });
    const avgAge = squad.reduce((s, p) => s + (p.age || 0), 0) / squad.length;
    const injured = squad.filter((p) => p.condition === 'injured').length;
    const avail = squad.length - injured;
    const attrCount = attributeDefs.length || 1;
    return { avgAttr, avgAge, injured, avail, attrCount };
  }, [squad, attributeDefs]);

  return (
    <div style={squadStyles.container}>
      {/* v42: 체크 토글 안내 토스트 */}
      {checkToast && (
        <div style={{
          position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)',
          padding: '10px 20px',
          background: checkToast.positive ? 'rgba(34,197,94,0.92)' : 'rgba(100,116,139,0.92)',
          color: '#fff', borderRadius: 10, fontSize: 13, fontWeight: 700,
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          zIndex: 9999, whiteSpace: 'nowrap', pointerEvents: 'none',
          backdropFilter: 'blur(8px)',
          transition: 'opacity 0.3s',
        }}>
          {checkToast.msg}
        </div>
      )}
      <div style={squadStyles.header}>
        <div style={squadStyles.headerLeft}>
          {editingTeamName ? (
            <input
              autoFocus
              value={teamInfo.name}
              onChange={(e) => setTeamInfo({ ...teamInfo, name: e.target.value })}
              onBlur={() => setEditingTeamName(false)}
              onKeyDown={(e) => { if (e.key === 'Enter') setEditingTeamName(false); }}
              style={squadStyles.teamNameInput}
            />
          ) : (
            <div style={squadStyles.teamName} onClick={() => setEditingTeamName(true)} title="클릭해서 팀 이름 변경">
              {teamInfo.name} <Edit3 size={14} style={{ opacity: 0.5, marginLeft: 4 }} />
            </div>
          )}
          <div style={squadStyles.teamSub}>{teamInfo.season} · 총 {squad.length}명</div>
        </div>

        {stats && (
          <div style={squadStyles.statGrid}>
            <StatPill label="가용 선수" value={`${stats.avail}/${squad.length}`} color="#22c55e" />
            <StatPill label="부상" value={stats.injured} color={stats.injured > 0 ? '#ef4444' : '#64748b'} />
            <StatPill label="평균 나이" value={stats.avgAge.toFixed(1)} color="#3b82f6" />
            <StatPill label="평균 능력" value={(Object.values(stats.avgAttr).reduce((a, b) => a + b, 0) / stats.attrCount).toFixed(1)} color="#fbbf24" />
          </div>
        )}
      </div>

      <div style={squadStyles.controls}>
        <div style={squadStyles.filterTabs}>
          {['ALL', 'GK', 'DF', 'MF', 'FW'].map((g) => (
            <button
              key={g}
              onClick={() => setFilterGroup(g)}
              style={{
                ...squadStyles.filterTab,
                ...(filterGroup === g ? squadStyles.filterTabActive : {}),
                ...(filterGroup === g && g !== 'ALL' ? { borderColor: POSITION_GROUPS[g]?.color, color: POSITION_GROUPS[g]?.color } : {}),
              }}
            >
              {g === 'ALL' ? '전체' : POSITION_GROUPS[g].label}
              <span style={squadStyles.filterCount}>{groupCounts[g]}</span>
            </button>
          ))}
        </div>
        <div style={squadStyles.searchBox}>
          <Search size={14} style={{ color: '#64748b' }} />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="이름/번호/포지션 검색"
            style={squadStyles.searchInput}
          />
        </div>
        <button style={squadStyles.addPlayerBtn} onClick={addNewPlayer}>
          <UserPlus size={14} /> 선수 추가
        </button>
        <button style={squadStyles.attrConfigBtn} onClick={() => setAttributeEditorOpen(true)} title="능력치 항목 편집">
          <Edit3 size={13} /> 능력치 항목
        </button>
      </div>

      <div style={squadStyles.grid}>
        {filtered.map((p) => (
          <PlayerCard
            key={p.id}
            player={p}
            onEdit={() => setEditingId(p.id)}
            attributeDefs={attributeDefs}
            avgAttributes={p.included ? avgAttributes : null}
            onToggleInclude={() => toggleIncluded(p)}
          />
        ))}
        {filtered.length === 0 && (
          <div style={squadStyles.empty}>
            {squad.length === 0 ? (
              <>
                <div style={{ fontSize: 48, marginBottom: 12 }}>👥</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>아직 선수가 없어요</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 16 }}>선수를 추가해서 팀을 꾸려보세요</div>
                <button style={squadStyles.addPlayerBtn} onClick={addNewPlayer}>
                  <UserPlus size={14} /> 첫 선수 추가
                </button>
              </>
            ) : (
              <div style={{ color: '#94a3b8' }}>검색 조건에 맞는 선수가 없어요</div>
            )}
          </div>
        )}
      </div>

      {editingPlayer && (
        <PlayerEditModal
          player={editingPlayer}
          attributeDefs={attributeDefs}
          onChange={(patch) => updatePlayer(editingPlayer.id, patch)}
          onDelete={() => setDeleteConfirm(editingPlayer)}
          onClose={() => setEditingId(null)}
        />
      )}

      {/* v13: 선수 삭제 확인 모달 */}
      {deleteConfirm && (
        <ConfirmModal
          title="선수 삭제"
          message={<>정말 <strong style={{ color: '#fca5a5' }}>#{deleteConfirm.number} {deleteConfirm.name}</strong> 선수를 삭제하시겠어요?<br />이 작업은 되돌릴 수 없어요.</>}
          confirmLabel="삭제"
          confirmColor="#ef4444"
          onConfirm={() => {
            removePlayer(deleteConfirm.id);
            setDeleteConfirm(null);
          }}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {/* v12: 능력치 항목 편집 모달 */}
      {attributeEditorOpen && (
        <AttributeEditorModal
          attributeDefs={attributeDefs}
          setAttributeDefs={setAttributeDefs}
          squad={squad}
          setSquad={setSquad}
          onClose={() => setAttributeEditorOpen(false)}
        />
      )}
    </div>
  );
};

const StatPill = ({ label, value, color }) => (
  <div style={{ ...squadStyles.statPill, borderColor: color }}>
    <div style={{ ...squadStyles.statPillValue, color }}>{value}</div>
    <div style={squadStyles.statPillLabel}>{label}</div>
  </div>
);

// v37: 방사형 그래프 (레이더 차트) 컴포넌트
const RadarChart = ({ attributes, attributeDefs, size = 120, color = '#6366f1', avgAttributes = null }) => {
  if (!attributeDefs || attributeDefs.length === 0) return null;
  const defs = attributeDefs.slice(0, 8);
  const n = defs.length;
  if (n < 3) return null;

  const cx = size / 2, cy = size / 2;
  const maxR = size / 2 - 14;
  const step = (Math.PI * 2) / n;
  const startAngle = -Math.PI / 2;

  const getPoint = (i, r) => ({
    x: cx + r * Math.cos(startAngle + i * step),
    y: cy + r * Math.sin(startAngle + i * step),
  });

  const gridLevels = [0.33, 0.66, 1.0];
  const gridPaths = gridLevels.map(level => {
    const pts = Array.from({ length: n }, (_, i) => getPoint(i, maxR * level));
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  });

  const values = defs.map(d => Math.max(0, Math.min(20, attributes?.[d.key] ?? 0)) / 20);
  const valuePts = values.map((v, i) => getPoint(i, maxR * v));
  const valuePath = valuePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';

  // 평균 다각형
  const avgValues = avgAttributes ? defs.map(d => Math.max(0, Math.min(20, avgAttributes?.[d.key] ?? 0)) / 20) : null;
  const avgPts = avgValues ? avgValues.map((v, i) => getPoint(i, maxR * v)) : null;
  const avgPath = avgPts ? avgPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z' : null;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
      {/* 축 선 */}
      {Array.from({ length: n }, (_, i) => {
        const outer = getPoint(i, maxR);
        return <line key={i} x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(148,163,184,0.18)" strokeWidth="0.8" />;
      })}

      {/* 배경 격자 */}
      {gridPaths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={i === 2 ? 1.2 : 0.7} />
      ))}

      {/* 평균 다각형 (점선) */}
      {avgPath && (
        <path d={avgPath} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" strokeDasharray="3 2" strokeLinejoin="round" />
      )}

      {/* 개인 능력치 채움 */}
      <path d={valuePath} fill={`${color}30`} stroke={color} strokeWidth="1.8" strokeLinejoin="round" />

      {/* 개인 능력치 점 */}
      {valuePts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={color} />
      ))}

      {/* 라벨 */}
      {defs.map((d, i) => {
        const outer = getPoint(i, maxR + 10);
        const fontSize = size < 130 ? 7 : 8;
        const label = d.label.length <= 2 ? d.label : d.label.slice(0, 2);
        return (
          <text key={i} x={outer.x} y={outer.y}
            textAnchor="middle" dominantBaseline="middle"
            fontSize={fontSize} fontWeight="700"
            fill="rgba(148,163,184,0.8)"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
};

const PlayerCard = ({ player, onEdit, attributeDefs, avgAttributes, onToggleInclude }) => {
  const group = getPositionGroup(player.position);
  const groupColor = POSITION_GROUPS[group]?.color || '#64748b';
  const condition = CONDITION_OPTIONS.find((c) => c.value === player.condition) || CONDITION_OPTIONS[0];
  const attrCount = attributeDefs.length || 1;
  const overall = attributeDefs.reduce((s, a) => s + (player.attributes?.[a.key] || 0), 0) / attrCount;

  return (
    <div style={squadStyles.card} onClick={onEdit}>
      <div style={{ ...squadStyles.cardAccent, background: groupColor }} />

      {/* v42: 체크 버튼 (우측 상단) */}
      <button
        onClick={e => { e.stopPropagation(); onToggleInclude && onToggleInclude(); }}
        title={player.included ? '평균에서 제외' : '평균에 포함'}
        style={{
          position: 'absolute', top: 8, right: 8,
          width: 20, height: 20,
          background: player.included ? groupColor : 'rgba(30,41,59,0.7)',
          border: `1.5px solid ${player.included ? groupColor : 'rgba(148,163,184,0.3)'}`,
          borderRadius: 5,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', zIndex: 2, flexShrink: 0,
          transition: 'all 0.15s',
        }}
      >
        {player.included && (
          <svg width="11" height="9" viewBox="0 0 11 9" fill="none">
            <path d="M1 4L4 7.5L10 1" stroke={player.included ? '#fff' : 'transparent'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </button>

      <div style={squadStyles.cardHeader}>
        <div style={{ ...squadStyles.cardNumber, color: groupColor }}>#{player.number}</div>
        <div style={{ ...squadStyles.cardPosBadge, background: groupColor }}>{player.position}</div>
      </div>
      <div style={squadStyles.cardName}>{player.name}</div>
      <div style={squadStyles.cardMeta}>
        <span>만 {player.age}세</span>
        <span>·</span>
        <span>{player.foot === 'L' ? '왼발' : player.foot === 'R' ? '오른발' : '양발'}</span>
      </div>

      {/* 방사형 그래프 + 바 나란히 */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0 4px' }}>
        {attributeDefs.length >= 3 && (
          <div style={{ flexShrink: 0 }}>
            <RadarChart
              attributes={player.attributes}
              attributeDefs={attributeDefs}
              size={90}
              color={groupColor}
              avgAttributes={avgAttributes}
            />
          </div>
        )}
        <div style={{ ...squadStyles.cardAttributes, flex: 1 }}>
          {attributeDefs.map(({ key, label }) => {
            const val = player.attributes?.[key] || 0;
            const avg = avgAttributes?.[key];
            return (
              <div key={key} style={squadStyles.attrRow}>
                <span style={squadStyles.attrIcon}>{label.slice(0, 3)}</span>
                <div style={{ ...squadStyles.attrBar, position: 'relative' }}>
                  {/* 개인 능력치 바 */}
                  <div style={{ ...squadStyles.attrFill, width: `${(val / 20) * 100}%`, background: groupColor }} />
                  {/* 평균 마커 */}
                  {avg != null && (
                    <div style={{
                      position: 'absolute', top: 0, bottom: 0,
                      left: `${(avg / 20) * 100}%`,
                      width: 1.5,
                      background: 'rgba(255,255,255,0.7)',
                      transform: 'translateX(-50%)',
                    }} />
                  )}
                </div>
                <span style={squadStyles.attrVal}>{val}</span>
                {/* 평균값 표시 */}
                {avg != null && (
                  <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.45)', width: 18, textAlign: 'right', fontFamily: 'monospace', flexShrink: 0 }}>
                    {Math.round(avg)}
                  </span>
                )}
              </div>
            );
          })}
          {avgAttributes && (
            <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.35)', marginTop: 3, textAlign: 'right' }}>
              ┤ = 팀 평균
            </div>
          )}
        </div>
      </div>

      <div style={squadStyles.cardFooter}>
        <div style={{ ...squadStyles.cardOverall, borderColor: groupColor }}>
          <div style={squadStyles.cardOverallLabel}>OVR</div>
          <div style={{ ...squadStyles.cardOverallValue, color: groupColor }}>{Math.round(overall)}</div>
        </div>
        <div style={{ ...squadStyles.cardCondition, color: condition.color }}>
          {condition.emoji} {condition.label}
        </div>
      </div>
    </div>
  );
};

const PlayerEditModal = ({ player, attributeDefs, onChange, onDelete, onClose }) => {
  const group = getPositionGroup(player.position);
  const groupColor = POSITION_GROUPS[group]?.color || '#64748b';

  // 점수(1~20)를 실측값으로 변환
  const scoreToMeasurement = (def, score) => {
    if (!def) return null;
    const t = (score - 1) / 19; // 0..1
    const val = def.lowerIsBetter
      ? def.min1 + (def.min20 - def.min1) * t
      : def.min1 + (def.min20 - def.min1) * t;
    // 소수점 정리
    const decimals = Math.abs(def.min20 - def.min1) < 2 ? 2 : Math.abs(def.min20 - def.min1) < 20 ? 1 : 0;
    return val.toFixed(decimals);
  };

  return (
    <div style={modalStyles.backdrop} onPointerDown={onClose}>
      <div style={{ ...modalStyles.modal, maxWidth: 520 }} onPointerDown={(e) => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <div>
            <div style={{ ...modalStyles.title, color: groupColor }}>
              #{player.number} {player.name}
            </div>
            <div style={modalStyles.subtitle}>{player.position} · 만 {player.age}세</div>
          </div>
          <button style={modalStyles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ ...modalStyles.body, flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch', minHeight: 0 }}>
          <div style={modalStyles.fieldLabel}>기본 정보</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <div style={squadStyles.modalFieldLabel}>이름</div>
              <input
                value={player.name}
                onChange={(e) => onChange({ name: e.target.value.slice(0, 15) })}
                style={squadStyles.modalInput}
              />
            </div>
            <div>
              <div style={squadStyles.modalFieldLabel}>등번호</div>
              <input
                value={player.number}
                onChange={(e) => onChange({ number: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                style={squadStyles.modalInput}
              />
            </div>
            <div>
              <div style={squadStyles.modalFieldLabel}>나이</div>
              <input
                type="number"
                min="10"
                max="50"
                value={player.age}
                onChange={(e) => onChange({ age: parseInt(e.target.value) || 0 })}
                style={squadStyles.modalInput}
              />
            </div>
            <div>
              <div style={squadStyles.modalFieldLabel}>선호발</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {[{ v: 'L', l: '왼발' }, { v: 'R', l: '오른발' }, { v: 'B', l: '양발' }].map((o) => (
                  <button
                    key={o.v}
                    onClick={() => onChange({ foot: o.v })}
                    style={{
                      flex: 1,
                      padding: '6px 0',
                      background: player.foot === o.v ? groupColor : 'transparent',
                      color: player.foot === o.v ? '#0f172a' : '#cbd5e1',
                      border: `1px solid ${player.foot === o.v ? groupColor : 'rgba(148,163,184,0.3)'}`,
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ ...modalStyles.fieldLabel, marginTop: 10 }}>포지션</div>
          <div style={squadStyles.posGrid}>
            {POSITIONS.map((p) => {
              const g = getPositionGroup(p);
              const gc = POSITION_GROUPS[g]?.color;
              const active = player.position === p;
              return (
                <button
                  key={p}
                  onClick={() => onChange({ position: p })}
                  style={{
                    padding: '6px 0',
                    background: active ? gc : 'transparent',
                    color: active ? '#0f172a' : '#cbd5e1',
                    border: `1px solid ${active ? gc : 'rgba(148,163,184,0.2)'}`,
                    borderRadius: 5,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <div style={{ ...modalStyles.fieldLabel, marginTop: 10 }}>능력치 (1~20)</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {attributeDefs.map((def) => {
              const { key, label, unit } = def;
              const score = player.attributes?.[key] || 10;
              const measured = scoreToMeasurement(def, score);
              const showMeasured = unit && unit !== '점수';
              return (
                <div key={key} style={squadStyles.attrEditRow}>
                  <div style={squadStyles.attrEditLabel}>
                    <span>{label}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    step="1"
                    value={score}
                    onChange={(e) => onChange({ attributes: { ...player.attributes, [key]: parseInt(e.target.value) } })}
                    style={{ flex: 1, accentColor: groupColor }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: 56 }}>
                    <div style={{ ...squadStyles.attrEditValue, color: groupColor }}>{score}</div>
                    {showMeasured && (
                      <div style={{ fontSize: 9, color: '#94a3b8', fontFamily: 'monospace', letterSpacing: 0.2 }}>
                        ≈ {measured}{def.unit.startsWith('초') || def.unit.startsWith('점수') ? '' : ''} {unit.replace(/^.*?\(|\)$/g, '') || unit}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ ...modalStyles.fieldLabel, marginTop: 10 }}>현재 컨디션</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {CONDITION_OPTIONS.map((c) => (
              <button
                key={c.value}
                onClick={() => onChange({ condition: c.value })}
                style={{
                  padding: '8px 0',
                  background: player.condition === c.value ? c.color : 'transparent',
                  color: player.condition === c.value ? '#0f172a' : '#cbd5e1',
                  border: `1px solid ${player.condition === c.value ? c.color : 'rgba(148,163,184,0.2)'}`,
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>

          <div style={{ ...modalStyles.fieldLabel, marginTop: 10 }}>메모</div>
          <textarea
            value={player.notes || ''}
            onChange={(e) => onChange({ notes: e.target.value.slice(0, 200) })}
            placeholder="부상 이력, 특이사항 등"
            rows={5}
            style={{ ...squadStyles.modalInput, minHeight: 100, maxHeight: 180, lineHeight: 1.6, overflowY: 'auto', resize: 'vertical', fontFamily: 'inherit', paddingBottom: 8 }}
          />
        </div>

        <div style={modalStyles.footer}>
          <button
            style={{ ...modalStyles.cancelBtn, color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
            onClick={onDelete}
          >
            <Trash2 size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} /> 선수 삭제
          </button>
          <button style={{ ...modalStyles.applyBtn, background: groupColor, color: '#0f172a' }} onClick={onClose}>
            완료
          </button>
        </div>
      </div>
    </div>
  );
};

// v13: 범용 확인 모달
const ConfirmModal = ({ title, message, confirmLabel = '확인', cancelLabel = '취소', confirmColor = '#22c55e', onConfirm, onCancel, zOffset = 0 }) => {
  return (
    <div style={{ ...modalStyles.backdrop, zIndex: 100 + zOffset }} onPointerDown={onCancel || onConfirm}>
      <div style={{ ...modalStyles.modal, maxWidth: 380 }} onPointerDown={(e) => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <div>
            <div style={modalStyles.title}>{title}</div>
          </div>
          {onCancel && (
            <button style={modalStyles.closeBtn} onClick={onCancel}>
              <X size={16} />
            </button>
          )}
        </div>
        <div style={{ ...modalStyles.body, fontSize: 13, color: '#cbd5e1', lineHeight: 1.6 }}>
          {message}
        </div>
        <div style={modalStyles.footer}>
          {onCancel && (
            <button style={modalStyles.cancelBtn} onClick={onCancel}>{cancelLabel}</button>
          )}
          <button
            style={{ ...modalStyles.applyBtn, background: confirmColor, color: confirmColor === '#fde047' || confirmColor === '#fbbf24' || confirmColor === '#22c55e' ? '#0f172a' : 'white' }}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

// v12: 능력치 항목 편집 모달
const AttributeEditorModal = ({ attributeDefs, setAttributeDefs, squad, setSquad, onClose }) => {
  const [defs, setDefs] = React.useState(attributeDefs);
  // v41: iconPickerFor 제거됨 (이모지 피커 삭제)
  // v13: 항목 삭제 확인 / 기본값 되돌리기 확인 / 최소 1개 경고
  const [removeConfirmKey, setRemoveConfirmKey] = React.useState(null);
  const [resetConfirm, setResetConfirm] = React.useState(false);
  const [alertMsg, setAlertMsg] = React.useState(null);

  const updateDef = (key, patch) => {
    setDefs((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  // v13: 삭제 요청 → 커스텀 확인 모달 열기
  const requestRemoveDef = (key) => {
    if (defs.length <= 1) {
      setAlertMsg('최소 1개의 능력치 항목은 필요합니다.');
      return;
    }
    setRemoveConfirmKey(key);
  };

  const confirmRemoveDef = () => {
    setDefs((prev) => prev.filter((d) => d.key !== removeConfirmKey));
    setRemoveConfirmKey(null);
  };

  const moveDef = (key, dir) => {
    setDefs((prev) => {
      const idx = prev.findIndex((d) => d.key === key);
      if (idx < 0) return prev;
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
      return next;
    });
  };

  const addDef = () => {
    if (defs.length >= 8) return; // v37: 최대 8개
    const newKey = `attr_${Math.random().toString(36).slice(2, 8)}`;
    setDefs([
      ...defs,
      {
        key: newKey,
        label: '새 항목',
        unit: '점수',
        min1: 1,
        min20: 20,
        lowerIsBetter: false,
      },
    ]);
  };

  // v13: 기본값 복귀도 커스텀 확인
  const requestResetToDefaults = () => setResetConfirm(true);
  const confirmResetToDefaults = () => {
    setDefs(DEFAULT_ATTRIBUTES);
    setResetConfirm(false);
  };

  const handleSaveChanges = () => {
    // 제거된 항목 찾아서 선수 데이터에서도 정리
    const oldKeys = attributeDefs.map((d) => d.key);
    const newKeys = defs.map((d) => d.key);
    const removedKeys = oldKeys.filter((k) => !newKeys.includes(k));
    const addedKeys = newKeys.filter((k) => !oldKeys.includes(k));

    if (removedKeys.length > 0 || addedKeys.length > 0) {
      setSquad((prev) =>
        prev.map((p) => {
          const newAttrs = { ...(p.attributes || {}) };
          removedKeys.forEach((k) => { delete newAttrs[k]; });
          addedKeys.forEach((k) => {
            if (newAttrs[k] == null) newAttrs[k] = 10; // 기본값
          });
          return { ...p, attributes: newAttrs };
        })
      );
    }

    setAttributeDefs(defs);
    onClose();
  };

  return (
    <div style={modalStyles.backdrop} onPointerDown={onClose}>
      <div style={{ ...modalStyles.modal, maxWidth: 640 }} onPointerDown={(e) => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <div>
            <div style={modalStyles.title}>능력치 항목 편집</div>
            <div style={modalStyles.subtitle}>팀 전체 공통으로 적용되는 능력치 항목</div>
          </div>
          <button style={modalStyles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ ...modalStyles.body, maxHeight: '65vh', overflowY: 'auto' }}>
          <div style={modalStyles.notice}>
            💡 각 항목은 <strong>1~20점 스케일</strong>로 저장돼요. 실측 단위(초/m/횟수)를 지정하면, 1점과 20점에 해당하는 실측값을 기준으로 자동 환산됩니다.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {defs.map((def, idx) => (
              <div key={def.key} style={attrEditStyles.defCard}>
                {/* 순서 버튼 */}
                <div style={attrEditStyles.orderCol}>
                  <button
                    onClick={() => moveDef(def.key, -1)}
                    disabled={idx === 0}
                    style={{ ...attrEditStyles.orderBtn, opacity: idx === 0 ? 0.3 : 1 }}
                    title="위로"
                  >▲</button>
                  <button
                    onClick={() => moveDef(def.key, 1)}
                    disabled={idx === defs.length - 1}
                    style={{ ...attrEditStyles.orderBtn, opacity: idx === defs.length - 1 ? 0.3 : 1 }}
                    title="아래로"
                  >▼</button>
                </div>

                {/* 이름 + 삭제 */}
                <div style={attrEditStyles.mainCol}>
                  <div style={attrEditStyles.topRow}>
                    <input
                      value={def.label}
                      onChange={(e) => updateDef(def.key, { label: e.target.value.slice(0, 12) })}
                      placeholder="항목 이름"
                      style={{ ...attrEditStyles.labelInput, flex: 1 }}
                    />
                    <button
                      onClick={() => requestRemoveDef(def.key)}
                      style={attrEditStyles.removeBtn}
                      title="이 항목 삭제"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div style={attrEditStyles.rangeRow}>
                    <div style={attrEditStyles.rangeCol}>
                      <div style={attrEditStyles.rangeLabel}>1점 기준값</div>
                      <input
                        type="number"
                        step="any"
                        value={def.min1}
                        onChange={(e) => updateDef(def.key, { min1: parseFloat(e.target.value) || 0 })}
                        style={attrEditStyles.numInput}
                      />
                    </div>
                    <div style={attrEditStyles.rangeArrow}>→</div>
                    <div style={attrEditStyles.rangeCol}>
                      <div style={attrEditStyles.rangeLabel}>20점 기준값</div>
                      <input
                        type="number"
                        step="any"
                        value={def.min20}
                        onChange={(e) => updateDef(def.key, { min20: parseFloat(e.target.value) || 0 })}
                        style={attrEditStyles.numInput}
                      />
                    </div>
                    <div style={attrEditStyles.rangeCol}>
                      <div style={attrEditStyles.rangeLabel}>단위</div>
                      <input
                        value={def.unit}
                        onChange={(e) => updateDef(def.key, { unit: e.target.value.slice(0, 12) })}
                        placeholder="초/m/점수"
                        style={{ ...attrEditStyles.numInput, textAlign: 'left' }}
                      />
                    </div>
                    <label style={attrEditStyles.invertLabel}>
                      <input
                        type="checkbox"
                        checked={def.lowerIsBetter || false}
                        onChange={(e) => updateDef(def.key, { lowerIsBetter: e.target.checked })}
                        style={{ accentColor: '#fbbf24' }}
                      />
                      <span>낮을수록<br />좋음</span>
                    </label>
                  </div>

                  <div style={attrEditStyles.preview}>
                    예: <strong>1점</strong>={def.min1}{def.unit && ` ${def.unit}`}
                    {' · '}
                    <strong>10점</strong>={((def.min1 + def.min20) / 2).toFixed(Math.abs(def.min20 - def.min1) < 2 ? 2 : 1)}{def.unit && ` ${def.unit}`}
                    {' · '}
                    <strong>20점</strong>={def.min20}{def.unit && ` ${def.unit}`}
                    {def.lowerIsBetter && <span style={{ color: '#fbbf24', marginLeft: 6 }}>(낮을수록 고득점)</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
            <button onClick={addDef} disabled={defs.length >= 8}
              style={{ ...attrEditStyles.addBtn, opacity: defs.length >= 8 ? 0.4 : 1, cursor: defs.length >= 8 ? 'not-allowed' : 'pointer' }}>
              <Plus size={14} /> 항목 추가 {defs.length >= 8 ? '(최대 8개)' : `(${defs.length}/8)`}
            </button>
            <button onClick={requestResetToDefaults} style={attrEditStyles.resetBtn}>
              기본값으로 되돌리기
            </button>
          </div>
        </div>

        <div style={modalStyles.footer}>
          <button style={modalStyles.cancelBtn} onClick={onClose}>취소</button>
          <button
            style={{ ...modalStyles.applyBtn, background: '#22c55e', color: '#0f172a' }}
            onClick={handleSaveChanges}
          >
            적용
          </button>
        </div>

        {/* v13: 중첩 모달들 (이 AttributeEditorModal 위에 떠야 해서 z-index를 더 크게) */}
        {removeConfirmKey && (() => {
          const target = defs.find((d) => d.key === removeConfirmKey);
          return (
            <ConfirmModal
              title="능력치 항목 삭제"
              message={<>'<strong style={{ color: '#fca5a5' }}>{target?.label}</strong>' 항목을 삭제할까요?<br />모든 선수의 이 항목 데이터도 함께 제거됩니다.</>}
              confirmLabel="삭제"
              confirmColor="#ef4444"
              onConfirm={confirmRemoveDef}
              onCancel={() => setRemoveConfirmKey(null)}
              zOffset={10}
            />
          );
        })()}

        {resetConfirm && (
          <ConfirmModal
            title="기본값으로 되돌리기"
            message={<>능력치 항목을 <strong style={{ color: '#fde047' }}>기본 6개</strong>(속도/체력/슈팅/드리블/패스/수비)로 되돌릴까요?<br />현재 추가/수정한 항목들은 사라져요.</>}
            confirmLabel="되돌리기"
            confirmColor="#f59e0b"
            onConfirm={confirmResetToDefaults}
            onCancel={() => setResetConfirm(false)}
            zOffset={10}
          />
        )}

        {alertMsg && (
          <ConfirmModal
            title="알림"
            message={alertMsg}
            confirmLabel="확인"
            confirmColor="#3b82f6"
            onConfirm={() => setAlertMsg(null)}
            onCancel={null}
            zOffset={10}
          />
        )}
      </div>
    </div>
  );
};

// v14: 전술/드릴을 라이브러리에 저장할 때 뜨는 모달
const SaveTacticModal = ({ onSave, onCancel, stats, isDrill = false, initialName = '', initialCategory, libraryTactics = [], libraryDrills = [], language = 'ko' }) => {
  // v31: 저장 타입을 모달에서 직접 선택
  const [saveType, setSaveType] = React.useState('tactic'); // 'tactic' | 'drill'
  const categories = saveType === 'drill' ? DRILL_CATEGORIES : TACTIC_CATEGORIES;
  const defaultCat = initialCategory || (saveType === 'drill' ? 'technical' : 'match');
  const [name, setName] = React.useState(initialName);
  const [category, setCategory] = React.useState(defaultCat);
  // v32: 중복 이름 덮어쓰기 확인
  const [overwriteConfirm, setOverwriteConfirm] = React.useState(false);
  const ref = React.useRef(null);

  React.useEffect(() => {
    const t = setTimeout(() => ref.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  const handleTypeChange = (type) => {
    setSaveType(type);
    setCategory(type === 'drill' ? 'technical' : 'match');
  };

  const doSave = () => {
    onSave({ name: name.trim(), category, type: saveType });
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    // 같은 타입+같은 이름 중복 체크
    const list = saveType === 'drill' ? libraryDrills : libraryTactics;
    const duplicate = list.find((e) => e.name.trim() === trimmed);
    if (duplicate) {
      setOverwriteConfirm(true);
      return;
    }
    doSave();
  };

  return (
    <div style={modalStyles.backdrop} onPointerDown={overwriteConfirm ? undefined : onCancel}>
      <div style={{ ...modalStyles.modal, maxWidth: 420 }} onPointerDown={(e) => e.stopPropagation()}>

        {/* 덮어쓰기 확인 화면 */}
        {overwriteConfirm ? (
          <>
            <div style={modalStyles.header}>
              <div>
                <div style={modalStyles.title}>이미 같은 이름이 있어요</div>
                <div style={modalStyles.subtitle}>덮어쓰시겠습니까?</div>
              </div>
            </div>
            <div style={modalStyles.body}>
              <div style={{ padding: '16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, lineHeight: 1.7 }}>
                <div style={{ fontSize: 13, color: '#fca5a5', fontWeight: 700, marginBottom: 6 }}>
                  ⚠️ "{name.trim()}"
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  {saveType === 'drill' ? '훈련 드릴' : '전술'} 라이브러리에 같은 이름으로 저장된 카드가 있어요.<br />
                  기존 카드를 <strong style={{ color: '#fca5a5' }}>삭제하고 새로 저장</strong>할까요?
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                💡 취소 후 다른 이름으로 저장하면 두 카드를 모두 보관할 수 있어요
              </div>
            </div>
            <div style={modalStyles.footer}>
              <button style={modalStyles.cancelBtn} onClick={() => setOverwriteConfirm(false)}>취소</button>
              <button
                style={{ ...modalStyles.applyBtn, background: '#ef4444', color: '#fff' }}
                onClick={doSave}
              >
                덮어쓰기
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={modalStyles.header}>
              <div>
                <div style={modalStyles.title}>{language === 'ko' ? '라이브러리에 저장' : 'Save to Library'}</div>
                <div style={modalStyles.subtitle}>{language === 'ko' ? '현재 보드를 이름 붙여 보관' : 'Save the current board with a custom name'}</div>
              </div>
              <button style={modalStyles.closeBtn} onClick={onCancel}>
                <X size={16} />
              </button>
            </div>
            <div style={modalStyles.body}>
              {/* 저장 타입 선택 */}
              <div>
                <div style={libStyles.label}>{language === 'ko' ? '저장 형태' : 'Save Type'}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 14 }}>
                  {[
                    { key: 'tactic', emoji: '📋', label: language === 'ko' ? '전술 카드' : 'Tactics Card', desc: language === 'ko' ? '경기 전술 / 세트피스' : 'Match tactics / Set pieces' },
                    { key: 'drill',  emoji: '🏃', label: language === 'ko' ? '훈련 드릴' : 'Training Drill', desc: language === 'ko' ? '훈련 세션 / 드릴' : 'Training session / Drill' },
                  ].map(({ key, emoji, label, desc }) => (
                    <button
                      key={key}
                      onClick={() => handleTypeChange(key)}
                      style={{
                        padding: '10px 12px',
                        background: saveType === key ? 'rgba(34,197,94,0.15)' : 'rgba(15,23,42,0.6)',
                        border: `2px solid ${saveType === key ? '#22c55e' : 'rgba(148,163,184,0.2)'}`,
                        borderRadius: 8,
                        color: saveType === key ? '#4ade80' : '#94a3b8',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ fontSize: 18, marginBottom: 3 }}>{emoji}</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: saveType === key ? '#4ade80' : '#cbd5e1' }}>{label}</div>
                      <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>{desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={libStyles.label}>{saveType === 'drill' ? (language === 'ko' ? '드릴 이름' : 'Drill Name') : (language === 'ko' ? '전술 이름' : 'Tactics Name')}</div>
                <input
                  ref={ref}
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 40))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                    if (e.key === 'Escape') onCancel();
                  }}
                  placeholder={saveType === 'drill' ? (language === 'ko' ? '예: 1v1 압박 수비 드릴' : 'e.g. 1v1 Pressing Drill') : (language === 'ko' ? '예: vs A팀 4-3-3 압박' : 'e.g. vs Team A 4-3-3 Press')}
                  style={libStyles.input}
                />
              </div>

              <div>
                <div style={libStyles.label}>{language === 'ko' ? '카테고리' : 'Category'}</div>
                <div style={libStyles.catGrid}>
                  {categories.map((c) => (
                    <button
                      key={c.key}
                      onClick={() => setCategory(c.key)}
                      style={{
                        ...libStyles.catBtn,
                        ...(category === c.key ? {
                          background: c.color,
                          color: '#0f172a',
                          borderColor: c.color,
                          boxShadow: `0 3px 10px ${c.color}44`,
                        } : {}),
                      }}
                    >
                      <span style={{ fontSize: 16 }}>{c.emoji}</span>
                      <span>{(() => {
                        const en = {'경기 계획':'Match Plan','공격':'Attack','수비':'Defense','세트피스':'Set Piece','전환':'Transition','기타':'Other','기술':'Technical','전술':'Tactical','피지컬':'Physical','웜업':'Warm-up','회복':'Recovery'};
                        return language === 'ko' ? c.label : (en[c.label] || c.label);
                      })()}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={libStyles.metaInfo}>
                📊 {language === 'ko'
                  ? <>저장될 내용: 컷 <strong>{stats.cuts}개</strong> · 선수 <strong>{stats.players}명</strong></>
                  : <>Saved content: <strong>{stats.cuts}</strong> cuts · <strong>{stats.players}</strong> players</>
                }
              </div>
            </div>
            <div style={modalStyles.footer}>
              <button style={modalStyles.cancelBtn} onClick={onCancel}>취소</button>
              <button
                style={{
                  ...modalStyles.applyBtn,
                  background: name.trim() ? '#22c55e' : 'rgba(34,197,94,0.3)',
                  color: '#0f172a',
                  cursor: name.trim() ? 'pointer' : 'not-allowed',
                }}
                onClick={handleSave}
                disabled={!name.trim()}
              >
                <Save size={14} /> {language === 'ko' ? '저장' : 'Save'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// v14: 라이브러리 뷰
const LibraryView = ({ libraryTactics, onLoadTactic, onDeleteTactic, onRenameTactic, libraryDrills = [], onLoadDrill, onDeleteDrill, onRenameDrill }) => {
  const [filterCat, setFilterCat] = React.useState('ALL');
  const [searchQ, setSearchQ] = React.useState('');
  const [deleteConfirm, setDeleteConfirm] = React.useState(null);
  const [renaming, setRenaming] = React.useState(null);
  // v15: 서브탭 (전술 / 훈련)
  const [subTab, setSubTab] = React.useState('tactics');
  // v17 개선 4: 열기 전 확인 모달
  const [openConfirm, setOpenConfirm] = React.useState(null); // { entry, isDrill }

  const currentCategories = subTab === 'tactics' ? TACTIC_CATEGORIES : DRILL_CATEGORIES;
  const currentItems = subTab === 'tactics' ? libraryTactics : libraryDrills;

  const filtered = currentItems
    .filter((t) => (filterCat === 'ALL' ? true : t.category === filterCat))
    .filter((t) => {
      if (!searchQ.trim()) return true;
      const q = searchQ.toLowerCase();
      return t.name.toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));

  const catCounts = React.useMemo(() => {
    const counts = { ALL: currentItems.length };
    currentCategories.forEach((c) => {
      counts[c.key] = currentItems.filter((t) => t.category === c.key).length;
    });
    return counts;
  }, [currentItems, currentCategories]);

  return (
    <div style={libStyles.container}>
      <div style={libStyles.header}>
        <div>
          <div style={libStyles.title}>📚 라이브러리</div>
          <div style={libStyles.subtitle}>저장된 전술 · 훈련 드릴</div>
        </div>
        <div style={libStyles.stats}>
          <div style={libStyles.statItem}>
            <div style={libStyles.statValue}>{libraryTactics.length}</div>
            <div style={libStyles.statLabel}>전술</div>
          </div>
          <div style={libStyles.statItem}>
            <div style={libStyles.statValue}>{libraryDrills.length}</div>
            <div style={libStyles.statLabel}>드릴</div>
          </div>
        </div>
      </div>

      {/* 서브 탭: 전술 / 훈련 */}
      <div style={libStyles.subTabs}>
        <button
          onClick={() => { setSubTab('tactics'); setFilterCat('ALL'); }}
          style={{ ...libStyles.subTab, ...(subTab === 'tactics' ? libStyles.subTabActive : {}), background: 'transparent', cursor: 'pointer' }}
        >
          <LayoutGrid size={14} /> 전술
          <span style={libStyles.subTabCount}>{libraryTactics.length}</span>
        </button>
        <button
          onClick={() => { setSubTab('drills'); setFilterCat('ALL'); }}
          style={{ ...libStyles.subTab, ...(subTab === 'drills' ? libStyles.subTabActive : {}), background: 'transparent', cursor: 'pointer' }}
        >
          <ClipboardList size={14} /> 훈련
          <span style={libStyles.subTabCount}>{libraryDrills.length}</span>
        </button>
      </div>

      {/* 공통: 필터/검색 (전술·훈련 모두 표시) */}
      <div style={libStyles.controls}>
        <div style={libStyles.filterTabs}>
          <button
            onClick={() => setFilterCat('ALL')}
            style={{ ...libStyles.filterTab, ...(filterCat === 'ALL' ? libStyles.filterTabActive : {}) }}
          >
            전체 <span style={libStyles.filterCount}>{catCounts.ALL}</span>
          </button>
          {currentCategories.map((c) => (
            <button
              key={c.key}
              onClick={() => setFilterCat(c.key)}
              style={{
                ...libStyles.filterTab,
                ...(filterCat === c.key ? {
                  background: `${c.color}22`,
                  borderColor: c.color,
                  color: c.color,
                } : {}),
              }}
            >
              <span>{c.emoji}</span> {c.label} <span style={libStyles.filterCount}>{catCounts[c.key] || 0}</span>
            </button>
          ))}
        </div>
        <div style={libStyles.searchBox}>
          <Search size={14} style={{ color: '#64748b' }} />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="이름 검색"
            style={libStyles.searchInput}
          />
        </div>
      </div>

      {/* 전술 탭 */}
      {subTab === 'tactics' && (
        filtered.length === 0 ? (
          <div style={libStyles.empty}>
            {libraryTactics.length === 0 ? (
              <>
                <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>저장된 전술이 없어요</div>
                <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                  전술·훈련 탭에서 <strong style={{ color: '#4ade80' }}>"라이브러리에 저장"</strong> 버튼을 눌러<br />
                  전술 카드로 보관해보세요
                </div>
              </>
            ) : (
              <div style={{ color: '#94a3b8' }}>검색 조건에 맞는 전술이 없어요</div>
            )}
          </div>
        ) : (
          <div style={libStyles.grid}>
            {filtered.map((tactic) => (
              <LibraryTacticCard
                key={tactic.id}
                tactic={tactic}
                categories={TACTIC_CATEGORIES}
                onLoad={() => setOpenConfirm({ entry: tactic, isDrill: false })}
                onRename={() => setRenaming({ id: tactic.id, name: tactic.name, category: tactic.category })}
                onDelete={() => setDeleteConfirm(tactic)}
              />
            ))}
          </div>
        )
      )}

      {/* 훈련 탭 */}
      {subTab === 'drills' && (
        filtered.length === 0 ? (
          <div style={libStyles.empty}>
            {libraryDrills.length === 0 ? (
              <>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🏃</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>저장된 드릴이 없어요</div>
                <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                  전술·훈련 탭에서 <strong style={{ color: '#4ade80' }}>"라이브러리에 저장"</strong> 버튼을 눌러<br />
                  훈련 드릴로 보관해보세요
                </div>
              </>
            ) : (
              <div style={{ color: '#94a3b8' }}>검색 조건에 맞는 드릴이 없어요</div>
            )}
          </div>
        ) : (
          <div style={libStyles.grid}>
            {filtered.map((drill) => (
              <LibraryTacticCard
                key={drill.id}
                tactic={drill}
                categories={DRILL_CATEGORIES}
                onLoad={() => setOpenConfirm({ entry: drill, isDrill: true })}
                onRename={() => setRenaming({ id: drill.id, name: drill.name, category: drill.category, isDrill: true })}
                onDelete={() => setDeleteConfirm({ ...drill, isDrill: true })}
              />
            ))}
          </div>
        )
      )}

      {/* 삭제 확인 모달 */}
      {deleteConfirm && (
        <ConfirmModal
          title={deleteConfirm.isDrill ? '드릴 삭제' : '전술 삭제'}
          message={<>'<strong style={{ color: '#fca5a5' }}>{deleteConfirm.name}</strong>'을 라이브러리에서 삭제할까요?<br />이 작업은 되돌릴 수 없어요.</>}
          confirmLabel="삭제"
          confirmColor="#ef4444"
          onConfirm={() => {
            if (deleteConfirm.isDrill) onDeleteDrill?.(deleteConfirm.id);
            else onDeleteTactic(deleteConfirm.id);
            setDeleteConfirm(null);
          }}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {/* 이름 변경 모달 */}
      {renaming && (
        <RenameTacticModal
          initialName={renaming.name}
          initialCategory={renaming.category}
          isDrill={renaming.isDrill}
          onSave={(newName, newCat) => {
            if (renaming.isDrill) onRenameDrill?.(renaming.id, newName, newCat);
            else onRenameTactic(renaming.id, newName, newCat);
            setRenaming(null);
          }}
          onCancel={() => setRenaming(null)}
        />
      )}

      {/* v17 개선 4: 열기 확인 모달 */}
      {openConfirm && (
        <ConfirmModal
          title={`${openConfirm.isDrill ? '드릴' : '전술'} 불러오기`}
          message={
            <div style={{ lineHeight: 1.7 }}>
              <div><strong style={{ color: '#fde047' }}>"{openConfirm.entry.name}"</strong>을 열까요?</div>
              <div style={{ marginTop: 8, fontSize: 12, color: '#fca5a5' }}>
                ⚠️ 해당 파일을 열면 <strong>전술 및 훈련 탭의 내용이 사라집니다.</strong>
              </div>
              <div style={{ marginTop: 4, fontSize: 11, color: '#94a3b8' }}>
                💡 현재 작업 내용은 먼저 라이브러리에 저장해두세요
              </div>
            </div>
          }
          confirmLabel="열기"
          confirmColor="#22c55e"
          onConfirm={() => {
            if (openConfirm.isDrill) onLoadDrill?.(openConfirm.entry);
            else onLoadTactic(openConfirm.entry);
            setOpenConfirm(null);
          }}
          onCancel={() => setOpenConfirm(null)}
        />
      )}
    </div>
  );
};

// v14: 이름 변경 모달
const RenameTacticModal = ({ initialName, initialCategory, onSave, onCancel, isDrill = false }) => {
  const categories = isDrill ? DRILL_CATEGORIES : TACTIC_CATEGORIES;
  const [name, setName] = React.useState(initialName);
  const [category, setCategory] = React.useState(initialCategory);
  const ref = React.useRef(null);

  React.useEffect(() => {
    const t = setTimeout(() => { ref.current?.focus(); ref.current?.select(); }, 50);
    return () => clearTimeout(t);
  }, []);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed, category);
  };

  return (
    <div style={modalStyles.backdrop} onPointerDown={onCancel}>
      <div style={{ ...modalStyles.modal, maxWidth: 420 }} onPointerDown={(e) => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <div>
            <div style={modalStyles.title}>전술 정보 편집</div>
          </div>
          <button style={modalStyles.closeBtn} onClick={onCancel}>
            <X size={16} />
          </button>
        </div>
        <div style={modalStyles.body}>
          <div>
            <div style={libStyles.label}>전술 이름</div>
            <input
              ref={ref}
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel(); }}
              style={libStyles.input}
            />
          </div>
          <div>
            <div style={libStyles.label}>카테고리</div>
            <div style={libStyles.catGrid}>
              {categories.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  style={{
                    ...libStyles.catBtn,
                    ...(category === c.key ? {
                      background: c.color,
                      color: '#0f172a',
                      borderColor: c.color,
                    } : {}),
                  }}
                >
                  <span style={{ fontSize: 16 }}>{c.emoji}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div style={modalStyles.footer}>
          <button style={modalStyles.cancelBtn} onClick={onCancel}>취소</button>
          <button
            style={{ ...modalStyles.applyBtn, background: '#22c55e', color: '#0f172a' }}
            onClick={handleSave}
            disabled={!name.trim()}
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
};

// v14: 라이브러리 카드 (전술/드릴 공용)
const LibraryTacticCard = ({ tactic, onLoad, onRename, onDelete, categories = TACTIC_CATEGORIES }) => {
  const cat = categories.find((c) => c.key === tactic.category) || categories[categories.length - 1];
  const cutCount = tactic.snapshot?.cuts?.length || 0;
  const firstCut = tactic.snapshot?.cuts?.[0] || {};
  const playerCount = Object.keys(firstCut.players || {}).length;

  // 저장 날짜 포맷
  const formatDate = (iso) => {
    const d = new Date(iso);
    const now = new Date();
    const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return '오늘';
    if (diffDays === 1) return '어제';
    if (diffDays < 7) return `${diffDays}일 전`;
    return d.toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' });
  };

  return (
    <div style={libStyles.card}>
      {/* 카테고리 액센트 */}
      <div style={{ ...libStyles.cardAccent, background: cat.color }} />

      {/* 썸네일 */}
      <div style={libStyles.thumbnail}>
        <TacticThumbnail snapshot={tactic.snapshot} />
      </div>

      {/* 정보 */}
      <div style={libStyles.cardBody}>
        <div style={libStyles.cardHeader}>
          <div style={{ ...libStyles.cardCatBadge, background: `${cat.color}22`, color: cat.color }}>
            {cat.emoji} {cat.label}
          </div>
          <div style={libStyles.cardDate}>{formatDate(tactic.savedAt)}</div>
        </div>
        <div style={libStyles.cardName}>{tactic.name}</div>
        <div style={libStyles.cardMeta}>
          컷 {cutCount}개 · 선수 {playerCount}명
          <span style={{
            marginLeft: 6,
            padding: '1px 6px',
            borderRadius: 6,
            fontSize: 9,
            fontWeight: 700,
            background: tactic.snapshot?.boardOrientation === 'portrait' ? 'rgba(99,102,241,0.2)' : 'rgba(34,197,94,0.15)',
            color: tactic.snapshot?.boardOrientation === 'portrait' ? '#a5b4fc' : '#4ade80',
            border: `1px solid ${tactic.snapshot?.boardOrientation === 'portrait' ? 'rgba(99,102,241,0.3)' : 'rgba(34,197,94,0.25)'}`,
          }}>
            {tactic.snapshot?.boardOrientation === 'portrait' ? '세로' : '가로'}
          </span>
        </div>

        {/* 액션 버튼 */}
        <div style={libStyles.cardActions}>
          <button style={{ ...libStyles.cardActionBtn, background: cat.color, color: '#0f172a' }} onClick={onLoad}>
            <FolderOpen size={12} /> 열기
          </button>
          <button style={libStyles.cardActionBtnSmall} onClick={onRename} title="이름 변경">
            <Edit3 size={12} />
          </button>
          <button style={{ ...libStyles.cardActionBtnSmall, color: '#fca5a5' }} onClick={onDelete} title="삭제">
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};

// v14: 전술 썸네일 (미니 필드 렌더)
const TacticThumbnail = ({ snapshot }) => {
  const firstCut = snapshot?.cuts?.[0] || {};
  const bg = snapshot?.bgColor || '#2f8f4e';
  const isPortrait = snapshot?.boardOrientation === 'portrait';
  // 썸네일 크기: 가로는 200×140, 세로는 105×140 (비율 유지)
  const W = isPortrait ? 105 : 200;
  const H = 140;
  const srcW = isPortrait ? 420 : 560;
  const srcH = isPortrait ? 560 : 420;
  const scaleX = W / srcW;
  const scaleY = H / srcH;

  const players = Object.values(firstCut.players || {});
  const balls = Object.values(firstCut.balls || {});
  const teams = snapshot?.teams || {};

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ display: 'block', borderRadius: '10px 10px 0 0' }}>
      {/* 배경 */}
      <rect x={0} y={0} width={W} height={H} fill={bg} />
      {/* 필드 라인 (단순화) */}
      <rect x={3} y={3} width={W - 6} height={H - 6} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
      {isPortrait ? (
        <>
          {/* 세로 보드 라인 */}
          <line x1={3} y1={H / 2} x2={W - 3} y2={H / 2} stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
          <circle cx={W / 2} cy={H / 2} r={10} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
          <rect x={W * 0.2} y={3} width={W * 0.6} height={H * 0.12} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" />
          <rect x={W * 0.2} y={H - 3 - H * 0.12} width={W * 0.6} height={H * 0.12} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" />
        </>
      ) : (
        <>
          {/* 가로 보드 라인 */}
          <line x1={W / 2} y1={3} x2={W / 2} y2={H - 3} stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
          <circle cx={W / 2} cy={H / 2} r={14} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
          <rect x={3} y={H * 0.3} width={W * 0.12} height={H * 0.4} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" />
          <rect x={W - 3 - W * 0.12} y={H * 0.3} width={W * 0.12} height={H * 0.4} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" />
        </>
      )}
      {/* 선수들 */}
      {players.map((p) => {
        const team = teams[p.team] || { stripe1: '#ef4444' };
        return (
          <circle key={p.id} cx={p.x * scaleX} cy={p.y * scaleY} r={3.5}
            fill={team.stripe1} stroke="rgba(255,255,255,0.8)" strokeWidth="0.6" />
        );
      })}
      {/* 공 */}
      {balls.map((b) => (
        <circle key={b.id} cx={b.x * scaleX} cy={b.y * scaleY} r={2} fill="#ffffff" stroke="#000" strokeWidth="0.4" />
      ))}
    </svg>
  );
};

// ─────────────────────────────────────────────
// v28: ThreeDView — PWA/앱 단계에서 본격 구현 예정
// ─────────────────────────────────────────────
const ThreeDView = ({ onBackTo2D }) => (
  <div style={{
    position: 'relative',
    width: '100%',
    maxWidth: 900,
    aspectRatio: `${FIELD_W}/${FIELD_H}`,
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
    background: 'linear-gradient(135deg, #0a1628 0%, #0d2137 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }}>
    {/* 배경 필드 라인 (장식) */}
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.06 }} viewBox="0 0 560 420">
      <rect x="10" y="10" width="540" height="400" fill="none" stroke="white" strokeWidth="2"/>
      <line x1="280" y1="10" x2="280" y2="410" stroke="white" strokeWidth="2"/>
      <circle cx="280" cy="210" r="55" fill="none" stroke="white" strokeWidth="2"/>
      <rect x="10" y="126" width="88" height="168" fill="none" stroke="white" strokeWidth="1.5"/>
      <rect x="462" y="126" width="88" height="168" fill="none" stroke="white" strokeWidth="1.5"/>
    </svg>

    <div style={{ textAlign: 'center', position: 'relative', zIndex: 1, padding: '0 40px' }}>
      <div style={{ fontSize: 52, marginBottom: 16 }}>🏟️</div>
      <div style={{
        fontSize: 22, fontWeight: 900, color: '#f1f5f9',
        fontFamily: "'Bebas Neue', Impact, sans-serif",
        letterSpacing: 2, marginBottom: 8,
      }}>
        3D 시각화
      </div>
      <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.7, marginBottom: 20 }}>
        현장감 있는 3D 뷰는 <strong style={{ color: '#cbd5e1' }}>PWA / 앱 출시 단계</strong>에서<br/>
        Three.js 기반으로 본격 구현될 예정이에요.<br/>
        지금은 2D에서 모든 기능을 완성하는 중이에요.
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
        {['⚽ 선수 캐릭터', '🏟️ 실제 경기장', '🎥 자유 카메라', '▶ 애니메이션'].map(item => (
          <div key={item} style={{
            padding: '5px 12px',
            background: 'rgba(99,102,241,0.15)',
            border: '1px solid rgba(99,102,241,0.35)',
            borderRadius: 20,
            fontSize: 11,
            color: '#a5b4fc',
            fontWeight: 700,
          }}>{item}</div>
        ))}
      </div>
      <button
        onClick={onBackTo2D}
        style={{
          padding: '10px 24px',
          background: 'linear-gradient(135deg, #22c55e, #16a34a)',
          border: 'none',
          borderRadius: 8,
          color: 'white',
          fontSize: 13,
          fontWeight: 800,
          cursor: 'pointer',
          boxShadow: '0 4px 14px rgba(34,197,94,0.3)',
        }}
      >
        ← 2D 전술판으로 돌아가기
      </button>
    </div>
  </div>
);

const ColorDot = ({ color, onChange, title }) => (
  <label style={{ ...styles.colorDot, background: color }} title={title}>
    <input type="color" value={color} onChange={(e) => onChange(e.target.value)} style={{ opacity: 0, width: 0, height: 0 }} />
  </label>
);

const MiniJersey = ({ team, teamKey }) => {
  const clipId = `miniClip-${teamKey}`;
  const shape = "M 3 2 L 23 2 L 25 6 L 22 8 L 22 28 L 4 28 L 4 8 L 1 6 Z";
  return (
    <svg width="26" height="30" viewBox="0 0 26 30">
      <defs>
        <clipPath id={clipId}>
          <path d={shape} />
        </clipPath>
      </defs>
      <path d={shape} fill={team.stripe1} stroke="#000" strokeWidth="0.5" />
      <g clipPath={`url(#${clipId})`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={3 + i * 4} y={2} width={4} height={26} fill={i % 2 === 0 ? team.stripe1 : team.stripe2} />
        ))}
      </g>
      <text x="13" y="19" textAnchor="middle" fontSize="10" fontWeight="900" fill={team.text}>9</text>
    </svg>
  );
};

const ToolBtn = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} style={{ ...styles.toolBtn, ...(active ? styles.toolBtnActive : {}) }}>
    {icon}
    <span>{label}</span>
  </button>
);

const TextEditorOverlay = ({ x, y, fieldSize, svgRef, color, onConfirm, onCancel }) => {
  const [val, setVal] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => { ref.current?.focus(); }, 0);
    return () => clearTimeout(t);
  }, []);

  const screenPos = (() => {
    const svg = svgRef.current;
    if (!svg) return { left: 0, top: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = rect.width / fieldSize.w;
    const scaleY = rect.height / fieldSize.h;
    return { left: x * scaleX, top: y * scaleY };
  })();

  return (
    <div style={{ position: 'absolute', left: screenPos.left, top: screenPos.top, transform: 'translate(-50%, -50%)', zIndex: 10 }}>
      <input
        ref={ref}
        value={val}
        onChange={(e) => setVal(e.target.value.slice(0, 30))}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') onConfirm(val);
          if (e.key === 'Escape') onCancel();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onBlur={() => onConfirm(val)}
        placeholder="입력 후 Enter"
        style={{
          padding: '5px 9px',
          borderRadius: 6,
          border: `2px solid ${color || '#fde047'}`,
          background: 'rgba(15,23,42,0.95)',
          color: '#fff',
          fontSize: 13,
          fontFamily: 'system-ui',
          outline: 'none',
          minWidth: 150,
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        }}
      />
    </div>
  );
};

// ---------- 스타일 ----------
const styles = {
  app: { display: 'flex', flexDirection: 'column', height: '100dvh', maxHeight: '100dvh', overflow: 'hidden', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#e2e8f0', fontFamily: "'Inter', system-ui, sans-serif", paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)', boxSizing: 'border-box' },

  // v11: 상단 네비게이션
  topNav: {
    display: 'flex',
    alignItems: 'center',
    gap: 'clamp(4px, 1vw, 16px)',
    padding: 'clamp(4px, 0.8vh, 8px) clamp(8px, 1.5vw, 16px)',
    background: 'rgba(15,23,42,0.95)',
    borderBottom: '1px solid rgba(148,163,184,0.15)',
    backdropFilter: 'blur(10px)',
    position: 'sticky',
    top: 0,
    zIndex: 50,
    flexShrink: 0,
    minHeight: 0,
    flexWrap: 'nowrap',
    overflowX: 'auto',
  },
  navBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingRight: 16,
    borderRight: '1px solid rgba(148,163,184,0.15)',
    minWidth: 'clamp(120px, 18vw, 180px)',
  },
  navBrandMark: {
    fontSize: 22,
    width: 36,
    height: 36,
    borderRadius: 10,
    background: 'linear-gradient(135deg, #22c55e, #15803d)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 3px 10px rgba(34,197,94,0.3)',
  },
  navTeamName: {
    fontSize: 14,
    fontWeight: 800,
    color: '#f1f5f9',
    letterSpacing: 0.3,
    lineHeight: 1.2,
  },
  navSeason: {
    fontSize: 10,
    color: '#94a3b8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 1,
  },
  navTabs: {
    display: 'flex',
    gap: 4,
    flex: 1,
  },
  navTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    background: 'transparent',
    border: '1px solid transparent',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    transition: 'all 0.15s',
  },
  navTabActive: {
    background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(34,197,94,0.05))',
    border: '1px solid rgba(34,197,94,0.4)',
    color: '#4ade80',
    boxShadow: '0 2px 8px rgba(34,197,94,0.2)',
  },
  navTabDisabled: {
    opacity: 0.45,
    cursor: 'not-allowed',
  },
  navTabBadge: {
    marginLeft: 2,
    fontSize: 10,
    background: 'rgba(99,102,241,0.25)',
    color: '#a5b4fc',
    padding: '1px 6px',
    borderRadius: 8,
    fontWeight: 800,
    fontFamily: 'monospace',
  },
  navTabSoon: {
    marginLeft: 2,
    fontSize: 9,
    background: 'rgba(148,163,184,0.15)',
    color: '#94a3b8',
    padding: '1px 5px',
    borderRadius: 6,
    fontWeight: 700,
  },
  navActions: {
    display: 'flex',
    gap: 6,
  },
  navMiniBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 12px',
    background: 'rgba(30,41,59,0.7)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.15s',
    letterSpacing: 0.3,
  },

  // v11: 준비 중 화면
  comingSoon: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  comingSoonCard: {
    background: 'rgba(15,23,42,0.6)',
    border: '1px solid rgba(148,163,184,0.15)',
    borderRadius: 20,
    padding: '50px 60px',
    textAlign: 'center',
    maxWidth: 420,
    boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
  },
  comingSoonIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  comingSoonTitle: {
    fontSize: 28,
    fontWeight: 900,
    color: '#f1f5f9',
    marginBottom: 10,
    letterSpacing: 1,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  comingSoonDesc: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 1.6,
    marginBottom: 20,
  },
  comingSoonBadge: {
    display: 'inline-block',
    padding: '6px 14px',
    background: 'rgba(34,197,94,0.12)',
    border: '1px solid rgba(34,197,94,0.4)',
    color: '#4ade80',
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 0.5,
  },

  sidebar: { width: 'clamp(200px, 26vw, 300px)', flexShrink: 0, height: '100%', maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden', background: 'rgba(15,23,42,0.85)', borderRight: '1px solid rgba(148,163,184,0.12)', padding: '12px 12px 40px', backdropFilter: 'blur(10px)', boxSizing: 'border-box' },
  brand: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid rgba(148,163,184,0.12)' },
  brandMark: { fontSize: 28, width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, #22c55e, #15803d)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(34,197,94,0.3)' },
  brandTitle: { fontSize: 18, fontWeight: 900, letterSpacing: 2, color: '#f1f5f9' },
  brandSub: { fontSize: 10, color: '#94a3b8', letterSpacing: 1.5, textTransform: 'uppercase' },
  undoBtn: { width: '100%', padding: '8px 12px', marginBottom: 6, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.4)', color: '#a5b4fc', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'all 0.15s' },
  // v17 개선 2: 전체 삭제 버튼
  clearBoardBtn: { width: '100%', padding: '7px 12px', marginBottom: 18, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, transition: 'all 0.15s' },

  // v10: 저장/불러오기
  saveLoadRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 6,
    marginBottom: 8,
  },
  saveBtn: {
    padding: '9px 10px',
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    border: 'none',
    borderRadius: 8,
    color: 'white',
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 0.3,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    boxShadow: '0 3px 10px rgba(34,197,94,0.25)',
    transition: 'all 0.15s',
  },
  loadBtn: {
    padding: '9px 10px',
    background: 'rgba(59,130,246,0.15)',
    border: '1px solid rgba(59,130,246,0.5)',
    borderRadius: 8,
    color: '#93c5fd',
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 0.3,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    transition: 'all 0.15s',
  },

  // 토스트
  toast: {
    position: 'fixed',
    bottom: 30,
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '10px 20px',
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 700,
    boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
    zIndex: 200,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    letterSpacing: 0.3,
    maxWidth: '80vw',
  },
  toastSuccess: {
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    color: 'white',
    border: '1px solid rgba(255,255,255,0.2)',
  },
  toastError: {
    background: 'linear-gradient(135deg, #ef4444, #dc2626)',
    color: 'white',
    border: '1px solid rgba(255,255,255,0.2)',
  },
  undoBadge: { marginLeft: 'auto', fontSize: 10, background: 'rgba(99,102,241,0.25)', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' },
  pathBadge: {
    marginTop: -10,
    marginBottom: 18,
    padding: '6px 10px',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: 8,
    fontSize: 11,
    color: '#e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pathBadgeBtn: {
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.3)',
    color: '#cbd5e1',
    borderRadius: 4,
    padding: '2px 6px',
    fontSize: 10,
    cursor: 'pointer',
    fontWeight: 600,
  },
  section: { marginBottom: 18 },
  sectionTitle: { fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', color: '#64748b', marginBottom: 10 },
  sectionBody: { display: 'flex', flexDirection: 'column', gap: 8 },
  cutList: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  cutChip: { display: 'flex', alignItems: 'center', background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(148,163,184,0.15)', borderRadius: 8, overflow: 'hidden' },
  cutChipActive: { background: 'linear-gradient(135deg, #22c55e, #16a34a)', borderColor: '#22c55e', boxShadow: '0 2px 8px rgba(34,197,94,0.4)' },
  cutChipBtn: { padding: '5px 10px', background: 'transparent', border: 'none', color: 'inherit', fontSize: 12, fontWeight: 700, cursor: 'pointer', minWidth: 24 },
  cutAction: { padding: '5px 5px', background: 'rgba(0,0,0,0.2)', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  addCutBtn: { padding: '5px 10px', background: 'rgba(34,197,94,0.1)', border: '1px dashed rgba(34,197,94,0.5)', color: '#22c55e', fontSize: 11, fontWeight: 600, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 },
  hint: { fontSize: 10, color: '#64748b', marginTop: 4, lineHeight: 1.4 },

  formationGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  formationBtn: {
    padding: '8px 10px',
    background: 'linear-gradient(135deg, rgba(34,197,94,0.08), rgba(34,197,94,0.02))',
    border: '1px solid rgba(34,197,94,0.3)',
    borderRadius: 8,
    color: '#e2e8f0',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.15s',
  },
  formationLabel: {
    fontSize: 13,
    fontWeight: 900,
    color: '#4ade80',
    letterSpacing: 0.5,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  formationDesc: { fontSize: 9, color: '#94a3b8', marginTop: 2 },

  // v21: 팀 유니폼 섹션 레이아웃
  teamBlock: {
    marginBottom: 10,
    padding: '8px 10px',
    background: 'rgba(15,23,42,0.4)',
    borderRadius: 8,
    border: '1px solid rgba(148,163,184,0.12)',
  },
  teamBlockLabel: {
    fontSize: 12,
    fontWeight: 900,
    color: '#f1f5f9',
    letterSpacing: 0.5,
    marginBottom: 6,
    paddingBottom: 4,
    borderBottom: '1px solid rgba(148,163,184,0.12)',
  },
  teamRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 },
  teamSubLabel: {
    fontSize: 10,
    fontWeight: 800,
    color: '#94a3b8',
    width: 26,
    flexShrink: 0,
    letterSpacing: 0.3,
  },
  teamLegend: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '6px 10px',
    marginBottom: 6,
    background: 'rgba(15,23,42,0.5)',
    borderRadius: 6,
    fontSize: 10,
    color: '#94a3b8',
  },
  teamLegendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontWeight: 700,
    color: '#cbd5e1',
  },
  teamLegendDot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
    display: 'inline-block',
  },
  teamLabel: { fontSize: 12, fontWeight: 700, color: '#cbd5e1' },
  teamJerseyPreview: { display: 'flex', justifyContent: 'center' },
  colorInputs: { display: 'flex', gap: 6, justifyContent: 'flex-end' },
  colorDot: { width: 20, height: 20, borderRadius: '50%', cursor: 'pointer', border: '2px solid rgba(255,255,255,0.2)', display: 'block' },
  addGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  addBtn: { padding: '8px 10px', background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: 8, color: '#e2e8f0', fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s' },
  addBtnWithColor: {
    padding: '8px 10px',
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 8,
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  addColorDot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
    flexShrink: 0,
    border: '1px solid rgba(255,255,255,0.2)',
  },

  equipRow: {
    display: 'grid',
    gridTemplateColumns: '40px 40px 1fr',
    alignItems: 'center',
    gap: 10,
    padding: '6px 8px',
    background: 'rgba(30,41,59,0.4)',
    borderRadius: 8,
  },
  equipLabel: { fontSize: 12, fontWeight: 700, color: '#cbd5e1' },
  equipPreview: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: 'rgba(47,143,78,0.35)',
    borderRadius: 6,
    height: 30,
  },
  rotatePresets: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 1fr)',
    gap: 3,
    marginTop: 4,
  },
  rotatePresetBtn: {
    padding: '4px 0',
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 4,
    color: '#cbd5e1',
    fontSize: 9,
    fontWeight: 600,
    cursor: 'pointer',
  },
  rotatePresetBtnActive: {
    background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
    borderColor: '#fbbf24',
    color: '#0f172a',
  },
  // v18: 선수 크기 프리셋 버튼
  toolGrid: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 },
  toolBtn: { padding: '8px 4px', background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: 8, color: '#cbd5e1', fontSize: 9, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 },
  toolBtnActive: { background: 'linear-gradient(135deg, #fbbf24, #f59e0b)', borderColor: '#fbbf24', color: '#0f172a', boxShadow: '0 2px 8px rgba(251,191,36,0.3)' },
  annColorRow: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 },
  swatches: { display: 'flex', gap: 4 },
  swatch: { width: 18, height: 18, borderRadius: '50%', border: '2px solid', cursor: 'pointer' },
  empty: { fontSize: 11, color: '#64748b', padding: '8px 0', fontStyle: 'italic' },
  editBlock: { display: 'flex', flexDirection: 'column', gap: 8 },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  fieldLabel: { fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 },
  input: { padding: '6px 8px', background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: 6, color: '#f1f5f9', fontSize: 12, outline: 'none' },
  teamPicker: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  teamPickBtn: { padding: '6px 0', border: '2px solid', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer', background: 'transparent', color: '#cbd5e1' },
  colorPicker: { width: 32, height: 28, border: '1px solid rgba(148,163,184,0.2)', borderRadius: 6, cursor: 'pointer', background: 'transparent' },
  slider: { width: '100%', accentColor: '#22c55e' },
  deleteBtn: { padding: '6px 10px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 4 },
  bgRow: { display: 'flex', alignItems: 'center', gap: 8 },
  bgSwatches: { display: 'flex', gap: 4 },
  bgSwatch: { width: 22, height: 22, borderRadius: 6, border: '2px solid', cursor: 'pointer' },
  bgModeRow: { display: 'flex', gap: 4, marginBottom: 6 },
  bgModeBtn: {
    flex: 1,
    padding: '6px 8px',
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 6,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  bgModeBtnActive: {
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    borderColor: '#22c55e',
    color: '#0f172a',
    boxShadow: '0 2px 6px rgba(34,197,94,0.35)',
  },
  playBtn: { padding: '10px 16px', background: 'linear-gradient(135deg, #22c55e, #16a34a)', border: 'none', color: 'white', fontSize: 12, fontWeight: 700, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '0 4px 12px rgba(34,197,94,0.3)' },
  shortcutBox: { marginTop: 20, padding: 10, background: 'rgba(15,23,42,0.6)', border: '1px solid rgba(148,163,184,0.1)', borderRadius: 8 },
  shortcutTitle: { fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', color: '#64748b', marginBottom: 8 },
  shortcutRow: { fontSize: 11, color: '#94a3b8', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 },
  kbd: { background: 'rgba(30,41,59,0.9)', border: '1px solid rgba(148,163,184,0.3)', borderRadius: 3, padding: '1px 5px', fontSize: 10, fontFamily: 'monospace', color: '#f1f5f9' },
  main: { flex: 1, padding: 'clamp(6px, 1.5vw, 16px) clamp(8px, 2vw, 20px)', display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, overflow: 'hidden' },
  canvasHeader: { display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6, flexShrink: 0, flexWrap: 'wrap' },
  cutIndicator: { display: 'flex', alignItems: 'baseline', gap: 6, padding: '6px 14px', background: 'rgba(30,41,59,0.6)', borderRadius: 20, border: '1px solid rgba(148,163,184,0.15)' },
  cutIndicatorLabel: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1.5, fontWeight: 700 },
  cutIndicatorValue: { fontSize: 22, fontWeight: 900, color: '#22c55e', fontFamily: "'Bebas Neue', Impact, sans-serif" },
  cutIndicatorOf: { fontSize: 12, color: '#94a3b8', fontWeight: 600 },
  livePulse: { padding: '4px 10px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontSize: 10, fontWeight: 700, borderRadius: 12, letterSpacing: 1.5 },
  // v22: 2D/3D 토글
  viewToggle: {
    display: 'flex',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 8,
    overflow: 'hidden',
    flexShrink: 0,
  },
  viewToggleBtn: {
    padding: '3px 8px',
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 800,
    cursor: 'pointer',
    letterSpacing: 0.5,
    transition: 'all 0.15s',
  },
  viewToggleBtnActive: {
    background: 'rgba(148,163,184,0.2)',
    color: '#f1f5f9',
  },
  toolIndicator: { padding: '4px 12px', background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.4)', color: '#fde047', fontSize: 11, fontWeight: 700, borderRadius: 12, letterSpacing: 0.5 },

  // v14: 라이브러리 저장/열기 버튼
  libSaveBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 3,
    padding: '3px 8px',
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    border: 'none',
    borderRadius: 6,
    color: 'white',
    fontSize: 10,
    fontWeight: 800,
    cursor: 'pointer',
    letterSpacing: 0.3,
    boxShadow: '0 3px 10px rgba(34,197,94,0.25)',
  },
  libLoadBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 12px',
    background: 'rgba(99,102,241,0.15)',
    border: '1px solid rgba(99,102,241,0.4)',
    borderRadius: 8,
    color: '#a5b4fc',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: 0.3,
  },
  canvasWrap: { position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, minHeight: 0, minWidth: 0, height: '100%', overflow: 'hidden' },
  footer: { marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#64748b' },
  footerLabel: { padding: '2px 6px', background: 'rgba(251,191,36,0.15)', color: '#fde047', borderRadius: 4, marginRight: 6, fontWeight: 700 },
  footerMeta: { fontFamily: 'monospace', fontSize: 10, letterSpacing: 0.5 },
  clearPathsBtn: {
    padding: '3px 10px',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.2)',
    color: '#e2e8f0',
    borderRadius: 12,
    fontSize: 10,
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: 0.3,
  },
};

const modalStyles = {
  backdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.6)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    padding: 20,
  },
  modal: {
    background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 16,
    width: '100%',
    maxWidth: 420,
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
    overflow: 'hidden',
  },
  header: {
    padding: '18px 20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid rgba(148,163,184,0.1)',
  },
  title: {
    fontSize: 22,
    fontWeight: 900,
    color: '#4ade80',
    fontFamily: "'Bebas Neue', Impact, sans-serif",
    letterSpacing: 1.5,
  },
  subtitle: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: 'rgba(148,163,184,0.1)',
    border: 'none',
    color: '#cbd5e1',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 },
  notice: {
    padding: '8px 10px',
    background: 'rgba(251,191,36,0.1)',
    border: '1px solid rgba(251,191,36,0.3)',
    color: '#fde047',
    borderRadius: 6,
    fontSize: 11,
    lineHeight: 1.5,
  },
  fieldLabel: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 4,
  },
  teamGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 8,
  },
  teamBtn: {
    padding: '12px 0',
    border: '2px solid',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  sideRow: { display: 'flex', gap: 6 },
  sideBtn: {
    flex: 1,
    padding: '8px 10px',
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 10,
    fontWeight: 600,
    cursor: 'pointer',
  },
  sideBtnActive: {
    background: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(34,197,94,0.1))',
    borderColor: '#22c55e',
    color: '#4ade80',
  },
  footer: {
    padding: '14px 20px',
    display: 'flex',
    gap: 8,
    justifyContent: 'flex-end',
    borderTop: '1px solid rgba(148,163,184,0.1)',
    background: 'rgba(0,0,0,0.15)',
  },
  cancelBtn: {
    padding: '8px 16px',
    background: 'transparent',
    border: '1px solid rgba(148,163,184,0.3)',
    color: '#cbd5e1',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  applyBtn: {
    padding: '8px 16px',
    border: 'none',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    letterSpacing: 0.5,
  },
};

// v11: 선수단 전용 스타일
const squadStyles = {
  container: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: '24px 32px 40px',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 20,
    flexWrap: 'wrap',
  },
  headerLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  teamName: {
    fontSize: 28,
    fontWeight: 900,
    color: '#f1f5f9',
    letterSpacing: 0.5,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  teamNameInput: {
    fontSize: 28,
    fontWeight: 900,
    background: 'rgba(15,23,42,0.8)',
    border: '2px solid rgba(34,197,94,0.5)',
    borderRadius: 6,
    padding: '2px 10px',
    color: '#f1f5f9',
    outline: 'none',
    fontFamily: "'Bebas Neue', Impact, sans-serif",
    letterSpacing: 0.5,
  },
  teamSub: {
    fontSize: 11,
    color: '#94a3b8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: 700,
  },
  statGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 8,
  },
  statPill: {
    padding: '8px 14px',
    background: 'rgba(15,23,42,0.6)',
    border: '1px solid',
    borderRadius: 10,
    textAlign: 'center',
    minWidth: 80,
  },
  statPillValue: {
    fontSize: 20,
    fontWeight: 900,
    lineHeight: 1,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  statPillLabel: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 2,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: 700,
  },
  controls: {
    display: 'flex',
    gap: 10,
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: '12px 14px',
    background: 'rgba(15,23,42,0.5)',
    borderRadius: 10,
    border: '1px solid rgba(148,163,184,0.1)',
  },
  filterTabs: {
    display: 'flex',
    gap: 4,
    flex: 1,
  },
  filterTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    background: 'transparent',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  filterTabActive: {
    background: 'rgba(34,197,94,0.12)',
    borderColor: '#22c55e',
    color: '#4ade80',
  },
  filterCount: {
    fontSize: 9,
    padding: '1px 5px',
    background: 'rgba(148,163,184,0.15)',
    borderRadius: 5,
    color: '#cbd5e1',
    fontFamily: 'monospace',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 7,
    width: 200,
  },
  searchInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: '#f1f5f9',
    fontSize: 12,
    outline: 'none',
  },
  addPlayerBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    border: 'none',
    borderRadius: 8,
    color: 'white',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    letterSpacing: 0.3,
    boxShadow: '0 3px 10px rgba(34,197,94,0.3)',
  },
  attrConfigBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '7px 12px',
    background: 'rgba(99,102,241,0.12)',
    border: '1px solid rgba(99,102,241,0.4)',
    borderRadius: 8,
    color: '#a5b4fc',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: 0.3,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: 14,
  },
  empty: {
    gridColumn: '1 / -1',
    textAlign: 'center',
    padding: '60px 20px',
    color: '#94a3b8',
    fontSize: 13,
  },

  // 카드
  card: {
    position: 'relative',
    background: 'linear-gradient(135deg, rgba(30,41,59,0.9) 0%, rgba(15,23,42,0.9) 100%)',
    border: '1px solid rgba(148,163,184,0.15)',
    borderRadius: 14,
    padding: '14px 16px',
    cursor: 'pointer',
    overflow: 'hidden',
    transition: 'all 0.15s',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
  },
  cardAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardNumber: {
    fontSize: 32,
    fontWeight: 900,
    lineHeight: 1,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
    letterSpacing: 1,
  },
  cardPosBadge: {
    padding: '3px 8px',
    fontSize: 10,
    fontWeight: 900,
    color: '#0f172a',
    borderRadius: 5,
    letterSpacing: 0.8,
  },
  cardName: {
    fontSize: 15,
    fontWeight: 800,
    color: '#f1f5f9',
    marginTop: 4,
    letterSpacing: 0.2,
  },
  cardMeta: {
    display: 'flex',
    gap: 6,
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  cardAttributes: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    marginBottom: 10,
  },
  attrRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  attrIcon: {
    fontSize: 8,
    width: 24,
    textAlign: 'right',
    color: '#94a3b8',
    fontWeight: 700,
    letterSpacing: -0.3,
    flexShrink: 0,
    fontFamily: 'system-ui, sans-serif',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  attrBar: {
    flex: 1,
    height: 5,
    background: 'rgba(15,23,42,0.8)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  attrFill: {
    height: '100%',
    borderRadius: 3,
    transition: 'width 0.3s',
  },
  attrVal: {
    fontSize: 10,
    fontWeight: 800,
    color: '#cbd5e1',
    width: 16,
    textAlign: 'right',
    fontFamily: 'monospace',
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTop: '1px solid rgba(148,163,184,0.1)',
  },
  cardOverall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '4px 10px',
    border: '2px solid',
    borderRadius: 6,
  },
  cardOverallLabel: {
    fontSize: 8,
    fontWeight: 800,
    color: '#94a3b8',
    letterSpacing: 1,
  },
  cardOverallValue: {
    fontSize: 18,
    fontWeight: 900,
    lineHeight: 1,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  cardCondition: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 0.3,
  },

  // 편집 모달
  modalFieldLabel: {
    fontSize: 9,
    color: '#94a3b8',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  modalInput: {
    width: '100%',
    padding: '7px 10px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 6,
    color: '#f1f5f9',
    fontSize: 12,
    outline: 'none',
    boxSizing: 'border-box',
  },
  posGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: 4,
  },
  attrEditRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  attrEditLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: 70,
    fontSize: 11,
    fontWeight: 700,
    color: '#cbd5e1',
  },
  attrEditValue: {
    width: 28,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: 900,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
};

// v12: 능력치 편집 모달 스타일
const attrEditStyles = {
  defCard: {
    display: 'flex',
    gap: 10,
    padding: 12,
    background: 'rgba(15,23,42,0.5)',
    border: '1px solid rgba(148,163,184,0.15)',
    borderRadius: 10,
  },
  orderCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  orderBtn: {
    width: 22,
    height: 22,
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 4,
    color: '#cbd5e1',
    fontSize: 9,
    cursor: 'pointer',
  },
  mainCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  topRow: {
    display: 'flex',
    gap: 6,
    alignItems: 'center',
  },
  iconBtn: {
    width: 34,
    height: 34,
    fontSize: 18,
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelInput: {
    flex: 1,
    padding: '7px 10px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 6,
    color: '#f1f5f9',
    fontSize: 13,
    fontWeight: 700,
    outline: 'none',
  },
  removeBtn: {
    width: 28,
    height: 28,
    background: 'rgba(239,68,68,0.12)',
    border: '1px solid rgba(239,68,68,0.3)',
    color: '#fca5a5',
    borderRadius: 6,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPicker: {
    display: 'grid',
    gridTemplateColumns: 'repeat(10, 1fr)',
    gap: 4,
    padding: 8,
    background: 'rgba(15,23,42,0.6)',
    borderRadius: 6,
    border: '1px solid rgba(148,163,184,0.15)',
  },
  iconOption: {
    width: 28,
    height: 28,
    fontSize: 16,
    background: 'transparent',
    border: '1px solid transparent',
    borderRadius: 5,
    cursor: 'pointer',
  },
  iconOptionActive: {
    background: 'rgba(251,191,36,0.2)',
    border: '1px solid #fbbf24',
  },
  rangeRow: {
    display: 'flex',
    gap: 6,
    alignItems: 'flex-end',
  },
  rangeCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  rangeLabel: {
    fontSize: 9,
    color: '#94a3b8',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  numInput: {
    padding: '5px 8px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 5,
    color: '#f1f5f9',
    fontSize: 12,
    textAlign: 'center',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'monospace',
  },
  rangeArrow: {
    fontSize: 14,
    color: '#64748b',
    alignSelf: 'center',
    marginTop: 12,
  },
  invertLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 8px',
    background: 'rgba(15,23,42,0.6)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 5,
    fontSize: 9,
    color: '#cbd5e1',
    fontWeight: 600,
    cursor: 'pointer',
    lineHeight: 1.2,
    marginTop: 12,
  },
  preview: {
    fontSize: 10,
    color: '#94a3b8',
    fontFamily: 'monospace',
    padding: '5px 8px',
    background: 'rgba(15,23,42,0.4)',
    borderRadius: 5,
    border: '1px dashed rgba(148,163,184,0.2)',
  },
  addBtn: {
    padding: '8px 14px',
    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
    border: 'none',
    borderRadius: 7,
    color: 'white',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  },
  resetBtn: {
    padding: '8px 14px',
    background: 'rgba(148,163,184,0.1)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
};

// v14: 라이브러리 전용 스타일
const libStyles = {
  container: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: '24px 32px 40px',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 900,
    color: '#f1f5f9',
    letterSpacing: 0.5,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  subtitle: {
    fontSize: 11,
    color: '#94a3b8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: 700,
    marginTop: 2,
  },
  stats: {
    display: 'flex',
    gap: 8,
  },
  statItem: {
    padding: '8px 14px',
    background: 'rgba(99,102,241,0.12)',
    border: '1px solid rgba(99,102,241,0.4)',
    borderRadius: 10,
    textAlign: 'center',
    minWidth: 70,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 900,
    color: '#a5b4fc',
    lineHeight: 1,
    fontFamily: "'Bebas Neue', Impact, sans-serif",
  },
  statLabel: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 2,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: 700,
  },
  subTabs: {
    display: 'flex',
    gap: 4,
    borderBottom: '1px solid rgba(148,163,184,0.15)',
  },
  subTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    background: 'transparent',
    border: 'none',
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: 700,
    borderBottom: '2px solid transparent',
    marginBottom: -1,
  },
  subTabActive: {
    color: '#4ade80',
    borderBottom: '2px solid #22c55e',
  },
  subTabCount: {
    marginLeft: 2,
    fontSize: 10,
    background: 'rgba(34,197,94,0.2)',
    color: '#4ade80',
    padding: '1px 6px',
    borderRadius: 8,
    fontWeight: 800,
    fontFamily: 'monospace',
  },
  subTabSoon: {
    marginLeft: 2,
    fontSize: 9,
    background: 'rgba(148,163,184,0.15)',
    color: '#94a3b8',
    padding: '1px 5px',
    borderRadius: 6,
    fontWeight: 700,
  },
  controls: {
    display: 'flex',
    gap: 10,
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: '12px 14px',
    background: 'rgba(15,23,42,0.5)',
    borderRadius: 10,
    border: '1px solid rgba(148,163,184,0.1)',
  },
  filterTabs: {
    display: 'flex',
    gap: 4,
    flex: 1,
    flexWrap: 'wrap',
  },
  filterTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 10px',
    background: 'transparent',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  filterTabActive: {
    background: 'rgba(99,102,241,0.15)',
    borderColor: '#6366f1',
    color: '#a5b4fc',
  },
  filterCount: {
    fontSize: 9,
    padding: '1px 5px',
    background: 'rgba(148,163,184,0.15)',
    borderRadius: 5,
    color: '#cbd5e1',
    fontFamily: 'monospace',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 7,
    width: 200,
  },
  searchInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: '#f1f5f9',
    fontSize: 12,
    outline: 'none',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: 16,
  },
  empty: {
    textAlign: 'center',
    padding: '60px 20px',
  },
  card: {
    position: 'relative',
    background: 'linear-gradient(135deg, rgba(30,41,59,0.9) 0%, rgba(15,23,42,0.9) 100%)',
    border: '1px solid rgba(148,163,184,0.15)',
    borderRadius: 14,
    overflow: 'hidden',
    transition: 'all 0.15s',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
    display: 'flex',
    flexDirection: 'column',
  },
  cardAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    zIndex: 1,
  },
  thumbnail: {
    width: '100%',
    aspectRatio: '560 / 420',
    background: '#2f8f4e',
    borderBottom: '1px solid rgba(148,163,184,0.15)',
    overflow: 'hidden',
  },
  cardBody: {
    padding: '12px 14px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardCatBadge: {
    fontSize: 10,
    fontWeight: 800,
    padding: '3px 8px',
    borderRadius: 5,
    letterSpacing: 0.3,
  },
  cardDate: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: 600,
  },
  cardName: {
    fontSize: 15,
    fontWeight: 800,
    color: '#f1f5f9',
    letterSpacing: 0.2,
    lineHeight: 1.3,
  },
  cardMeta: {
    fontSize: 10,
    color: '#94a3b8',
    fontFamily: 'monospace',
    letterSpacing: 0.3,
  },
  cardActions: {
    display: 'flex',
    gap: 5,
    marginTop: 6,
  },
  cardActionBtn: {
    flex: 1,
    padding: '7px 10px',
    border: 'none',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 800,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    letterSpacing: 0.3,
  },
  cardActionBtnSmall: {
    width: 30,
    padding: '7px 0',
    background: 'rgba(30,41,59,0.8)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 6,
    color: '#cbd5e1',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 저장 모달
  label: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  input: {
    width: '100%',
    padding: '9px 12px',
    background: 'rgba(15,23,42,0.8)',
    border: '1px solid rgba(148,163,184,0.25)',
    borderRadius: 7,
    color: '#f1f5f9',
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
  },
  catGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 6,
  },
  catBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 10px',
    background: 'rgba(30,41,59,0.6)',
    border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 7,
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  metaInfo: {
    padding: '8px 10px',
    background: 'rgba(15,23,42,0.5)',
    border: '1px dashed rgba(148,163,184,0.2)',
    borderRadius: 6,
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
};

// v15: 훈련 안내 페이지 스타일
const trainPreviewStyles = {
  featureGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
    marginTop: 8,
    textAlign: 'left',
  },
  featureCard: {
    padding: '12px 14px',
    background: 'rgba(15,23,42,0.5)',
    border: '1px solid rgba(148,163,184,0.15)',
    borderRadius: 10,
  },
  featureIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  featureLabel: {
    fontSize: 13,
    fontWeight: 800,
    color: '#f1f5f9',
    letterSpacing: 0.3,
  },
  featureDesc: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 3,
    lineHeight: 1.4,
  },
  linkBtn: {
    background: 'transparent',
    border: 'none',
    color: '#4ade80',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    textDecoration: 'underline',
    padding: 0,
  },
};
