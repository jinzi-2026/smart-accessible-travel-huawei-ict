# 华为云 CodeArts + Skills 一键开通云资源与部署指南（赛题 1 & 赛题 2 通用）

## 1. 准备工作（使用大赛发放的华为云代金券）
1. 下载并安装 **华为云码道 CodeArts 代码智能体**（赛题 1 必选）：
   https://developer.huaweicloud.com/codeartsco.html?source=dmzntcompetition
2. 在华为云控制台开通以下服务（可直接通过 CodeArts Skills 自动化创建）：
   - **ModelArts Studio (MaaS)**：获取 `HUAWEI_MAAS_ENDPOINT` 与 `HUAWEI_MAAS_API_KEY`（推荐 `DeepSeek-V3` + `Qwen2.5-VL-72B-Instruct`）；
   - **云数据库 RDS for PostgreSQL 14+**：执行 `deploy/huawei/sql/001_init_rds.sql` 初始化 4 张核心业务与审计表；
   - **分布式缓存服务 DCS for Redis**：获取连接串用于高频规则缓存、能力令牌 TTL 撤销与智能体执行审计缓存；
   - **弹性云服务器 ECS**（或 CCE 容器集群）用于云端在线 Demo 与公网 `/mcp` 接口托管。
3. （赛题 2 专属）在 **华为云智果（AgentArts）** 控制台：
   - 上传 `huawei-agentarts/knowledge-base/` 下 3 份官方无障碍条文至知识库；
   - 添加外部 MCP Server，地址指向 `https://<你的公网域名或ECS-IP>:8080/mcp`；
   - 参照 `huawei-agentarts/workflow/agentarts-5agent-workflow.json` 编排 5-Agent 协同工作流，并把发布的 Endpoint/Key 填入 `.env.huawei`。

## 2. 本地与云端一键运行命令
```bash
# 1) 复制环境变量模板并填写华为云凭证（不填也可本地全功能演练）
cp deploy/huawei/.env.huawei.example deploy/huawei/.env.huawei

# 2) 运行全部自动化测试（含 349 项原有核心测试 + 华为云/MCP/5-Agent 专项测试）
npm test

# 3) 构建生产前端与离线随身包
npm run build

# 4) 启动云端生产服务（同时提供 Demo 页面、/api/huawei/* 与 /mcp）
node server/huawei/cloud-server.mjs

# 5) 或者使用 Docker Compose 一键拉起（含 App + RDS/Redis 镜像）
docker compose -f deploy/huawei/docker-compose.huawei.yml up --build -d
```

## 3. 验证线上与 MCP 接口
- 检查华为云底座状态：`GET http://<host>:8080/api/huawei/status`
- 检查标准 MCP 清单：`GET http://<host>:8080/mcp`
- 触发 5-Agent 协同运行：`POST http://<host>:8080/api/huawei/agents/run`
- 运行 STDIO MCP 模式：`node mcp-server/index.mjs`
