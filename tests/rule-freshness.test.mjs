import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTravelResults } from '../src/app/travelRules.ts';
import { ruleFreshness, ruleState } from '../src/app/ruleFreshness.ts';
import { travelMeasurements } from '../src/app/travelMeasurements.ts';
import { FIXED_NOW, verifiedRules } from './verdict-rule-fixture.mjs';

const device = { id: 'wheel', type: 'wheelchair', name: '电动轮椅' };
const values = { lengthCm: 110, widthCm: 65, heightCm: 90, weightKg: 30, folded: 'no', batteryType: 'lithium', removable: 'yes', batteryWh: 305, batteryCount: 1 };
const specs = { wheel: { ...values, confirmed: Object.fromEntries(Object.keys(values).map(key => [key, true])) } };
const carrier = { carrier: 'airchina' };

test('journey after expiry withholds the future L2 verdict and preserves source', () => {
    const documents = verifiedRules();
    assert.equal(ruleState('airchina-battery', documents, FIXED_NOW), 'current');
    assert.equal(ruleState('missing', documents, FIXED_NOW), undefined);
    const [actual] = buildTravelResults('plane', [device], specs, { ...carrier, journeyDate: '2026-12-04' }, documents, FIXED_NOW);
    assert.equal(actual.ruleStates['airchina-battery'], 'stale');
    assert.equal(actual.ruleVerdicts.length, 0);
    assert.equal(actual.confidence, 'low');
    assert.equal(actual.sourceLinks.length, 2);
    assert.equal(ruleFreshness({ ...documents[1], pendingHash: undefined }, FIXED_NOW), 'unverified');
});

test('an unconfirmed assistance rule does not downgrade a current battery rule', () => {
    const documents = verifiedRules().map(rule => rule.id === 'airchina-assistance' ? { ...rule, status: 'changed' } : rule);
    const [actual] = buildTravelResults('plane', [device], specs, carrier, documents, FIXED_NOW);
    assert.equal(actual.ruleStates['airchina-assistance'], 'unverified');
    assert.equal(actual.ruleStates['airchina-battery'], 'current');
    assert.deepEqual(actual.ruleVerdicts.map(item => [item.id, item.outcome]), [['airchina-battery', 'threshold']]);
    assert.equal(actual.confidence, 'high');
});

test('unreviewed, changed and failed sources never provide an official transport outcome', () => {
    for (const status of ['unverified', 'changed', 'fetch-failed']) {
        const documents = verifiedRules().map(rule => ({ ...rule, status }));
        const [actual] = buildTravelResults('plane', [device], specs, carrier, documents, FIXED_NOW);
        assert.equal(actual.ruleVerdicts.length, 0, status);
        assert.equal(actual.confidence, 'low', status);
        assert.ok(actual.missingInformation.length <= 3, status);
    }
});

test('a restriction caused by a personal doorway is never attributed to a current railway rule', () => {
    const [actual] = buildTravelResults('rail', [device], specs, { ...carrier, doorWidthCm: 64 }, verifiedRules(), FIXED_NOW);
    assert.equal(actual.eligibility, 'restricted');
    assert.equal(actual.ruleVerdicts[0].outcome, 'confirm');
    assert.equal(travelMeasurements(values, { doorWidthCm: 64 }).door, -1);
});

test('personal measurements use the zero-clearance arithmetic and never set transport status', () => {
    for (const [width, expected] of [[64, -1], [65, 0], [68, 3]]) {
        assert.deepEqual(travelMeasurements(values, { doorWidthCm: width, availableWeightKg: 29 }, 3.5, 36),
            { door: expected, sum: 265, weight: 30, weightDifference: 1, wattHours: 126 });
    }
    assert.equal(travelMeasurements({}, {}).sum, undefined);
    assert.equal(travelMeasurements({}, {}, -2, 36).wattHours, undefined);
});
