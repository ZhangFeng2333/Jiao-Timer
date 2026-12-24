import { ref } from 'vue'

export type UiLocale = 'zh' | 'yue'

export const uiLocale = ref<UiLocale>('zh')

export function setUiLocale(l: UiLocale): void {
  uiLocale.value = l === 'yue' ? 'yue' : 'zh'
}

/** [中文, 粤语] */
const DICT: Record<string, [string, string]> = {
  'common.cancel': ['取消', '取消'],
  'common.back': ['返回', '返去'],
  'common.ok': ['OK', 'OK'],
  'common.fail': ['失败', '失敗'],
  'common.on': ['开', '開'],
  'common.off': ['关', '熄'],
  'common.sec': ['秒', '秒'],
  'common.roundUnit': ['轮', '輪'],
  'common.cycleUnit': ['组', '組'],

  'phase.preparation': ['准备', '準備'],
  'phase.warmup': ['热身', '熱身'],
  'phase.work': ['运动', '運動'],
  'phase.rest': ['休息', '休息'],
  'phase.cycle-rest': ['组间休息', '組間休息'],
  'phase.cooldown': ['冷却', '冷卻'],

  'nav.log': ['训练记录', '訓練記錄'],
  'nav.settings': ['设置', '設定'],

  'home.new': ['＋ 新建训练', '＋ 新建訓練'],
  'home.mine': ['我的方案（{n}）', '我嘅方案（{n}）'],
  'home.quick': ['快速开始', '快啲開始'],
  'home.running': ['训练进行中 · {name} · 点击返回', '訓練進行緊 · {name} · 撳一下返去'],
  'home.start': ['开始', '開始'],
  'home.edit': ['编辑', '編輯'],
  'home.dup': ['复制', '複製'],
  'home.del': ['删除', '刪除'],
  'home.foot': ['Jiao Timer · Web 第一版 (Stage A) · 本机储存，无需登入', 'Jiao Timer · Web 第一版 (Stage A) · 本機儲存，唔使登入'],
  'home.chipPrep': ['准备 {n}s', '準備 {n}s'],
  'home.chipWork': ['运动 {n}s', '運動 {n}s'],
  'home.chipRest': ['休息 {n}s', '休息 {n}s'],
  'home.chipRounds': ['{n} 轮', '{n} 輪'],
  'home.chipCycles': ['{n} 组', '{n} 組'],
  'home.chipCycleRest': ['组间 {n}s', '組間 {n}s'],
  'home.chipWarmup': ['热身 {n}s', '熱身 {n}s'],
  'home.chipCooldown': ['冷却 {n}s', '冷卻 {n}s'],

  'ed.new': ['新建训练', '新建訓練'],
  'ed.edit': ['编辑训练', '編輯訓練'],
  'ed.name': ['方案名称', '方案名稱'],
  'ed.prep': ['准备 Preparation', '準備 Preparation'],
  'ed.warmup': ['热身 Warm-up', '熱身 Warm-up'],
  'ed.work': ['运动 Work', '運動 Work'],
  'ed.rest': ['休息 Rest', '休息 Rest'],
  'ed.rounds': ['每组轮数 Round', '每組輪數 Round'],
  'ed.cycles': ['组数 Cycle', '組數 Cycle'],
  'ed.cycleRest': ['组间休息 Cycle Rest', '組間休息 Cycle Rest'],
  'ed.cooldown': ['冷却 Cooldown', '冷卻 Cooldown'],
  'ed.total': ['总时长', '總時長'],
  'ed.stageCount': ['个阶段', '個階段'],
  'ed.workCount': ['次运动', '次運動'],
  'ed.workSum': ['运动合计', '運動合計'],
  'ed.order': ['训练顺序预览', '訓練順序預覽'],
  'ed.save': ['保存方案', '儲存方案'],
  'ed.stepWork': ['第 {c} 组 · 第 {r} 轮', '第 {c} 組 · 第 {r} 輪'],
  'ed.stepCycleDone': ['第 {c} 组完成', '第 {c} 組完成'],
}

Object.assign(DICT, {
  'pl.back': ['← 返回列表', '← 返去列表'],
  'pl.backCooldown': ['结束训练并返回', '結束訓練兼返去'],
  'pl.next': ['下一阶段 {p} · {n} 秒', '下一階段 {p} · {n} 秒'],
  'pl.last': ['最后阶段', '最後階段'],
  'pl.restartPhase': ['重来本阶段', '重嚟本階段'],
  'pl.pause': ['暂停', '暫停'],
  'pl.resume': ['继续', '繼續'],
  'pl.skip': ['跳过 →', '跳過 →'],
  'pl.cancel': ['结束训练', '結束訓練'],
  'pl.paused': ['已暂停', '暫停咗'],
  'pl.left': ['剩余', '仲有'],
  'pl.done': ['训练完成', '訓練完成'],
  'pl.totalTime': ['总用时 {t}', '總共用咗 {t}'],
  'pl.again': ['再来一次', '再嚟一次'],
  'pl.list': ['返回列表', '返去列表'],
  'pl.cancelled': ['训练已取消', '訓練已取消'],
  'pl.usedTime': ['用时 {t}', '用咗 {t}'],
  'pl.restartAll': ['重新开始', '重新開始'],
  'pl.roundBadge': ['第 {r} 轮 / {n}', '第 {r} 輪 / {n}'],
  'pl.cycleBadge': ['第 {c} 组 / {n}', '第 {c} 組 / {n}'],
  'pl.resumeHint': ['已恢复上次未完成的训练', '已恢復上次未完成嘅訓練'],
  'pl.unlock': ['点一下屏幕任意处启用声音（浏览器限制）', '撳一下畫面邊度都開到聲（瀏覽器限制）'],
  'pl.sfxOff': ['提示音效已在设置中关闭，倒计时滴答不会响', '提示音效喺設定度熄咗，倒數唔會響'],
  'pl.soundOff': ['总声音已关闭（设置 → 声音）', '總聲音熄咗（設定 → 聲音）'],
  'pl.cdOff': ['末尾 3 秒倒数已在设置中关闭，训练中不会有滴答声', '最後 3 秒倒數喺設定度熄咗，訓練唔會有滴答聲'],
  'pl.fix': ['一键修复声音', '一鍵整返啲聲'],

  'st.sound': ['声音', '聲音'],
  'st.master': ['总声音开关', '總聲音開關'],
  'st.sfx': ['提示音效', '提示音效'],
  'st.speech': ['语音播报', '語音播報'],
  'st.cd': ['最后 3 秒倒数（报数字 + 加强提示音）', '最後 3 秒倒數（報數字 + 加強提示音）'],
  'st.tickEvery': ['每秒滴答', '每秒滴答'],
  'st.tickOff': ['关闭', '熄咗'],
  'st.tickWork': ['仅运动阶段', '淨係運動階段'],
  'st.tickAll': ['全程（含休息/冷却）', '全程（連休息/冷卻）'],
  'st.mode': ['播报模式', '播報模式'],
  'st.modeMin': ['精简（只报阶段）', '精簡（淨係報階段）'],
  'st.modeStd': ['标准（预设）', '標準（預設）'],
  'st.modeDet': ['详细（更多提醒）', '詳細（多啲提醒）'],
  'st.lang': ['语音语言', '語音語言'],
  'st.langZh': ['中文', '中文'],
  'st.langYue': ['粤语', '粵語'],
  'st.langGuilin': ['桂林话', '桂林話'],
  'st.voice': ['语音音色', '語音音色'],
  'st.voiceF': ['女声', '女聲'],
  'st.voiceM': ['男声', '男聲'],
  'st.trySfx': ['试听音效', '試聽音效'],
  'st.trySpeech': ['试听语音', '試聽語音'],
  'st.tryTick': ['试听倒计时滴答', '試聽倒數滴答'],
  'st.defaults': ['训练预设值（新建方案时使用）', '訓練預設值（新建方案時用）'],
  'st.other': ['其他', '其他'],
  'st.vib': ['振动回馈（支援时）', '震動回饋（支援先）'],
  'st.wake': ['训练时屏幕常亮（Wake Lock）', '訓練時屏幕長亮（Wake Lock）'],
  'st.export': ['导出备份 JSON', '匯出備份 JSON'],
  'st.import': ['导入备份', '匯入備份'],
  'st.clear': ['清除本机数据', '清除本機資料'],
  'st.uiLang': ['界面语言', '介面語言'],
  'st.theme': ['主题', '主題'],
  'st.themeSystem': ['跟随系统', '跟隨系統'],
  'st.themeLight': ['浅色', '淺色'],
  'st.themeDark': ['深色', '深色'],
})

Object.assign(DICT, {
  'st.diagTitle': ['声音诊断（手机上排查用）', '聲音診斷（手機排查用）'],
  'st.diagSwitches': ['三个开关（总/音效/语音）', '三個開關（總/音效/語音）'],
  'st.diagTickMode': ['每秒滴答 / 播报模式', '每秒滴答 / 播報模式'],
  'st.diagCdMode': ['倒数开关 / 播报模式', '倒數開關 / 播報模式'],
  'st.diagDevice': ['设备 / 媒体会话解锁', '裝置 / 媒體會話解鎖'],
  'st.diagCtx': ['音频上下文', '音頻上下文'],
  'st.diagRate': ['采样率 / 时钟', '採樣率 / 時鐘'],
  'st.diagClips': ['片段清单 / 已解码', '片段清單 / 已解碼'],
  'st.diagPlaying': ['音色 / 队列 / 播放中', '音色 / 隊列 / 播放中'],
  'st.diagNoLog': ['暂无播报记录（开一轮训练后回来看）', '仲未有播報記錄（開一輪訓練再返嚟睇）'],
  'st.diagFix': ['一键修复声音并试响', '一鍵整返啲聲並試響'],
  'st.diagSelfTest': ['自检播报（训练同路径）', '自檢播報（訓練同一路徑）'],
  'st.diagRefresh': ['刷新诊断', '刷新診斷'],
  'st.diagPage': ['打开自检页', '打開自檢頁'],
  'st.unlocked': ['已解锁', '已解鎖'],
  'st.locked': ['未解锁', '未解鎖'],
  'st.about1': ['语音为预生成的音频片段（中文/粤语各一套，离线可播）。', '語音係預生成嘅音頻片段（中文/粵語各一套，離線播得）。'],
  'st.about2': ['浏览器在锁屏/后台时可能节流或停止计时与播放，这是 Web 平台的限制，iOS 原生版本（Stage B）另行处理。', '瀏覽器鎖屏/後台時可能節流或者停咗計時同播放，呢個係 Web 平台限制，iOS 原生版（Stage B）另外處理。'],
  'st.aboutVersion': ['Jiao Timer {v} · Stage A (Web 第一版)', 'Jiao Timer {v} · Stage A (Web 第一版)'],

  'hi.title': ['训练记录', '訓練記錄'],
  'hi.empty': ['还没有训练记录', '仲未有訓練記錄'],
  'hi.done': ['完成', '完成'],
  'hi.cancelled': ['中途结束', '中途結束'],
  'hi.planned': ['计划 {t}', '計劃 {t}'],

  'toast.saved': ['方案已保存', '方案儲存咗'],
  'toast.copied': ['已复制方案', '複製咗方案'],
  'toast.deleted': ['已删除方案', '刪除咗方案'],
  'toast.nameRequired': ['请输入方案名称', '請輸入方案名稱'],
  'toast.planFormat': ['备份文件格式不正确', '備份檔案格式唔啱'],
  'toast.planParsed': ['备份文件无法解析', '備份檔案解析唔到'],
  'toast.imported': ['已导入 {n} 个方案', '匯入咗 {n} 個方案'],
  'toast.cleared': ['本机数据已清除', '本機資料清咗'],
  'toast.selfTest': ['已按训练路径发出一条倒计时滴答', '已按訓練路徑發出一下倒數滴答'],
  'toast.fixed': ['已打开全部声音开关，并播放一声滴答', '已開晒全部聲音開關，仲播咗一下滴答'],
  'toast.busy': ['请先结束目前的训练', '請先結束而家嘅訓練'],
  'toast.deletedConfirm': ['确定删除方案「{name}」？此操作无法复原。', '確定刪除方案「{name}」？刪咗就還原唔到。'],

  'sum.langYue': ['粤语', '粵語'],
  'sum.langZh': ['中文', '中文'],
  'sum.langGuilin': ['桂林话', '桂林話'],
  'sum.sfx': ['音效{state}', '音效{state}'],
  'sum.speech': ['语音{state}', '語音{state}'],
  'sum.cd': ['倒数{state}', '倒數{state}'],
  'sum.tick': ['滴答{state}', '滴答{state}'],
  'sum.tickWork': ['运动', '運動'],
  'sum.tickAll': ['全程', '全程'],

  'err.nameEmpty': ['方案名称不能为空', '方案名稱唔可以空白'],
  'err.nameLong': ['方案名称不能超过 40 个字', '方案名稱唔可以超過 40 個字'],
  'err.intSec': ['{label}时长必须为整数秒', '{label}時長要係整數秒'],
  'err.negSec': ['{label}时长不能为负数', '{label}時長唔可以係負數'],
  'err.maxSec': ['{label}时长超出上限', '{label}時長超出上限'],
  'err.workZero': ['运动时长必须大于 0', '運動時長要大過 0'],
  'err.roundsRange': ['每组轮数必须为 1-{max} 的整数', '每組輪數要係 1-{max} 嘅整數'],
  'err.cyclesRange': ['组数必须为 1-{max} 的整数', '組數要係 1-{max} 嘅整數']
})

/** 取文案：中文 / 粤语 */
export function t(key: string, params?: Record<string, string | number>): string {
  const entry = DICT[key]
  let text = entry ? entry[uiLocale.value === 'yue' ? 1 : 0] : key
  if (params) {
    for (const k of Object.keys(params)) text = text.replace('{' + k + '}', String(params[k]))
  }
  return text
}

export function hasKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(DICT, key)
}
