import { copyDictionary } from "../app/copyDictionary.ts";
import { useState } from 'react';
import { Modal, PageHeader, PrimaryButton } from '../components/UI';
import { Icon } from '../components/Icons';
import { moduleMeta, moduleIds } from '../app/mock';
import { recommendedTools, supportTools, type SupportToolId, type SupportTool } from '../app/supportCatalog';
import type { ModuleId } from '../app/types';
export function NeedsPicker({ modules, onApply, onClose }: {
    modules: ModuleId[];
    onApply: (modules: ModuleId[]) => void;
    onClose: () => void;
}) {
    const [selected, setSelected] = useState(modules);
    return <Modal title={copyDictionary.c73abed149b82d8ef} onClose={onClose}><p>{copyDictionary.c4f43633c9f16bebe}</p><div className="support-need-grid">{moduleIds.map(id => <button key={id} aria-pressed={selected.includes(id)} onClick={() => setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])}><Icon name={moduleMeta[id].icon}/><strong>{moduleMeta[id].label}</strong><span>{moduleMeta[id].detail}</span><small>{selected.includes(id) ? copyDictionary.cd2f5277505a4abae : copyDictionary.cc11330b85234f9c0}</small></button>)}</div><PrimaryButton onClick={() => { onApply(selected); onClose(); }}>{copyDictionary.c72a61142e1eda961}</PrimaryButton><button className="text-action" onClick={() => setSelected([])}>{copyDictionary.ce5ea732d4d0ecc50}</button></Modal>;
}
export function SupportRows({ tools, onTool }: {
    tools: SupportTool[];
    onTool: (id: SupportToolId) => void;
}) { return <div className="support-tool-list">{tools.map(tool => <button key={tool.id} onClick={() => onTool(tool.id)}><span className="support-tool-icon"><Icon name={tool.icon} size={27}/></span><span><strong>{tool.title}</strong><small>{tool.detail}</small></span><Icon name="chevron" size={19}/></button>)}</div>; }
const LIVING_SERVICE_IDS = new Set<SupportToolId>([
    'places',
    'healthcare',
    'live-help',
    'benefits',
    'equipment-service',
    'digital-help',
    'home-connect',
    'participation',
]);

const TOOL_GROUPS: Array<{ title: string; ids: SupportToolId[] }> = [
    { title: '视觉与显示辅助', ids: ['vision', 'magnifier', 'color', 'needs'] },
    { title: '沟通与应急表达', ids: ['help', 'communication', 'gestures'] },
    { title: '日程、步骤与学习', ids: ['steps', 'reminders', 'life', 'learning'] },
];

export function SupportHub({ modules, onChoose, onTool, onBack, all, setAll, onOpenLiving }: {
    modules: ModuleId[];
    onToggle: (id: ModuleId) => void;
    onChoose: () => void;
    onTool: (id: SupportToolId) => void;
    onBack: () => void;
    saved: boolean;
    all: boolean;
    setAll: (all: boolean) => void;
    onOpenLiving?: () => void;
}) {
    const personalTools = supportTools.filter(tool => !LIVING_SERVICE_IDS.has(tool.id));
    const recTools = recommendedTools(modules).filter(tool => !LIVING_SERVICE_IDS.has(tool.id));
    const visibleRec = recTools.length ? recTools : personalTools.slice(0, 4);

    return (
        <section className="screen support-hub">
            <PageHeader
                title="辅助工具"
                subtitle="随身即用的视觉、听觉、言语沟通与日常节奏工具（出行与办事已归入「出行与生活」）"
                onBack={onBack}
            />
            <button className="text-action" onClick={onChoose}>{copyDictionary.c069ac0e2b91bfeb3}</button>
            <div className="support-tabs" role="group" aria-label={copyDictionary.ceed7e234873410a6}>
                <button aria-pressed={!all} onClick={() => setAll(false)}>按我的需求推荐</button>
                <button aria-pressed={all} onClick={() => setAll(true)}>全部随身工具（{personalTools.length}）</button>
            </div>
            {all ? (
                TOOL_GROUPS.map(group => {
                    const groupTools = group.ids
                        .map(id => personalTools.find(t => t.id === id))
                        .filter((t): t is SupportTool => Boolean(t));
                    return (
                        <div key={group.title}>
                            <h2 className="hub-section-head">{group.title}</h2>
                            <SupportRows tools={groupTools} onTool={onTool} />
                        </div>
                    );
                })
            ) : (
                <SupportRows tools={visibleRec} onTool={onTool} />
            )}
            {onOpenLiving && (
                <div className="hub-cross-banner">
                    <span>要查高铁/航班、3D 试配、看病或找无障碍设施？</span>
                    <button type="button" className="haw-inline-link" onClick={onOpenLiving}>前往「出行与生活」→</button>
                </div>
            )}
            <p className="support-storage-note">{copyDictionary.c00342fabbec1b592}</p>
        </section>
    );
}
