import { ruleCatalog } from '../src/app/ruleCatalog.ts';

export const FIXED_NOW = Date.parse('2026-12-01T00:00:00Z');
export const verifiedRules = () => {
    const hash = 'a'.repeat(64);
    return ruleCatalog.map(rule => ({
        ...rule, status: 'verified', checkedAt: '2026-11-30', expiresAt: '2026-12-03',
        reviewer: 'fixture', reviewNote: 'fixture only', contentHash: hash, pendingHash: hash, anchorsMatch: true,
    }));
};
