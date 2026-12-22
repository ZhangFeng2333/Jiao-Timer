# Design Tokens

颜色全部为六位 HEX，集中在 `src/styles/tokens.css`，组件不写死颜色（`.vue` 中出现的
两个 #0a5ea8 / #8a6a00 为亮色背景上的计数徽章对比色，见「待采集」说明）。

## 已登记令牌

| Token | HEX | 语义 / 使用位置 | 来源 | 状态 |
|---|---|---|---|---|
| `--tp-app-bg` | `#080808` | 训练页外围背景、应用背景 | App Store 宣传截图 | 初始参考值，待实机校正 |
| `--tp-panel` | `#202020` | 卡片、编辑面板背景 | 同上 | 初始参考值，待实机校正 |
| `--tp-panel-raised` | `#292929` | 浮层、次按钮、汇总卡 | 同上 | 初始参考值，待实机校正 |
| `--tp-border` | `#3a3a3a` | 输入框/卡片/分隔线边框 | 同上 | 初始参考值，待实机校正 |
| `--tp-text-primary` | `#f5f5f5` | 主文字、数字 | 同上 | 初始参考值，待实机校正 |
| `--tp-text-secondary` | `#777777` | 次要说明 | 同上 | 初始参考值，待实机校正 |
| `--tp-text-muted` | `#505050` | 弱化信息 | 同上 | 初始参考值，待实机校正 |
| `--tp-stage-text-dark` | `#000000` | Preparation / Work 亮底上的文字 | 同上 | 初始参考值，待实机校正 |
| `--tp-stage-text-light` | `#ffffff` | Rest / Cycle Rest / Cooldown 深底上的文字 | 同上 | 初始参考值，待实机校正 |
| `--tp-phase-prepare` | `#ffff35` | Preparation 背景 | 同上 | 初始参考值，待实机校正 |
| `--tp-phase-work` | `#91ff3e` | Work 背景 | 同上 | 初始参考值，待实机校正 |
| `--tp-phase-rest` | `#f43b32` | Rest 背景 | 同上 | 初始参考值，待实机校正 |
| `--tp-counter-round` | `#008cff` | Round 计数徽章 | 同上 | 初始参考值，待实机校正 |
| `--tp-counter-cycle` | `#ffc400` | Cycle 计数徽章 | 同上 | 初始参考值，待实机校正 |
| `--tp-action-primary` | `#91ff3e` | 主按钮、进度条、强调数字 | 同上 | 初始参考值，待实机校正 |
| `--tp-icon-prepare` | `#f5a23a` | 准备阶段小标色 | 同上 | 初始参考值，待实机校正 |
| `--tp-icon-work` | `#32c96a` | 运动阶段小标色 | 同上 | 初始参考值，待实机校正 |
| `--tp-icon-rest` | `#ff4050` | 休息阶段小标色 + 危险按钮描边 | 同上 | 初始参考值，待实机校正 |
| `--tp-icon-repeat` | `#12bed6` | 组间/轮次小标色 | 同上 | 初始参考值，待实机校正 |

## 待采集（宣传截图未出现，暂用占位值）

| Token | HEX | 语义 | 状态 |
|---|---|---|---|
| `--tp-phase-cycle-rest` | `#ff9500` | Cycle Rest 全屏背景 | **待采集**（占位，需实机截图） |
| `--tp-phase-cooldown` | `#12bed6` | Cooldown 全屏背景 | **待采集**（占位） |
| `--tp-phase-warmup` | `#f5a23a` | Warm-up 全屏背景 | **待采集**（占位） |
| `--tp-overlay-scrim` | `rgba(0,0,0,0.72)` | 暂停/完成遮罩 | 待采集（透明度已登记） |
| `--tp-overlay-panel` | `rgba(32,32,32,0.96)` | 遮罩内卡片 | 待采集 |
| `--tp-danger` | `#ff4050` | 删除/取消强调 | 复用 icon-rest 色 |
| 徽章对比色 | `#0a5ea8` / `#8a6a00` | 亮色背景上蓝/黄徽章文字 | **待采集**（当前在 PlayerView 内联，实机校正后应改为令牌） |

## 主题机制

- 设置项 `theme`：`system`（默认）/ `light` / `dark`
- `applyTheme()` 把解析结果写到 `<html data-theme="light|dark">`
- `:root[data-theme='light']` 覆盖中性色；`:root[data-theme='dark']` 走默认（深色）值
- `system` 模式监听 `prefers-color-scheme` 变化，系统切换时即时跟随

## Light 主题（跟随系统 prefers-color-scheme）

| Token | 深色 | Light |
|---|---|---|
| `--tp-app-bg` | `#080808` | `#f2f2f5` |
| `--tp-panel` | `#202020` | `#ffffff` |
| `--tp-panel-raised` | `#292929` | `#eeeef2` |
| `--tp-border` | `#3a3a3a` | `#d7d7dc` |
| `--tp-text-primary` | `#f5f5f5` | `#111111` |
| `--tp-text-secondary` | `#777777` | `#6a6a70` |
| `--tp-text-muted` | `#505050` | `#9b9ba2` |
| `--tp-overlay-scrim` | `rgba(0,0,0,0.72)` | `rgba(0,0,0,0.45)` |
| `--tp-overlay-panel` | `rgba(32,32,32,0.96)` | `rgba(255,255,255,0.97)` |

阶段色（prepare / work / rest / cycle-rest / cooldown / warmup）、计数色、图标色、
`--tp-action-primary`、`--tp-danger` 在浅色下**不变**（用户要求：彩色不变）。

## 规则

1. 组件不得新增语义色；需要新语义时先登记本文件 + tokens.css。
2. 业务状态色只能引用令牌（如 `var(--tp-phase-work)`）。
3. 未登记的颜色不得出现在组件中（当前例外：上表徽章对比色，已在 BLOCKERS 记录）。

## 校正记录

暂无实机截图校正（用户设备截图未提供）。补齐后在此追加：变更前 HEX / 变更后 HEX /
采样区域 / 依据截图路径。
