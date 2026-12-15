import { hasRuleReview, ruleCurrent, type RuleDocument } from './ruleCatalog.ts';

export function ruleFreshness(rule: RuleDocument, at: number): 'current' | 'stale' | 'unverified' {
    if (ruleCurrent(rule, at)) return 'current';
    return rule.status === 'verified' && hasRuleReview(rule) ? 'stale' : 'unverified';
}

export function ruleState(id: string, applicable: RuleDocument[], at: number) {
    const rule = applicable.find(rule => rule.id === id);
    return rule && ruleFreshness(rule, at);
}
