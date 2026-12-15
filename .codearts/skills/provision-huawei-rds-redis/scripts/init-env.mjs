#!/usr/bin/env node
/**
 * Reads `terraform output -json` from stdin and generates `deploy/huawei/.env.huawei`
 * safely by merging provisioned RDS/DCS Redis/OBS hosts with the template.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '../../../..')
const examplePath = path.join(repoRoot, 'deploy/huawei/.env.huawei.example')
const targetPath = path.join(repoRoot, 'deploy/huawei/.env.huawei')

let raw = ''
for await (const chunk of process.stdin) raw += chunk

const parsed = raw.trim() ? JSON.parse(raw) : {}
const val = (key, fallback = '') => String(parsed?.[key]?.value ?? fallback)

let template = await fs.readFile(examplePath, 'utf8')
const replacements = {
  HUAWEI_CLOUD_REGION: val('region', 'cn-north-4'),
  HUAWEI_RDS_HOST: val('rds_host'),
  HUAWEI_RDS_PORT: val('rds_port', '5432'),
  HUAWEI_REDIS_HOST: val('redis_host'),
  HUAWEI_REDIS_PORT: val('redis_port', '6379'),
  HUAWEI_OBS_BUCKET: val('obs_bucket'),
  HUAWEI_OBS_ENDPOINT: val('obs_endpoint'),
}

for (const [key, nextValue] of Object.entries(replacements)) {
  if (!nextValue) continue
  const re = new RegExp(`^${key}=.*$`, 'm')
  if (re.test(template)) {
    template = template.replace(re, `${key}=${nextValue}`)
  } else {
    template += `\n${key}=${nextValue}`
  }
}

await fs.writeFile(targetPath, template, 'utf8')
console.log(`Updated ${targetPath} with provisioned Huawei Cloud endpoints (secrets left for secure manual/CI injection).`)
