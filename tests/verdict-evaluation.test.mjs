import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleCatalog } from '../src/app/ruleCatalog.ts';
import { buildTravelResults } from '../src/app/travelRules.ts';
import { travelMeasurements } from '../src/app/travelMeasurements.ts';
import { confirmedTravelSpecs } from '../src/app/travelSpecEvidence.ts';
import { FIXED_NOW, verifiedRules } from './verdict-rule-fixture.mjs';
import { development } from './verdict-cases.mjs';
import { holdout } from './verdict-holdout.mjs';

const stats = Object.fromEntries(['development', 'holdout'].map(key => [key, {
    cases: 0, injectedCorrect: 0, injectedL2: 0, realCorrect: 0, realL2: 0, missedL2: 0, excessL2: 0,
    confidence: { high: 0, medium: 0, low: 0 },
}]));
const top = { cases: 0, explained: 0, realL2: 0, l1: 0 };
assert.equal(development.length, 40);
assert.equal(holdout.length, 20);

for (const scenario of [...development, ...holdout]) {
    const { caseId, dataset, basis, input, expectInjected, expectReal } = scenario;
    test(`${dataset}/${caseId}/${basis}`, () => {
        const { mode, type, spec, context } = input;
        const device = { id: caseId, name: type, type, battery: '', dimensions: '', weight: '', source: 'manual' };
        const draft = { ...spec, confirmed: Object.fromEntries(Object.keys(spec).map(key => [key, true])) };
        const run = (docs) => buildTravelResults(mode, [device], { [caseId]: draft }, context, docs, FIXED_NOW)[0];
        const injected = run(verifiedRules()), real = run(ruleCatalog);
        const hasL2 = row => row.ruleVerdicts.some(item => Boolean(item.text) && row.ruleStates[item.id] === 'current');
        const l2Injected = hasL2(injected), l2Real = hasL2(real);
        const summary = stats[dataset];
        const actual = { eligibility: injected.eligibility, assessment: injected.assessment, confidence: injected.confidence, l2: l2Injected };
        const measurements = travelMeasurements(confirmedTravelSpecs(draft, device), context, scenario.ampHours, scenario.volts);
        summary.cases++;
        summary.injectedL2 += Number(l2Injected);
        summary.realL2 += Number(l2Real);
        summary.confidence[injected.confidence]++;
        summary.missedL2 += Number(expectInjected.l2 && !l2Injected) + Number(expectReal.l2 && !l2Real);
        summary.excessL2 += Number(!expectInjected.l2 && l2Injected) + Number(!expectReal.l2 && l2Real);
        const explains = l2Injected || Object.values(measurements).some(value => value !== undefined) || Boolean(injected.missingInformation.length);
        if (scenario.top) {
            top.cases++;
            top.explained += Number(explains);
            top.realL2 += Number(l2Real);
            top.l1 += Number(Object.values(measurements).some(value => value !== undefined));
        }
        assert.deepEqual(actual, expectInjected, 'injected authorities');
        summary.injectedCorrect++;
        assert.deepEqual({ l2: l2Real, onlyL3: !l2Real }, expectReal, 'shipped authorities');
        assert.ok(real.missingInformation.length > 0 && real.missingInformation.length <= 3);
        for (const [key, value] of Object.entries(scenario.expectMeasurement ?? {})) assert.equal(measurements[key], value, key);
        summary.realCorrect++;
    });
}

test('dataset totals and top scenarios', () => {
    console.log(JSON.stringify({ stats, top }));
    assert.equal(top.cases, 10);
    assert.ok(top.explained >= 9);
    assert.equal(top.realL2, 0);
    assert.equal(stats.development.excessL2 + stats.holdout.excessL2, 0);
});
