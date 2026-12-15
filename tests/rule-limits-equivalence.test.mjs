import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTravelResults } from '../src/app/travelRules.ts';
import { FIXED_NOW, verifiedRules } from './verdict-rule-fixture.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/cp0-equivalence.json', import.meta.url), 'utf8'));
assert.equal(fixture.now, FIXED_NOW);
assert.ok(fixture.entries.length >= 24);

for (const [index, { mode, device, spec, context, expected }] of fixture.entries.entries()) {
    test(`CP0 ${index + 1}: ${mode}/${device.type}`, () => {
        const [actual] = buildTravelResults(mode, [device], { [device.id]: spec }, context, verifiedRules(), FIXED_NOW);
        for (const [key, value] of Object.entries(expected)) {
            if (key === 'missingInformation') {
                assert.deepEqual(new Set([...actual.missingInformation, ...actual.optionalMissing]), new Set(value));
            } else {
                assert.deepEqual(actual[key], value, key);
            }
        }
        assert.ok(actual.missingInformation.length <= 3);
        assert.ok(['low', 'medium', 'high'].includes(actual.confidence));
        assert.equal(actual.checkSources.length, actual.checks.length);
        assert.ok(actual.checkSources.every(id => id === 'general' || actual.ruleEvidence.some(rule => rule.id === id)));
    });
}
