# 我的方块 · 当前进度

每次交接覆盖本页，历史发布记录见 CHANGELOG.md。

## 已完成

仓库 [yyyoxinc/MyBlocks](https://github.com/yyyoxinc/MyBlocks) 的正式分支为 main。正式版本为 V2.0 湖畔工坊，标签 v2.0。上一正式版为 v1.9，V2.0 验收基线为 48a851e。已采用 V1.82 连带坍塌。V1.81、V1.82 试玩标签和 preview/gravity 分支供对照。正式构建命令与测试入口见 README.md。

- 经典和奇趣各有四份存档。棋盘编号 0、2、3、4 固定，勿复用被移除的编号 1。速度按各盘宽度计算，最高「启示录 · 10x」。保留宽盘无引导带、左右换边和快滑锁列。
- 正式数据前缀 `my-blocks.v1.`，奇趣用 `fun.` 子前缀。V1.8 旧快照的全屏坍塌已触发时按原范围结算完，之后采用 V1.82。激光扫空也生效，主动使用后再用四次其他技能才能重选。
- 湖畔试炼 3 章 30 关。关卡在 src/levels.js，规则与回放在 src/challenge.js，界面在 src/quest-ui.js，绘制在 src/quest-art.js。每关进度和最佳成绩用 `quest.关号` 单独保存。
- 工坊在 workshop/，由 src/forge.js 挂载，源数据使用 `my-blocks.v1.workshop`。自动草稿和最多 48 份命名作品分别保留。已验证标记对应本地题面及实际通关走法。
- 默认 `python build.py` 只输出正式版 dist/index.html。design/ 下的独立样机归档，后续版本与新增玩法暂停。
- 99 项自动化测试通过。键盘走完 30 关共 90 星，完成 310 次续局首页检查、工坊横竖屏、同源旧版升级、存储受限、跨标签页交替编辑与断网测试。更多细节见 TEST_REPORT.md。
- [在线版](https://yyyoxinc.github.io/MyBlocks/)使用 `gh-pages` 根目录。[V2.0 正式发布](https://github.com/yyyoxinc/MyBlocks/releases/tag/v2.0)提供 MyBlocks.html 和 MyBlocks-v2.0.zip，首页提供按钮和文字链接。标签保持原提交 `82350f4`。本次只调整分发和说明，游戏内容未变。
- [发布验证](https://github.com/yyyoxinc/MyBlocks/actions/runs/49566688355)通过 99 项规则测试、桌面和触控模拟、断网及 file 协议直接加载。匿名下载两份附件并核对在线页面，三者的 HTML 完全一致。手机真机、系统文件关联和其他浏览器的存储差异未覆盖。

## 接手时

先读 AGENTS.md，核对 Git 分支、标签和工作区。按需读 GAME_DESIGN.md、DECISIONS.md、ROADMAP.md 与 TEST_REPORT.md。发布步骤在 README.md 末尾，注意更新正式标签、Pages 与下载链接的对应关系。当前维护目标为 V2.0 已有功能和存档兼容性。新需求确认前，保留后续设计的暂停状态。
