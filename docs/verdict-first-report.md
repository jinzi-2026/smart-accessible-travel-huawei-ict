# 出行结论分层改造报告

## 1. CP0 基线

基线 `b56569255d7f6d2fed9804618c132d41169241ce`，分支 `codex/windmill-pages`。Node 24.22.3、pnpm 11.25.0。依赖按锁文件安装，52 个测试文件共 358 项。Pages 基线构建通过。

| 文件 | 行数 | 字节 |
| --- | ---: | ---: |
| src/app/copyDictionary.ts | 4,306 | 293,153 |
| src/App.tsx | 574 | 52,932 |
| src/app/travelRules.ts | 197 | 15,131 |

旧版结果字段包含 mode、deviceId、deviceName、eligibility、summary、source、updatedAt、evidence、status、confidence、applicableTo、ruleDate、assessment、missingInformation、assessmentScope、handling、checks、nextSteps、sourceLinks、ruleEvidence。Pages 工作流第 19–22 行安装固定 pnpm、按锁文件安装、全量测试、构建。

普通文案检查扫描字典中的禁用词与逐键例外。出行文案检查覆盖占位符、行动结构、确定性、完成度、随身卡和导出。实际仓库的 Pages 脚本间接运行了两项检查。构建和工作流脚本保留原样。

只读的 `review-rules --check` 返回 1，未写入 `.app-data/rules.json`。铁路与国航辅助设备锚点命中，仍为未确认。国航电池锚点缺失，检查返回 changed。三条的 checkedAt、expiresAt 均为空。原始记录为 `.qa/verdict/cp0-baseline.txt`、`.qa/verdict/cp0-pages.log`、`.qa/verdict/cp0-review-rules.txt`。

## 2. 魔搭与分发文件检查

复核路径包括 `vite.config.ts`、`package.json`、`Dockerfile`、`.dockerignore`、`.gitignore`、`deployment/`、`src/app/deployment.ts`、`scripts/prepare-studio.mjs`、`scripts/build-studio.mjs`、`desktop/server.mjs`、`.github/workflows/`、`README.md`。

基线命中的既有文档也纳入复核。

- docs/P0-P1整改-续做记录.md
- docs/三维量身选辅具-实现提示语.md
- docs/会话与限流-D批实现与验收.md
- docs/出行任务编排-实现与验收.md
- docs/分类辅助平台-实现与验收.md
- docs/学习支持中心-实现与验收.md
- docs/日常交互与隐私-E批实现与验收.md
- docs/档案授权-C批实现与验收.md
- docs/法定分类与复合出行-实施记录.md
- docs/生活服务-实现与验收.md
- docs/界面文案与动效-2026-11-19.md
- docs/规则核验链路-A批实现与验收.md
- docs/设备证据-B批实现与验收.md

受保护路径的 diff 为空。根目录没有 `start.mjs`，创空间启动文件在 `deployment/` 的复核范围内。发布地址为独立华为版仓库的 `origin`。

## 3. 等价性回归

修改引擎前，用 `.qa/verdict/gen-equivalence.mjs` 调用旧版并生成 `tests/fixtures/cp0-equivalence.json`。固定时钟 2026-12-01 00:00 UTC。38 组包含 12 组国航锂电池边界、8 组手动轮椅折叠与尺寸、16 组动车与普通列车三边和及重量、2 组不可拆电池。

逐条比对 eligibility、assessment、status、checks、nextSteps、handling、summary、sourceLinks、ruleEvidence、evidence。缺项拆成优先显示与其余两组，比对原集合。设备外宽与自填门宽的比较保持 0 cm 口径，对应测算方案 (a)。新增来源标记与置信度不参与原判定。

## 4. 测试及浏览器验证

55 个测试文件共 462 项，比基线增加 104 项。包括 38 项等价回归、5 项新鲜度与测算、61 项评测。旧公交断言根据用户确认改为低置信度，保留其“无官方结论”检查，已有测试的临时编译器加入两个新模块。

Chrome 实测覆盖 320 px、强制颜色、减少动态、200% 字号模拟、键盘进入更多和返回、结果分层、8 Ah × 24 V、复制预约话术、预约标记刷新恢复与撤销。设备型适配与真实承运方回复仍需分别确认。

## 5. 置信度与 60 例评测

注入态高 26、中 21、低 13。发布规则态低 60。10 个常见用例中，注入态 10 个有结论或解释，发布规则态条款结论 0 个，纯测算 10 个。开发集、留出集分项数据见[评测明细](verdict-evaluation.md)。

## 6. 观察项与未执行项

- 国航电池预设片段未全匹配，抓取结果不能当人工签署。保留官方入口和[人工流程](rule-review-sop.md)。
- 置信度是工程提示，仍需要真实用户测试来校准。
- GitHub Pages 为静态版。WebLLM 首次加载有成本，未加入一句话建单。
- 车型库、设备铭牌 Wh 来源验证、后端预约、P1/P2、拆分 App、大批量字典迁移和可选 README 文案改动不在本次实施内。
- 首页使用“出行查询”，沿用白话文案检查。

## 7. 文件与复核命令

新增阈值与新鲜度模块、测算组件和预约卡、更多页、等价回归资料、评测数据及三份报告。修改出行引擎、路由和工作台接线、类型、样式、关于页和字典。受保护路径如上。

```powershell
pnpm test
pnpm run build:pages
node --test tests/rule-limits-equivalence.test.mjs tests/rule-freshness.test.mjs
node --test tests/verdict-evaluation.test.mjs
node scripts/review-rules.mjs --check
$base = (Get-Content .qa/verdict/cp0-baseline.txt -Raw).Trim()
git -c core.quotepath=false diff --exit-code $base -- vite.config.ts package.json Dockerfile .dockerignore .gitignore deployment/ src/app/deployment.ts scripts/prepare-studio.mjs scripts/build-studio.mjs desktop/server.mjs .github/workflows/ README.md
Get-Content .qa/verdict/cp0-modelscope-docs.txt | ForEach-Object { git -c core.quotepath=false diff --exit-code $base -- $_ }
```

本机运行日志位于 `.qa/verdict/final-tests.log`、`.qa/verdict/final-pages.log`、`.qa/verdict/evaluation.log` 和 `.qa/verdict/browser.log`。本机构建和 GitHub Pages 发布状态分别检查。
