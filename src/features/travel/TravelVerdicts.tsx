import { useState } from 'react';
import { copyDictionary as c } from '../../app/copyDictionary';
import { safeRuleUrl } from '../../app/ruleCatalog';
import { travelMeasurements } from '../../app/travelMeasurements';
import { safeOfficialTravelUrl } from '../../app/travelPlanSources';
import { confirmedTravelSpecs } from '../../app/travelSpecEvidence';
import type { Device, TravelCheckResult, TravelContext, TravelDeviceSpecs } from '../../app/types';

function Measurements({ spec, context }: { spec: TravelDeviceSpecs; context: TravelContext }) {
    const [ampHours, changeAh] = useState<number>(), [volts, changeVolts] = useState<number>();
    const value = travelMeasurements(spec, context, ampHours, volts);
    return <section className="travel-task-summary">
        <h3>{c.verdictArithmetic}</h3>
        <p>{c.verdictArithmeticNote}</p>
        <dl>
            <dt>{c.verdictDoor}</dt>
            <dd>{value.door === undefined ? c.verdictNumbersMissing : <>
                {context.doorWidthCm} − {spec.widthCm} = {value.door} cm。{value.door > 0 ? c.verdictDoorPositive : value.door < 0 ? c.verdictDoorNegative : c.verdictDoorZero}。
            </>}</dd>
            <dt>{c.verdictSum}</dt>
            <dd>{value.sum === undefined ? c.verdictNumbersMissing : `${spec.lengthCm} + ${spec.widthCm} + ${spec.heightCm} = ${value.sum} cm`}</dd>
            <dt>{c.verdictWeight}</dt>
            <dd>{value.weight === undefined ? c.verdictNumbersMissing : `${value.weight} kg`}{value.weightDifference !== undefined && <>。{c.verdictWeightComparison}，{value.weight} − {context.availableWeightKg} = {value.weightDifference} kg。</>}</dd>
        </dl>
        <details>
            <summary>{c.verdictBatteryConversion}</summary>
            <div className="field-grid">
                <label>{c.verdictBatteryAh}<input type="number" min="0" step="any" inputMode="decimal" onChange={event => changeAh(event.currentTarget.valueAsNumber)}/></label>
                <label>{c.verdictBatteryVolts}<input type="number" min="0" step="any" inputMode="decimal" onChange={event => changeVolts(event.currentTarget.valueAsNumber)}/></label>
            </div>
            <p role="status">{value.wattHours === undefined ? c.verdictNumbersMissing : `${ampHours} × ${volts} = ${value.wattHours} Wh`}</p>
        </details>
    </section>;
}

export function TravelVerdicts({ results, devices, specs, context, contacts }: {
    results: TravelCheckResult[]; devices: Device[]; specs: Record<string, TravelDeviceSpecs>; context: TravelContext;
    contacts: { name: string; url: string }[];
}) {
    return <>{results.map(result => {
        const device = devices.find(item => item.id === result.deviceId);
        const rules = result.ruleEvidence ?? [];
        const official = result.ruleVerdicts?.filter(row => row.text && result.ruleStates?.[row.id] === 'current') ?? [];
        const degraded = rules.filter(rule => result.ruleStates?.[rule.id] !== 'current');
        const questions = [...new Set([...(result.ruleVerdicts?.flatMap(row => row.questions) ?? []), ...(result.missingInformation ?? [])])].slice(0, 3);
        const shown = new Set(official.map(row => row.id));
        const checks = (result.checks ?? []).filter((_, index) => {
            const id = result.checkSources?.[index] ?? 'general';
            return !shown.has(id) && result.ruleStates?.[id] !== 'current';
        });
        const links = rules.length ? rules.map(rule => ({ name: rule.title, url: rule.url })) : contacts;
        return <section className="travel-task-verdict" key={result.deviceId}>
            <h2>{result.deviceName}</h2>
            <Measurements spec={confirmedTravelSpecs(specs[result.deviceId], device)} context={context}/>
            {official.length > 0 && <section className="travel-task-summary">
                <h3>{c.verdictTitle}</h3>
                {official.map(row => {
                    const rule = rules.find(item => item.id === row.id);
                    const url = safeRuleUrl(rule?.url);
                    return rule && <div key={rule.id}>
                        <p><strong>{row.text}</strong></p>
                        <p>{url ? <a href={url} target="_blank" rel="noreferrer">{rule.title}</a> : rule.title} · {c.verdictVersion} {rule.version} · {c.verdictDate} <time dateTime={rule.checkedAt ?? undefined}>{rule.checkedAt?.slice(0, 10)}</time></p>
                        <ul>{result.checks?.filter((_, index) => result.checkSources?.[index] === rule.id).map(check => <li key={check}>{check}</li>)}</ul>
                    </div>;
                })}
                <p>{c.verdictNoApproval}</p>
                <p>{result.confidence === 'high' ? c.verdictConfidenceHigh : result.confidence === 'medium' ? c.verdictConfidenceMedium : c.verdictConfidenceLow}</p>
                {degraded.length > 0 && <p>{c.verdictIgnoredBefore} {degraded.length} {c.verdictIgnoredAfter}</p>}
            </section>}
            <section className="travel-task-summary">
                <h3>{c.verdictRisk}</h3>
                {!official.length && <p>{c.verdictNoDecision}</p>}
                {degraded.map(rule => <p key={rule.id}>{rule.title} · {c.verdictVersion} {rule.version}。{result.ruleStates?.[rule.id] === 'stale' ? c.verdictOld : c.verdictUnconfirmed}</p>)}
                {questions.length > 0 && <ul>{questions.map(item => <li key={item}>{item}</li>)}</ul>}
                {links.length > 0 && <ul>{links.map(link => {
                    const url = safeRuleUrl(link.url) || safeOfficialTravelUrl(link.url);
                    return url ? <li key={link.name}><a href={url} target="_blank" rel="noreferrer">{link.name}</a></li> : null;
                })}</ul>}
                <details><summary>{c.verdictRisksDetails}</summary><ul>{[...new Set([...checks, ...(result.nextSteps ?? [])])].map(check => <li key={check}>{check}</li>)}</ul></details>
            </section>
        </section>;
    })}</>;
}
