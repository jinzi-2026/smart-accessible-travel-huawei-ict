import { useRef, useState } from 'react';
import { copyText, phoneLink } from '../app/accessibility';
import { getTravelMeta } from '../app/catalog';
import { copyDictionary as c } from '../app/copyDictionary';
import { safeRuleUrl } from '../app/ruleCatalog';
import type { TravelTaskPlan } from '../app/travelTaskTypes';
import { Modal, PrimaryButton } from '../components/UI';

export function ReservationCard({ plan, marked, onMark, onClose, onEdit, agentBrief }: {
    plan: TravelTaskPlan; marked: boolean; onMark: () => boolean; onClose: () => void; onEdit: () => void; agentBrief?: string;
}) {
    const [passenger, setPassenger] = useState(''), [assistance, setAssistance] = useState('');
    const [message, setMessage] = useState('');
    const [useAgentBrief, setUseAgentBrief] = useState(Boolean(agentBrief));
    const script = useRef<HTMLTextAreaElement>(null);
    const route = plan.route;
    const complete = Boolean(route.from && route.to && route.date);
    const clean = (value: string) => value.replace(/（?(?:未选择|待填写|暂未)[^\n）]*）?/gu, '').trim();
    const baseBody = [
        c.reservationIntro,
        [getTravelMeta(plan.mode).label, [route.from, route.to].filter(Boolean).join(' → '), route.date].filter(Boolean).join(' · '),
        ...plan.devices.map(({ name, specs }) => {
            const dims = [specs.lengthCm, specs.widthCm, specs.heightCm];
            const battery = specs.batteryType === 'lithium' ? c.verdictLithium : specs.batteryType === 'other' ? c.verdictOtherBattery : specs.batteryType === 'none' ? c.verdictNoBattery : '';
            const removable = specs.removable === 'yes' ? c.verdictRemovable : specs.removable === 'no' ? c.verdictFixedBattery : '';
            return [clean(name), dims.every(Boolean) ? dims.join(' × ') + ' cm' : '', specs.weightKg ? specs.weightKg + ' kg' : '',
                battery, specs.batteryWh ? specs.batteryWh + ' Wh' : '', removable].filter(Boolean).join(' · ');
        }),
        clean(passenger),
        clean(assistance),
        c.reservationLeadQuestion,
    ].filter(Boolean).join('\n');
    const body = agentBrief && useAgentBrief
        ? [agentBrief, clean(passenger) ? `乘客备注：${clean(passenger)}` : '', clean(assistance) ? `补充协助：${clean(assistance)}` : ''].filter(Boolean).join('\n')
        : baseBody;
    const contact = plan.contacts[0];
    const phone = contact && phoneLink(contact.phone);
    const url = safeRuleUrl(contact?.url);
    return <Modal title={c.reservationTitle} onClose={onClose}>
        <p>{c.reservationManual} {c.reservationNoDocuments} {c.reservationScreening}</p>
        {agentBrief && (
            <label className="switch-line">
                <input type="checkbox" checked={useAgentBrief} onChange={e => setUseAgentBrief(e.target.checked)} />
                已融合 5-Agent 协同预约话术与设备风险提示（可切换回纯模板）
            </label>
        )}
        <p>{c.reservationLead}</p>
        <label className="big-input">{c.reservationPassenger}<input value={passenger} onChange={event => setPassenger(event.target.value)} maxLength={80}/></label>
        <label className="big-input">{c.reservationAssistance}<input value={assistance} onChange={event => setAssistance(event.target.value)} maxLength={180}/></label>
        <label className="big-input">{c.reservationScript}<textarea ref={script} value={body} rows={6} readOnly/></label>
        <PrimaryButton onClick={async () => {
            if (await copyText(body)) setMessage(c.c8ad55b21ac030ec5);
            else { script.current?.focus(); script.current?.select(); setMessage(c.reservationCopyManual); }
        }}>{c.reservationCopy}</PrimaryButton>
        {message && <p role="status">{message}</p>}
        {phone && <p><a href={phone}>{contact.name} · {contact.phone}</a></p>}
        {url && <p><a href={url} target="_blank" rel="noreferrer">{c.c940a7bc830f68b0a}</a></p>}
        {complete ? <PrimaryButton variant="ghost" onClick={() => setMessage(onMark() ? '' : c.ca70f56ef9cf83fe3)}>{marked ? c.reservationUndo : c.reservationDone}</PrimaryButton>
            : <><p>{c.reservationMissingTrip}</p><PrimaryButton variant="ghost" onClick={onEdit}>{c.reservationSetTrip}</PrimaryButton></>}
        {marked && <p role="status">{c.reservationMarked}</p>}
    </Modal>;
}
