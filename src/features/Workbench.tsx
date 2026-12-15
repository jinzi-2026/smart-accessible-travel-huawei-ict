import { copyDictionary } from "../app/copyDictionary.ts";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../components/Icons';
import { AppMark } from '../components/UI';
import { HomeCover } from '../components/HomeCover';
import type { AppSettings, ModuleId } from '../app/types';
import { workbenchGroups, workbenchItems, type WorkbenchGroup, type WorkbenchTarget } from '../app/workbench';
import '../workbench.css';

export interface WorkbenchTelemetry {
    devicesCount: number;
    comparisonsCount: number;
    travelMode: string;
    travelActionCount: number;
    travelSelectedCount: number;
    travelLockedCount: number;
    seatWidth: number;
    seatDepth: number;
    seatHeight: number;
    pose: 'auto' | 'seated' | 'standing';
    homeDoorCm?: string | number;
}

interface WorkbenchProps {
    directory?: boolean;
    onAction: (target: WorkbenchTarget) => void;
    modules: ModuleId[];
    settings: AppSettings;
    encouragement?: ReactNode;
    telemetry?: WorkbenchTelemetry;
    onSeatWidthChange?: (value: number) => void;
    onHelp?: () => void;
    onNeeds?: () => void;
    onToggleEdition?: () => void;
    onAgentStudio?: () => void;
}


function toneForTarget(target: WorkbenchTarget): 'brand' | 'urgent' | 'neutral' {
    if (target === 'help' || target === 'live-help') return 'urgent';
    if (target === 'fitting' || target === 'travel') return 'brand';
    return 'neutral';
}

function ToolList({
    group,
    onAction,
}: {
    group: WorkbenchGroup;
    onAction: (target: WorkbenchTarget) => void;
}) {
    return (
        <ul className="nm-list-card" aria-labelledby={'workbench-group-' + group.id}>
            {group.items.map(item => (
                <li key={item.id}>
                    <button
                        type="button"
                        className="nm-list-row"
                        data-group={group.id}
                        data-tone={toneForTarget(item.target)}
                        data-workbench-target={item.target}
                        aria-label={item.label}
                        aria-describedby={'workbench-description-' + item.id}
                        onClick={() => onAction(item.target)}
                    >
                        <span className="nm-row-icon" aria-hidden="true">
                            <Icon name={item.icon} size={19} strokeWidth={1.85} focusable="false" />
                        </span>
                        <span className="nm-row-copy">
                            <strong>{item.label}</strong>
                            <span id={'workbench-description-' + item.id}>{item.description}</span>
                        </span>
                        <span className="nm-row-arrow" aria-hidden="true">
                            <Icon name="chevron" size={16} strokeWidth={2} />
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

export function Workbench({
    directory,
    onAction,
    modules,
    settings,
    encouragement,
    telemetry,
    onSeatWidthChange,
    onHelp,
    onNeeds,
    onToggleEdition,
    onAgentStudio,
}: WorkbenchProps) {
    const descriptionId = useId();
    const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const [activeChannel, setActiveChannel] = useState(0);
    const [showAllChannels, setShowAllChannels] = useState(false);

    const isLarge = Boolean(settings.largeText || settings.elderMode);

    const selectChannel = (nextIndex: number, moveFocus = false) => {
        const normalized = ((nextIndex % workbenchGroups.length) + workbenchGroups.length) % workbenchGroups.length;
        setActiveChannel(normalized);
        if (moveFocus) {
            tabRefs.current[normalized]?.focus();
        }
    };

    const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            selectChannel(idx + 1, true);
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            selectChannel(idx - 1, true);
        } else if (event.key === 'Home') {
            event.preventDefault();
            selectChannel(0, true);
        } else if (event.key === 'End') {
            event.preventDefault();
            selectChannel(workbenchGroups.length - 1, true);
        }
    };

    const activeGroup = workbenchGroups[activeChannel] ?? workbenchGroups[0];
    const seatWidth = telemetry?.seatWidth ?? 42;
    const devicesCount = telemetry?.devicesCount ?? 0;
    const travelActionCount = telemetry?.travelActionCount ?? 0;
    const travelLockedCount = telemetry?.travelLockedCount ?? 0;

    return (
        <section
            className={directory ? 'workbench-screen' : 'screen workbench-screen'}
            aria-label={copyDictionary.cf9e02d3c13aaa72c}
            aria-describedby={descriptionId}
            data-large-text={isLarge}
        >
            <p id={descriptionId} className="sr-only">
                {copyDictionary.c3f4ebc4aad9793b6}
                {modules.length}
                {copyDictionary.c85fd5b143dc5c320}
            </p>

            {!directory && <>
            {/* ================= 极简原生顶栏 ================= */}
            <header className="nm-top-bar">
                <div className="workbench-brand">
                    <AppMark />
                    <strong className="nm-brand-title">{copyDictionary.c4ec7c5b9618b5554}</strong>
                </div>
                <div className="nm-top-actions">
                    {onToggleEdition && (
                        <button
                            type="button"
                            className="nm-display-btn is-edition"
                            aria-label="切换到黑金机械星盘版界面"
                            onClick={onToggleEdition}
                        >
                            <span>黑金版</span>
                        </button>
                    )}
                    <button
                        type="button"
                        className="nm-display-btn"
                        onClick={() => (onNeeds ? onNeeds() : onAction('needs'))}
                    >
                        <span>显示</span>
                    </button>
                </div>
            </header>

            {/* ================= 简洁实景卡片 + 清晰状态条（零压字、零悬浮杂饰） ================= */}
            <section className="nm-overview-card" aria-label="工作台概览与当前记录">
                <HomeCover />

                <div className="nm-overview-head">
                    <div>
                        <h1>{copyDictionary.cf9e02d3c13aaa72c}</h1>
                        <p>{copyDictionary.c8323ab3d6e326e53}</p>
                    </div>
                    <span className="nm-offline-tag">本地可用</span>
                </div>

                <div className="nm-stats-strip" role="group" aria-label="我的记录状态">
                    <button type="button" className="nm-stat-cell" onClick={() => onAction('choose-needs')}>
                        <small>已选需求</small>
                        <strong>{modules.length} 项</strong>
                    </button>
                    <button type="button" className="nm-stat-cell" onClick={() => onAction('devices')}>
                        <small>已存辅具</small>
                        <strong>{devicesCount} 台</strong>
                    </button>
                    <button type="button" className="nm-stat-cell" onClick={() => onAction('travel')}>
                        <small>出行准备</small>
                        <strong className={travelLockedCount > 0 ? 'is-brand' : undefined}>{travelActionCount} 项</strong>
                    </button>
                </div>
            </section>

            {/* ================= 常用直达（Transit 实色主条 + NHS/鸿蒙简洁三联条） ================= */}
            <section className="nm-quick-block" aria-label="常用直达功能">
                <button
                    type="button"
                    className="nm-primary-bar"
                    onClick={() => onAction('fitting')}
                >
                    <span className="nm-primary-icon" aria-hidden="true">
                        <Icon name="cube" size={22} strokeWidth={2} />
                    </span>
                    <span className="nm-primary-copy">
                        <strong>三维量身试配</strong>
                        <small>预设座宽 {seatWidth} cm · 直观查看适配</small>
                    </span>
                    <span className="nm-primary-arrow" aria-hidden="true">
                        <Icon name="chevron" size={18} strokeWidth={2.2} />
                    </span>
                </button>

                <div className="nm-quick-strip">
                    <button type="button" className="nm-quick-cell" onClick={() => onAction('travel')}>
                        <span className="nm-quick-icon is-brand" aria-hidden="true">
                            <Icon name="train" size={20} strokeWidth={1.9} />
                        </span>
                        <span className="nm-quick-copy">
                            <strong>出行查询</strong>
                            <small>高铁航班清单</small>
                        </span>
                    </button>

                    <button type="button" className="nm-quick-cell" onClick={() => onAction('shop')}>
                        <span className="nm-quick-icon" aria-hidden="true">
                            <Icon name="cart" size={20} strokeWidth={1.9} />
                        </span>
                        <span className="nm-quick-copy">
                            <strong>买辅具</strong>
                            <small>AI 拆解参数</small>
                        </span>
                    </button>

                    <button
                        type="button"
                        className="nm-quick-cell"
                        onClick={() => (onHelp ? onHelp() : onAction('help'))}
                    >
                        <span className="nm-quick-icon is-urgent" aria-hidden="true">
                            <Icon name="heart" size={20} strokeWidth={1.9} />
                        </span>
                        <span className="nm-quick-copy">
                            <strong>大字求助</strong>
                            <small>现场亮屏沟通</small>
                        </span>
                    </button>
                </div>

                {onAgentStudio && (
                    <button
                        type="button"
                        className="nm-list-row nm-agent-entry"
                        data-agent-studio-trigger="true"
                        onClick={onAgentStudio}
                    >
                        <span className="nm-row-icon" aria-hidden="true">
                            <Icon name="spark" size={18} strokeWidth={1.9} />
                        </span>
                        <span className="nm-row-copy">
                            <strong>华为云 · 5-Agent 协同中枢</strong>
                            <span>AgentArts 智能体编排 · 自研 MCP · RDS/Redis 审计</span>
                        </span>
                        <span className="nm-row-arrow" aria-hidden="true">
                            <Icon name="chevron" size={16} strokeWidth={2} />
                        </span>
                    </button>
                )}
            </section>

            </>}
            {/* ================= 原生横向分类条 + 纯白内缩分割线列表（零套娃、零九宫格） ================= */}
            <section className="nm-catalog-section" aria-label="按分类浏览全部功能">
                <div className="nm-section-bar">
                    <h2 id={'workbench-group-' + activeGroup.id}>{activeGroup.title}</h2>
                    <button
                        type="button"
                        className="nm-expand-link"
                        aria-expanded={showAllChannels}
                        onClick={() => setShowAllChannels(current => !current)}
                    >
                        {showAllChannels ? '只看当前分类' : `全部 ${workbenchItems.length} 项`}
                    </button>
                </div>

                <div className="nm-tabs" role="tablist" aria-label="六个功能分类">
                    {workbenchGroups.map((group, idx) => {
                        const isActive = idx === activeChannel;
                        return (
                            <button
                                key={group.id}
                                ref={el => { tabRefs.current[idx] = el; }}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                tabIndex={isActive ? 0 : -1}
                                className={`nm-tab${isActive ? ' active' : ''}`}
                                onClick={() => selectChannel(idx)}
                                onKeyDown={event => handleTabKeyDown(event, idx)}
                            >
                                {group.title}
                            </button>
                        );
                    })}
                </div>

                {activeChannel === 0 && onSeatWidthChange && (
                    <label className="nm-seat-row">
                        <span className="nm-seat-head">
                            <span>快捷调节预设座宽</span>
                            <strong>{seatWidth} cm</strong>
                        </span>
                        <input
                            type="range"
                            min={30}
                            max={60}
                            step={1}
                            value={seatWidth}
                            onChange={event => onSeatWidthChange(Number(event.target.value))}
                        />
                    </label>
                )}

                <ToolList group={activeGroup} onAction={onAction} />
            </section>

            {showAllChannels && (
                <div className="nm-all-groups" aria-label="全部其余功能分类">
                    {workbenchGroups.map((group, idx) => {
                        if (idx === activeChannel) return null;
                        return (
                            <section key={group.id} className="nm-extra-section">
                                <div className="nm-extra-head">
                                    <h2 id={'workbench-group-' + group.id}>{group.title}</h2>
                                    <small>{group.items.length} 项</small>
                                </div>
                                <ToolList group={group} onAction={onAction} />
                            </section>
                        );
                    })}
                </div>
            )}

            {encouragement && <div className="workbench-encouragement">{encouragement}</div>}

            {!directory && <button type="button" className="workbench-about-link" onClick={() => onAction('about')}>
                <div>
                    <strong>{copyDictionary.c0ed77920b1cd8737}</strong>
                    <span>{copyDictionary.cee5eb5a598931a07}</span>
                </div>
                <Icon name="chevron" size={16} strokeWidth={2} />
            </button>}
        </section>
    );
}
