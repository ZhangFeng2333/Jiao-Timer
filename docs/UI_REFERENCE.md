# UI 参考（UI_REFERENCE）

## 参考来源

- 应用商店公开截图（5 张，见 docs/PROJECT_BRIEF.md §2.2.3）
- **缺**用户本机 Timer Plus 逐页截图 → 无法逐页逐状态高保真对照
- 状态：布局与信息层级按宣传截图实现，颜色为初始参考值

## 页面清单与令牌使用

| 页面 | 结构 | 使用令牌 |
|---|---|---|
| 首页（方案列表） | 顶栏（应用名 + 记录/设置图标）→ 新建按钮 → 方案卡片（名称 + 总时长 + 参数 chips + 操作按钮） | app-bg, panel, border, text-primary, action-primary, icon-*, counter-* |
| 编辑页 | 顶栏返回 → 表单卡（名称 + 8 个数字步进项）→ 汇总卡（总时长/阶段数/运动合计）→ 顺序预览 → 保存 | panel, panel-raised, border, app-bg, icon-*, counter-*, phase-* |
| 训练页 | 顶栏（返回/方案名/声音状态）→ 阶段标签 + 超大时间 + 计数徽章 + 下一阶段 → 进度条 + 三个控制按钮 + 结束链接 | phase-*（全屏背景）, stage-text-dark/light, counter-round, counter-cycle |
| 暂停遮罩 | 已暂停 + 阶段与剩余 + 继续按钮 | overlay-scrim, overlay-panel, action-primary |
| 完成遮罩 | 训练完成 + 总用时 + 再来一次/返回列表 | overlay-scrim, overlay-panel |
| 取消遮罩 | 训练已取消 + 用时 + 重新开始/返回列表 | overlay-scrim, overlay-panel |
| 设置页 | 声音分组 / 训练预设值 / 其他（振动、常亮、导入导出、清除）/ 关于 | panel, border, action-primary |
| 记录页 | 列表（方案名、时间、用时、状态） | panel, action-primary（完成） / text-secondary（中途结束） |

## 差异清单（相对 Timer Plus 宣传截图）

| # | 差异 | 原因 | 处理 |
|---|---|---|---|
| 1 | 训练页顶部多了「返回列表」与声音状态图标 | 宣传截图未见对应入口，但需求要求功能可达 | 保留，尺寸弱化；待实机对照后调整 |
| 2 | 计数徽章描边样式 | 参考图为实心胶囊，Web 版为描边胶囊 | 待实机截图校正 |
| 3 | 编辑页使用数字步进器而非滚轮选择器 | Web 无对应 iOS 滚轮控件 | 保留，符合「真实行为」要求 |
| 4 | 字体为系统字体栈而非 SF Pro | 平台差异 | 记录，不分歧 |
| 5 | Cycle Rest / Cooldown / Warmup 背景色 | 宣传截图未出现 | 占位值，已标「待采集」 |

## 待用户提供

1. 首页 / 方案列表截图
2. 新建方案（New Workout）截图
3. 训练执行各阶段截图：Preparation、Work、Rest、Cycle Rest、Cooldown、Paused、Completed
4. 设置页面截图
5. 若有：编辑方案、历史/日志页面

提供后按「截图 → 取色 → 令牌更新 → 逐页对照 → 修复 → 复核」流程补齐。
