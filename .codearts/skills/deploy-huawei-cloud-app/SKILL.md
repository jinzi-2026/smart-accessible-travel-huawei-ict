---
name: deploy-huawei-cloud-app
description: 执行全量质量闸门（文案守卫 + 350+ 自动化测试 + 12 用例反幻觉评测 + TypeScript/Vite 构建），通过 Docker/SWR 部署到华为云 ECS 或 CCE，并自动核验在线接口与 MCP 端点健康状态。
triggers:
  - "一键部署到华为云"
  - "发布智能无碍行到华为云ECS"
  - "deploy smart travel to huawei cloud"
parameters:
  - name: swr_registry
    description: 华为云 SWR 镜像仓库地址（例如 swr.cn-north-4.myhuaweicloud.com/<org>/smart-accessible-travel）
  - name: target_url
    description: 部署后的公网或内网验收地址（例如 http://127.0.0.1:8080）
    default: "http://127.0.0.1:8080"
---

# Skill: 华为云一键构建、容器上线与 MCP 健康验收（CodeArts 代码智能体）

## 执行流水线
1. **构建前质量闸门（必跑）**：
   ```bash
   npm test
   npm run eval:huawei
   npm run build
   ```
2. **容器打包并推送至华为云 SWR**：
   ```bash
   docker build -f deploy/huawei/Dockerfile -t "${swr_registry}:latest" .
   docker push "${swr_registry}:latest"
   ```
3. **华为云 ECS / CCE 拉起服务**：
   ```bash
   docker compose -f deploy/huawei/docker-compose.huawei.yml --env-file deploy/huawei/.env.huawei up -d --build
   ```
4. **端到端云上复现验收**：
   ```bash
   node .codearts/skills/deploy-huawei-cloud-app/scripts/verify-cloud-deploy.mjs "${target_url}"
   ```
   确认以下 5 项全绿：
   - `GET /api/huawei/status` 返回 `huawei-ict-dual-track`
   - `POST /mcp` (`initialize` + `tools/list`) 返回全部 5 个无障碍确定性 MCP 工具
   - `POST /api/huawei/tools/verify_evidence_safety`（OpenAPI 3.0 插件入口）正确拦截民航 320Wh 超限电池
   - `POST /api/huawei/agents/run` 完整返回 5-Agent 轨迹与非 `undefined` 诚实完整度
   - `POST /api/huawei/eval/run` 返回 12 用例 100% 幻觉拦截率
