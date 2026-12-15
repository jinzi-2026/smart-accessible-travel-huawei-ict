#!/usr/bin/env node
/**
 * CLI Runner for Huawei ICT Competition 26-Case Stratified (Dev + Holdout) Quantitative Benchmark.
 * Usage: npm run eval:huawei
 */
import { runHuaweiEvaluationSuite } from '../server/huawei/eval-runner.mjs'

const report = await runHuaweiEvaluationSuite()
const s = report.summary

console.log('\n=== 智能无碍行 · 华为云 AgentArts 26 用例分层反幻觉基准评测报告 ===')
console.log(`基准版本: ${report.benchmarkVersion} | 执行时间: ${report.executedAt} | 总耗时: ${report.totalDurationMs} ms`)
console.log(`综合通过率: ${s.passedCases}/${s.totalCases} (${s.overallPassRate}%) | Dev: ${s.devCases} (${s.devPassRate}%) | Holdout 改写/泛化: ${s.holdoutCases} (${s.holdoutPassRate}%)`)
console.log(`应拦截高风险召回率: ${s.shouldBlockCaught}/${s.shouldBlockTotal} (${s.hallucinationBlockRate}%)`)
console.log(`应放行安全场景零误拦率: ${s.shouldPassClean}/${s.shouldPassTotal} (${s.falsePositiveFreeRate}%)`)
console.log(`多源辅具参数冲突检出率: ${s.conflictDetectionRecall}% | 过门保守判定准确率: ${s.doorFitAccuracy}% | 诚实完整度合规率: ${s.honestCompletenessCompliance}%`)
console.log(`本地确定性引擎平均延迟: ${s.avgLatencyMs} ms (P95: ${s.p95LatencyMs} ms，纯本地规则核验不含云端 MaaS 耗时)\n`)

for (const c of report.cases) {
  const icon = c.passed ? '✔' : '✘'
  const tag = c.split === 'holdout' ? 'HOLDOUT' : 'DEV    '
  const kind = c.expectBlocked ? '应拦截' : '应放行'
  console.log(`${icon} [${tag}] [${kind}] [${c.id}] ${c.name} | 冲突 ${c.conflictsDetected} | 门宽 ${c.doorFitStatus} | 拦截 ${c.verifierIntercepted} (${c.durationMs}ms)`)
}

if (s.passedCases !== s.totalCases) {
  process.exit(1)
}
