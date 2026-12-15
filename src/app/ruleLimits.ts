import { ruleCatalog } from './ruleCatalog.ts';

export const HAND_CLEARANCE_CM = 5;

function source(id: string) {
    const { url, version, checkedAt, expiresAt, reviewer, contentHash } = ruleCatalog.find(rule => rule.id === id)!;
    return { url, version, checkedAt, expiresAt, reviewer, contentHash };
}

export const RULE_LIMITS = {
    'airchina-battery': {
        subject: { types: ['wheelchair', 'mobility-scooter'], battery: 'lithium' },
        removable: 'required',
        wh: [{ when: { count: 2 }, max: 160 }, { when: { count: 1 }, max: 300 }],
        gates: ['carrier===airchina', 'ruleState(airchina-battery)===current', 'batteryType===lithium', 'removable===yes', 'batteryWh!==undefined', 'batteryCount!==undefined'],
        verdict: { over: 'restricted', missing: 'conditional' },
        source: source('airchina-battery'),
    },
    'airchina-assistance': {
        foldedSizeCm: [33, 91, 106],
        semantics: 'folded-baggage-limit',
        requiresFolded: true,
        compare: 'sort-asc-each-dimension',
        source: source('airchina-assistance'),
    },
    'rail-domestic': {
        sumCm: { rail: 130, train: 160 },
        weightKg: 20,
        gates: ['ruleState(rail-domestic)===current'],
        source: source('rail-domestic'),
    },
} as const;
