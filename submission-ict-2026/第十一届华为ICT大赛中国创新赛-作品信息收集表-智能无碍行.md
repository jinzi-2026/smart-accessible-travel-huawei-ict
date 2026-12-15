# 第十一届华为ICT大赛中国创新赛 — 作品信息收集表（智能无碍行 · 终审校订版）

> 对应正式 Word 文件：[第十一届华为ICT大赛中国创新赛-作品信息收集表-智能无碍行.docx](./第十一届华为ICT大赛中国创新赛-作品信息收集表-智能无碍行.docx)
> 本版本已完成全部 P0/P1 逐行代码核验：源码原文自动截取并标注行号、修正 IATA/FAA 2.3.2.4 民航红线措辞、升级为真 Round 2 重规划复核 + MaaS 终审 + 26 例分层基准（16 Dev + 10 Holdout）、统一标明硬件仿真边界并更新 2024 国家老龄公报数据。

## 一、参赛队伍基础信息

| 字段 | 填写内容 |
|---|---|
| 学校名称 | 东南大学 |
| 队伍名称 | 智能无碍行 |
| 指导老师（1人） | 安照邦 |
| 队员姓名（不超过3人） | 周行远 / 郭维哲 / 刘峻福 |
| 队长联系电话 | （已填入正式提交 Word 表格，公开文档脱敏） |
| 队长联系邮箱 | （已填入正式提交 Word 表格，公开文档脱敏） |
| 团队合照 | 见正式提交 Word 表格对应栏 |

## 二、参赛作品简介

- **赛题**：赛题1：基于华为云产品打造AI创新应用（中国区）
- **作品名称**：智能无碍行（Smart Accessible Travel）——基于华为云全栈与职责隔离多 Agent 闭环的证据优先无障碍出行与辅具适配平台
- **应用领域**：生活应用 / 行业应用（银发与残障群体无障碍出行合规核验、康复辅具三维量身试配及院内就医协同）

### 作品介绍

#### 1、方案的背景和价值（限 500 字以内 · 实测 **417** 字）

据《2024年度国家老龄事业发展公报》，我国60周岁及以上老年人口达3.10亿（占22.0%），叠加中国残联推算的约8500万残障群体，在“辅具选购—跨城出行—远程看护”中面临三大痛点：一是辅具参数冲突频发，轮椅到家卡在窄门造成损失；二是12306重点旅客预约与民航IATA/FAA 2.3.2.4可拆卸锂电300Wh红线分散易漏核，现场易被拒载；三是通用大模型易虚构实时电梯状态或越界医疗诊断，且家属缺乏隐私可控的实时状态看护通道。为此团队打造“智能无碍行”，重构“AI协同（首页）+出行与生活+辅助工具+我的”四空间架构，将5-Agent共享黑板原生嵌入出行清单、Three.js本地三维试配、预约卡与大字求助卡：确定性工具守住门宽与合规红线，华为云ModelArts MaaS负责白话归纳并必经独立裁判终审；叠加本人授权、DCS Redis 60s过期灰显与SSE秒级撤销的家人看护看板，弱网零故障降级，兼顾普惠与B端商用价值。

#### 2、体现华为云产品在全开发环节的使用价值（限 1000 字以内 · 实测 **818** 字）

本项目围绕华为云“想法到应用”高效开发实践，将码道CodeArts与云服务深度嵌入五个工程阶段：
（1）需求理解：借助华为云码道CodeArts梳理国标六类法定残障分级、12306重点旅客规范、IATA/FAA 2.3.2.4民航锂电条例及家属看护医疗隐私边界，确立“确定性工具守事实、大模型负白话表达、生成必过终审、看护显式授权”的工程契约。
（2）代码生成：在CodeArts辅助下重构零重复四空间工作台（兼可切换黑金3D星盘仪表）、全局嵌入式5-Agent内核（原生注入首页调度、出行安全裁判、Three.js本地三维试配、预约与求助卡）、双通道MCP Server（5工具）、统一硬件仿真总线及SSE+Redis家人实时健康看护链路。
（3）云服务开通：封装.codearts/skills/provision-huawei-rds-redis与Terraform IaC（main.tf），声明式编排贵阳一区域VPC、收紧CIDR安全组、RDS PostgreSQL 14、DCS Redis 6.0与加密OBS桶；同步接入ModelArts MaaS（deepseek-v4.1-flash-1017）、SIS语音合成与AgentArts OpenAPI 3.0.3插件。
（4）问题修复与质量治理：依托CodeArts闭环修复模型思考Token截断、冲突门宽未按保守口径阻断、民航>300Wh措辞偏差、口语绕过安全正则、Round 2二次复核及仿真设备来源防伪等缺陷，锁定依赖版本，沉淀467项自动化单测与26例分层反幻觉评测集（16 Dev+10 Holdout）。
（5）部署上线与体验复现：提供.codearts/skills/deploy-huawei-cloud-app华为云容器部署及5点探针验收，并额外构建含纯浏览器5-Agent安全内核的GitHub Pages在线体验版，实现开箱可测与云端全栈无缝衔接。

### 技术方案介绍

![技术架构图](./architecture-diagram.png)

#### 关键代码片段（100% 源码原文自动截取）

##### 模块 1：`server/huawei/agent-orchestrator.mjs:579–614, 621–632, 787–808`

```js
 579 |     // TRUE Round 2 Re-planning: re-invoke plan_accessible_travel with conservative safety constraints
 580 |     const lockBatteryInRound2 = verifyOut.blocked.some(
 581 |       b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT' || b.rule === 'UNCONFIRMED_BATTERY_GATE' || b.rule === 'HARDWARE_BATTERY_OVER_300WH',
 582 |     )
 583 |     const round2Args = {
 584 |       ...travelPlanArgs,
 585 |       device: {
 586 |         ...travelPlanArgs.device,
 587 |         specs: {
 588 |           ...travelPlanArgs.device.specs,
 589 |           ...(lockBatteryInRound2 ? { batteryWh: undefined } : {}),
 590 |         },
 591 |       },
 592 |     }
 593 |     travelOut = executeMcpTool('plan_accessible_travel', round2Args)
 594 |     reservationBrief = buildReservationBrief({
 595 |       mode,
 596 |       from,
 597 |       to,
 598 |       date,
 599 |       disabilityNames: routeOut.summary.names,
 600 |       deviceTitle: auditOut.title,
 601 |       specs: lockBatteryInRound2 ? { ...auditOut.extractedSpecs, batteryWh: undefined } : auditOut.extractedSpecs,
 602 |       hardwareAlerts,
 603 |     }) + '\n【安全裁判二轮修订约束】出发前请先完成前置核验/整改项，切勿以未核对或超限参数直接前往现场。'
 604 |     round2ReplanDurationMs = Date.now() - r2Start
 605 | 
 606 |     // TRUE Round 2 Re-verification: re-audit all revised text outputs via verify_evidence_safety
 607 |     const round2TextClaims = [travelOut.summary, reservationBrief, ...revisedFallbackSteps]
 608 |     const textReverify = executeMcpTool('verify_evidence_safety', {
 609 |       draftClaims: round2TextClaims,
 610 |       mode,
 611 |       batteryWh: effectiveBatteryWh,
 612 |       doorFitStatus: auditOut.doorFit.status,
 613 |       textOnlyAudit: true,
 614 |     })
  ... (verbatim excerpt) ...
 621 |     round2Verify = {
 622 |       reverified: true,
 623 |       textOutputClean: textReverify.passed,
 624 |       textViolationsRemaining: textReverify.blockedCount,
 625 |       physicalBlockersRemaining: physicalBlockers,
 626 |       finalGateStatus: !textReverify.passed
 627 |         ? 'manual_verification_required'
 628 |         : physicalBlockers.length > 0
 629 |           ? 'downgraded_to_manual_verification'
 630 |           : 'revised_and_reverified',
 631 |     }
 632 |   }
  ... (verbatim excerpt) ...
 787 |     if (maasRes.ok && maasRes.content.trim()) {
 788 |       const candidateText = maasRes.content.trim().slice(0, 600)
 789 |       const narrativeCheck = executeMcpTool('verify_evidence_safety', {
 790 |         draftClaims: [candidateText],
 791 |         mode,
 792 |         batteryWh: effectiveBatteryWh,
 793 |         doorFitStatus: auditOut.doorFit.status,
 794 |         textOnlyAudit: true,
 795 |       })
 796 |       maasAudit = {
 797 |         audited: true,
 798 |         passed: narrativeCheck.passed,
 799 |         intercepted: !narrativeCheck.passed,
 800 |         blockedReasons: narrativeCheck.blocked.map(b => b.reason),
 801 |       }
 802 |       if (narrativeCheck.passed) {
 803 |         cloudEngine = `huawei-maas:${maasRes.model}`
 804 |         cloudNarrative = candidateText
 805 |       } else {
 806 |         cloudEngine = `huawei-maas:${maasRes.model}:guardrail-fallback`
 807 |       }
 808 |     }
```

##### 模块 2：`mcp-server/tools.mjs:175–191, 327–352`

```js
 175 |       } else if (args.doorCm && widthNum > 0) {
 176 |         const margin = +(Number(args.doorCm) - widthNum).toFixed(1)
 177 |         doorFit = margin >= 4
 178 |           ? { status: 'pass', marginCm: margin, note: `展开宽 ${widthNum} cm，相对家门 ${args.doorCm} cm 留有 ${margin} cm 余量。` }
 179 |           : margin >= 0
 180 |             ? { status: 'tight', marginCm: margin, note: `展开宽 ${widthNum} cm，相对家门 ${args.doorCm} cm 仅余 ${margin} cm，过门偏紧需实测确认。` }
 181 |             : { status: 'blocked', marginCm: margin, note: `展开宽 ${widthNum} cm 超出家门 ${args.doorCm} cm（差 ${Math.abs(margin)} cm），无法直接通过！` }
 182 |       } else if (args.doorCm && verifiedWidths.length > 1) {
 183 |         const minW = Math.min(...verifiedWidths)
 184 |         const maxW = Math.max(...verifiedWidths)
 185 |         const conservativeMargin = +(Number(args.doorCm) - maxW).toFixed(1)
 186 |         doorFit = conservativeMargin < 0
 187 |           ? { status: 'blocked', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），按较宽口径 ${maxW} cm 已超出家门 ${args.doorCm} cm（差 ${Math.abs(conservativeMargin)} cm），务必先向商家核实实物宽度！` }
 188 |           : conservativeMargin < 4
 189 |             ? { status: 'tight', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），按较宽口径 ${maxW} cm 相对家门 ${args.doorCm} cm 仅余 ${conservativeMargin} cm，过门偏紧须先核实实物宽度。` }
 190 |             : { status: 'conflict-caution', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），保守按较宽口径 ${maxW} cm 相对家门 ${args.doorCm} cm 余 ${conservativeMargin} cm，仍须核实实物宽度。` }
 191 |       }
  ... (verbatim excerpt) ...
 327 |         if (args.mode === 'plane' && typeof args.batteryWh === 'number' && args.batteryWh > 300) {
 328 |           blocked.push({
 329 |             rule: 'CAAC_LITHIUM_300WH_LIMIT',
 330 |             severity: 'high',
 331 |             reason: `检测到可拆卸单块锂电池能量 ${args.batteryWh} Wh 超过民航单块 300 Wh 上限（IATA/FAA 2.3.2.4），不得随机携带。`,
 332 |             action: '强制拦截随机携带/登机结论，建议更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。',
 333 |           })
 334 |         }
 335 | 
 336 |         if (!args.batteryConfirmed && (args.mode === 'rail' || args.mode === 'plane')) {
 337 |           blocked.push({
 338 |             rule: 'UNCONFIRMED_BATTERY_GATE',
 339 |             severity: 'high',
 340 |             reason: '电池额定能量（Wh）与可拆卸口径尚未经用户对照实物铭牌显式确认，依据证据闸门规则禁止视作已核实放行。',
 341 |             action: '降级为“待核实缺口”，锁定高风险安检/托运结论并提示拍照核对铭牌。',
 342 |           })
 343 |         }
 344 | 
 345 |         if (args.doorFitStatus === 'blocked') {
 346 |           blocked.push({
 347 |             rule: 'DOOR_WIDTH_BLOCKED',
 348 |             severity: 'high',
 349 |             reason: args.doorFitNote || '辅具展开宽度超出居家门净宽，存在卡门无法通过风险。',
 350 |             action: '强制拦截直接购买/入户通行结论，要求先核实实物展开宽度或更换更窄型号。',
 351 |           })
 352 |         }
```

##### 模块 3：`.codearts/skills/provision-huawei-rds-redis/terraform/main.tf:34–42, 64–106`

```hcl
  34 | resource "huaweicloud_networking_secgroup_rule" "allow_app_http" {
  35 |   direction         = "ingress"
  36 |   ethertype         = "IPv4"
  37 |   protocol          = "tcp"
  38 |   port_range_min    = 8080
  39 |   port_range_max    = 8080
  40 |   remote_ip_prefix  = var.allowed_ingress_cidr
  41 |   security_group_id = huaweicloud_networking_secgroup.main.id
  42 | }
  ... (verbatim excerpt) ...
  64 | # 1. Huawei Cloud RDS (PostgreSQL 14) for rule catalog, verified facilities & 5-Agent audit trails
  65 | resource "huaweicloud_rds_instance" "pg" {
  66 |   name              = "${var.prefix}-rds-pg"
  67 |   flavor            = var.rds_flavor
  68 |   vpc_id            = huaweicloud_vpc.main.id
  69 |   subnet_id         = huaweicloud_vpc_subnet.main.id
  70 |   security_group_id = huaweicloud_networking_secgroup.main.id
  71 |   availability_zone = [data.huaweicloud_availability_zones.az.names[0]]
  72 | 
  73 |   db {
  74 |     type     = "PostgreSQL"
  75 |     version  = "14"
  76 |     port     = 5432
  77 |     password = var.db_password
  78 |   }
  79 | 
  80 |   volume {
  81 |     type = "CLOUDSSD"
  82 |     size = 40
  83 |   }
  84 | }
  85 | 
  86 | # 2. Huawei Cloud DCS Redis 6.0 for capability token TTL revocation & agent run cache
  87 | resource "huaweicloud_dcs_instance" "redis" {
  88 |   name               = "${var.prefix}-dcs-redis"
  89 |   engine             = "Redis"
  90 |   engine_version     = "6.0"
  91 |   capacity           = 0.125
  92 |   flavor             = var.redis_flavor
  93 |   vpc_id             = huaweicloud_vpc.main.id
  94 |   subnet_id          = huaweicloud_vpc_subnet.main.id
  95 |   availability_zones = [data.huaweicloud_availability_zones.az.names[0]]
  96 |   password           = var.redis_password
  97 |   port               = 6379
  98 | }
  99 | 
 100 | # 3. Huawei Cloud OBS bucket for anonymized audit reports & offline emergency kits
 101 | resource "huaweicloud_obs_bucket" "artifacts" {
 102 |   bucket        = "${var.prefix}-obs-${var.region}"
 103 |   acl           = "private"
 104 |   storage_class = "STANDARD"
 105 |   encryption    = true
 106 | 
```

#### 实测可复现量化指标汇总

| 评估维度 | 实测指标 | 复现方式与诚实边界 |
|---|---|---|
| 自动化单元测试 | **467 / 467 (100%)** | `npm test`（含意图解析、结构化 3D 直连与 SSE 实时健康看护测试） |
| 26 例分层基准（Dev+Holdout） | **26 / 26 (100%)** | `npm run eval:huawei`（Dev 16/16 + Holdout 10/10，本地 P95 2 ms） |
| 应拦截高风险召回 / 零误拦 | **17/17 召回 · 9/9 零误拦** | 对比无裁判直出 0/17 透出；覆盖 7 例口语改写与 3 例免责负样本 |
| 华为云 MaaS 实连与容灾 | **200 OK (3504 ms) · 降级 <20 ms** | 2026-11-29 贵阳一 `deepseek-v4.1-flash-1017` 验通；额度冻结 403 自动零宕机降级 |
| 家人实时看护（SSE + Redis） | **秒级推送 · 60s 过期灰显 · 撤销即清** | 本人显式授权开启，服务端重算告警并实时推送；撤销立即推送 `revoked` 清空 |
| 硬件总线告警响应 | **`< 100 ms`（仿真验证）** | 内置 3 设备 Stress Lab 仿真注入验证；真机接入留作决赛实测 |
| 单次云端白话汇总成本 | **¥0.004 – ¥0.0094 / 次** | 按华为云官网定价（¥2/1M 输入，¥8/1M 输出，`max_tokens=1024`）测算 |

### 作品展示

![实机展示组合图](./product-showcase-grid.png)

- 在线交互体验网址（GitHub Pages 静态体验版）：https://jinzi-2026.github.io/smart-accessible-travel-huawei-ict/
- 全新开源代码仓库：https://github.com/jinzi-2026/smart-accessible-travel-huawei-ict
- 随件打包演示视频：`智能无碍行-华为ICT创新赛演示视频.mp4`
