---
name: provision-huawei-rds-redis
description: 使用华为云 Terraform Provider 一键开通本作品所需的华为云 VPC、RDS (PostgreSQL 14)、DCS Redis 6.0 与 OBS 对象存储，并自动渲染 deploy/huawei/.env.huawei 环境变量文件。
triggers:
  - "开通华为云RDS和Redis"
  - "部署华为云数据库和缓存"
  - "provision huawei rds redis"
parameters:
  - name: region
    description: 华为云区域（默认 cn-north-4 华北-北京四）
    default: "cn-north-4"
  - name: project_prefix
    description: 云资源命名前缀（默认 smart-travel-ict）
    default: "smart-travel-ict"
  - name: db_password
    description: RDS PostgreSQL 管理员初始密码（由用户环境变量 TF_VAR_db_password 注入，严禁硬编码）
  - name: redis_password
    description: DCS Redis 访问密码（由用户环境变量 TF_VAR_redis_password 注入，严禁硬编码）
---

# Skill: 华为云 RDS / DCS Redis / OBS 一键开通与关联（CodeArts 代码智能体）

本 Skill 面向 **华为 ICT 大赛创新赛 · 赛题 1**，供华为云码道 CodeArts 代码智能体在“想法到应用”开发流中自动拉起云服务并完成项目配置关联。

## 执行步骤
1. 检查本机或 AI 开发者空间是否已安装 `terraform` 与 `node`（Node.js 20+），并确认用户已在终端导出 `HW_ACCESS_KEY`、`HW_SECRET_KEY`、`TF_VAR_db_password`、`TF_VAR_redis_password`（切勿写入代码仓）。
2. 进入 `.codearts/skills/provision-huawei-rds-redis/terraform` 执行：
   ```bash
   terraform init
   terraform plan -var="region=${region:-cn-north-4}" -var="prefix=${project_prefix:-smart-travel-ict}"
   terraform apply -auto-approve -var="region=${region:-cn-north-4}" -var="prefix=${project_prefix:-smart-travel-ict}"
   ```
3. 执行自动关联脚本，读取 Terraform 输出连接串并写入 `deploy/huawei/.env.huawei`（该文件已在 `.gitignore` 忽略列表中，不会泄露凭证）：
   ```bash
   terraform output -json | node ../scripts/init-env.mjs
   ```
4. 使用 `deploy/huawei/sql/001_init_rds.sql` 初始化 RDS PostgreSQL 业务表（规则库、设施点与 5-Agent 审计表）。
5. 启动或重载应用服务，调用 `GET /api/huawei/status` 确认 `rds.configured === true`、`redis.configured === true`、`obs.configured === true`。
