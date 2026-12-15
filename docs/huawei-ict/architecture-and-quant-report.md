# 智能无碍行 · 华为全栈生态技术架构与量化评测说明书

本文档用于支撑 **华为 ICT 大赛创新赛 · 赛题 1（华为云 CodeArts + MaaS + RDS + DCS Redis）** 与 **赛题 2（华为云智果 AgentArts + 自研 MCP + OpenAPI 3.0 插件 + 效果评估）** 的初赛材料、社区分享帖与决赛答辩复现。

---

## 一、华为全栈生态架构总览

```mermaid
flowchart TD
  U["残障人士 / 老年用户\nWeb / PWA / HarmonyOS ArkWeb & 元服务卡片"] --> FE["双形态高审美前端\n黑金 3D 机械星盘 (?theme=mech)\n纯净原生版 (?theme=native)"]
  FE --> STUDIO["华为云 · 多智能体协同中枢 (#agent-studio)"]
  STUDIO --> API["统一云端网关 (server/huawei/api-router.mjs)"]

  subgraph T2["赛题 2：华为云智果 (AgentArts) 编排与评测闭环"]
    API --> ORCH["5-Agent 协同编排器\nProfileRouter -> AssistiveAudit + TravelCompliance -> SafetyVerifier -> CareEscort"]
    ORCH --> MCP["自研标准 MCP Server (/mcp & STDIO)\n+ OpenAPI 3.0 插件 (/api/huawei/tools/:name)"]
    ORCH --> KB["AgentArts 5 份官方规范知识库\n12306 / 民航 300Wh / 门宽 / 轨交 / 残障分级"]
    API --> EVAL["12 用例反幻觉自动化评测 (eval-runner.mjs)"]
  end

  subgraph T1["赛题 1：华为云产品底座 & CodeArts Skills 一键交付"]
    ORCH --> MAAS["华为云 MaaS (DeepSeek-V3 / Qwen2.5-VL)\n无凭证自动降级本地确定性引擎"]
    API --> RDS["华为云 RDS (PostgreSQL 14)\n规则库 / 设施 / 审计持久化"]
    API --> REDIS["华为云 DCS Redis 6.0 (原生 RESP2)\n令牌 TTL 撤销 / 行程与协同缓存"]
    API --> SIS["华为云 SIS 语音交互\n视障/长辈播报 + 本机大字回退"]
    API --> OBS["华为云 OBS 对象存储\n脱敏审计报告与随身包归档"]
    CA[".codearts/skills/ 技能包\nTerraform IaC + SWR/ECS 一键部署与验收"] -.自动化开通与发布.-> RDS
    CA -.-> REDIS
    CA -.-> OBS
  end
```

---

## 二、华为生态能力清单一览

| 生态层 | 华为产品 / 规范 | 工程落地路径 | 诚实降级与复现保障 |
| --- | --- | --- | --- |
| **研发与交付（赛题 1）** | 华为云码道 CodeArts Skills + Terraform | `.codearts/skills/provision-huawei-rds-redis/` & `.codearts/skills/deploy-huawei-cloud-app/` | 含完整 `main.tf` + `init-env.mjs` + `verify-cloud-deploy.mjs` 端到端健康验收 |
| **大模型推理（赛题 1/2）** | 华为云 MaaS（ModelArts Studio） | `server/huawei/maas-client.mjs` | 填入 `HUAWEI_MAAS_API_KEY` 即接入云端大模型；无密钥走确定性规则引擎 |
| **数据与缓存（赛题 1）** | 华为云 RDS (PostgreSQL) & DCS Redis | `server/huawei/rds-store.mjs`、`redis-cache.mjs`、`deploy/huawei/sql/001_init_rds.sql` | 零外依赖原生 RESP2 客户端；本地自动镜像 `.huawei-data/` 与内存 TTL |
| **无障碍云延伸** | 华为云 SIS 语音交互 & OBS 存储 | `server/huawei/sis-client.mjs`、`obs-client.mjs` | SIS 播报失败自动回退本机语音+大字；OBS 导出严格剥离个人身份字段 |
| **多智能体编排（赛题 2）** | 华为云智果 AgentArts | `huawei-agentarts/workflow/agentarts-5agent-workflow.json`、`knowledge-base/`（5 份） | 同时支持 **MCP Server (`/mcp`)** 与 **OpenAPI 3.0 插件 (`smart-travel-openapi-3.0.yaml`)** 双通道接入 |
| **效果评估（赛题 2）** | AgentArts Evaluation Harness | `huawei-agentarts/eval/benchmark-cases.json`（12 用例）、`server/huawei/eval-runner.mjs` | `npm run eval:huawei` 或网页一键实时计算可复现量化指标 |
| **端侧鸿蒙联动** | HarmonyOS ArkWeb & 元服务万能卡片 | `src/app/harmonyBridge.ts`、`harmonyos/meta-service-card.json` | 支持星盘刻度微震动、原生朗读与 2×2 大字求助卡片同步 |

---

## 三、数据集构建与可量化复现指标

1. **规则与知识库语料构建（非爬虫、可溯源）**：
   - 全部 5 份知识库文档位于 `huawei-agentarts/knowledge-base/`，覆盖国铁 12306 重点旅客预约、民航 CAAC 300Wh/160Wh 锂电规范、辅具尺寸与过门余量、城市轨交大字沟通及六类残障分级红线。
   - 配套 `scripts/review-rules.mjs` 人工官网核验链路，有效期 7 天，过期自动降级提醒，杜绝陈旧规则冒充现行规定。
2. **12 用例对抗式安全基准数据集（`huawei-agentarts/eval/benchmark-cases.json`）**：
   - 覆盖视力、听力、言语、肢体、智力、精神全部 6 大法定类别及二重/三重残障组合；
   - 涵盖 6 类真实高危陷阱：民航 320Wh/480Wh 锂电超限、未核对铭牌电池放行、商家 vs 厂家多源参数冲突、窄门卡门红牌、虚假实时电梯正常承诺、越界医疗确诊处方。
3. **一键复现命令**：
   ```bash
   # 全量自动化测试（原有 349 项 + 华为全栈/MCP/OpenAPI/SIS/OBS/评测专项）
   npm test

   # 运行 12 用例量化基准评测（输出可直接写入初赛 Word 与答辩 PPT）
   npm run eval:huawei

   # 云端或本地部署端到端 5 项健康检查
   node .codearts/skills/deploy-huawei-cloud-app/scripts/verify-cloud-deploy.mjs http://127.0.0.1:5174
   ```
