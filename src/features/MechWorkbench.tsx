import { copyDictionary } from "../app/copyDictionary.ts";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon } from '../components/Icons';
import { AppMark, Modal } from '../components/UI';
import { HomeCover } from '../components/HomeCover';
import type { AppSettings, ModuleId } from '../app/types';
import type { VisualEdition } from '../app/visualEdition';
import { workbenchGroups, workbenchItems, type WorkbenchItem, type WorkbenchTarget } from '../app/workbench';
import { triggerMechanicalDetentHaptic } from '../app/harmonyBridge';
import type { WorkbenchTelemetry } from './Workbench';
import '../mech-workbench.css';

export interface MechLaunchOrigin {
    label: string;
    subtitle: string;
    angleDeg: number;
    originX: number;
    originY: number;
}

interface MechWorkbenchProps {
    onAction: (target: WorkbenchTarget, launch?: MechLaunchOrigin) => void;
    modules: ModuleId[];
    settings: AppSettings;
    encouragement?: ReactNode;
    telemetry?: WorkbenchTelemetry;
    onSeatWidthChange?: (value: number) => void;
    onHelp?: () => void;
    onNeeds?: () => void;
    visualEdition?: VisualEdition;
    onToggleEdition?: () => void;
    onAgentStudio?: (launch?: MechLaunchOrigin) => void;
    agentBadge?: { alertCount: number; synced: boolean };
}

interface StarLayout {
    constellationName: string;
    shortTitle: string;
    coords: ReadonlyArray<{ x: number; y: number; primary?: boolean }>;
    edges: ReadonlyArray<readonly [number, number]>;
}

const MICRO_TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const OUTER_GEAR_TEETH = Array.from({ length: 36 }, (_, i) => i * 10);
const INNER_GEAR_TEETH = Array.from({ length: 18 }, (_, i) => i * 20);

/* All star coordinates lie strictly within the circular instrument face (radius <= 31%) */
const CONSTELLATIONS: Record<string, StarLayout> = {
    'equipment-travel': {
        constellationName: '菱翼星阵',
        shortTitle: '辅具出行',
        coords: [
            { x: 50, y: 22, primary: true },
            { x: 24, y: 50 },
            { x: 76, y: 50 },
            { x: 50, y: 76 },
        ],
        edges: [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3]],
    },
    'reading-communication': {
        constellationName: '北斗星弧',
        shortTitle: '阅读沟通',
        coords: [
            { x: 27, y: 31, primary: true },
            { x: 52, y: 21 },
            { x: 75, y: 36 },
            { x: 73, y: 65 },
            { x: 48, y: 77 },
            { x: 25, y: 60 },
        ],
        edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]],
    },
    'daily-health': {
        constellationName: '仙后星轨',
        shortTitle: '生活健康',
        coords: [
            { x: 26, y: 32, primary: true },
            { x: 35, y: 71 },
            { x: 52, y: 25 },
            { x: 68, y: 70 },
            { x: 76, y: 35 },
        ],
        edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
    },
    'affairs-participation': {
        constellationName: '天秤方阵',
        shortTitle: '办事参与',
        coords: [
            { x: 30, y: 30, primary: true },
            { x: 70, y: 30 },
            { x: 31, y: 69 },
            { x: 70, y: 69 },
        ],
        edges: [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3]],
    },
    'map-help': {
        constellationName: '信标三角',
        shortTitle: '地图求助',
        coords: [
            { x: 28, y: 66 },
            { x: 50, y: 23, primary: true },
            { x: 72, y: 66 },
        ],
        edges: [[1, 0], [1, 2], [0, 2]],
    },
    'personal-settings': {
        constellationName: '北冕星环',
        shortTitle: '我的设置',
        coords: [
            { x: 50, y: 21, primary: true },
            { x: 23, y: 42 },
            { x: 77, y: 42 },
            { x: 33, y: 73 },
            { x: 67, y: 73 },
        ],
        edges: [[1, 0], [0, 2], [1, 3], [3, 4], [4, 2]],
    },
};

function shortestAngle(current: number, target: number) {
    const mod = ((current % 360) + 360) % 360;
    let delta = target - mod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return current + delta;
}

export function MechWorkbench({
    onAction,
    modules,
    settings,
    telemetry,
    onSeatWidthChange,
    onHelp,
    onNeeds,
    onToggleEdition,
    onAgentStudio,
    agentBadge,
}: MechWorkbenchProps) {
    const descriptionId = useId();
    const stageRef = useRef<HTMLDivElement>(null);
    const [activeChannel, setActiveChannel] = useState(0);
    const [needleAngle, setNeedleAngle] = useState(0);
    const [viewMode, setViewMode] = useState<'dial' | 'constellation'>('dial');
    const [scrubbing, setScrubbing] = useState(false);
    const [tilt, setTilt] = useState({ x: 16, y: 0 });
    const [focusedStar, setFocusedStar] = useState<WorkbenchItem | null>(null);
    const [indexDrawerOpen, setIndexDrawerOpen] = useState(false);

    const isLarge = Boolean(settings.largeText || settings.elderMode);
    const allowTilt = !settings.reducedMotion && !settings.elderMode;

    const selectChannel = (nextIndex: number, openConstellation = false) => {
        const normalized = ((nextIndex % workbenchGroups.length) + workbenchGroups.length) % workbenchGroups.length;
        setActiveChannel(normalized);
        setNeedleAngle(current => shortestAngle(current, normalized * 60));
        setFocusedStar(null);
        triggerMechanicalDetentHaptic(openConstellation ? 'medium' : 'light');
        if (openConstellation) {
            setViewMode('constellation');
        }
    };

    const launchTarget = (
        target: WorkbenchTarget,
        label: string,
        subtitle: string,
        event?: MouseEvent<HTMLElement>,
    ) => {
        const rect = event?.currentTarget.getBoundingClientRect();
        const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        const originY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
        onAction(target, {
            label,
            subtitle,
            angleDeg: (((activeChannel * 60) % 360) + 360) % 360,
            originX,
            originY,
        });
    };

    const pointerAngleOnDial = (event: PointerEvent<HTMLDivElement>) => {
        const el = stageRef.current;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const deg = (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI + 90;
        return ((deg % 360) + 360) % 360;
    };

    const handleDialDown = (event: PointerEvent<HTMLDivElement>) => {
        if (viewMode === 'constellation') return;
        if ((event.target as HTMLElement).closest('button')) return;
        const deg = pointerAngleOnDial(event);
        if (deg === null) return;
        setScrubbing(true);
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setNeedleAngle(current => shortestAngle(current, deg));
        const idx = Math.round(deg / 60) % workbenchGroups.length;
        if (idx !== activeChannel) {
            setActiveChannel(idx);
            setFocusedStar(null);
        }
    };

    const handleDialMove = (event: PointerEvent<HTMLDivElement>) => {
        if (scrubbing && viewMode === 'dial') {
            const deg = pointerAngleOnDial(event);
            if (deg !== null) {
                setNeedleAngle(current => shortestAngle(current, deg));
                const idx = Math.round(deg / 60) % workbenchGroups.length;
                if (idx !== activeChannel) {
                    setActiveChannel(idx);
                    setFocusedStar(null);
                }
            }
            return;
        }
        if (!allowTilt) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        const baseX = viewMode === 'constellation' ? 6 : 16;
        setTilt({ x: baseX - ny * 11, y: nx * 13 });
    };

    const handleDialUp = () => {
        if (!scrubbing) return;
        setScrubbing(false);
        selectChannel(activeChannel, false);
    };

    const handleDialLeave = () => {
        if (scrubbing) {
            setScrubbing(false);
            selectChannel(activeChannel, false);
        }
        setTilt({ x: viewMode === 'constellation' ? 6 : 16, y: 0 });
    };

    const handleDialKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            selectChannel(activeChannel + 1, viewMode === 'constellation');
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            selectChannel(activeChannel - 1, viewMode === 'constellation');
        } else if (event.key === 'Escape' && viewMode === 'constellation') {
            event.preventDefault();
            setViewMode('dial');
        }
    };

    const activeGroup = workbenchGroups[activeChannel] ?? workbenchGroups[0];
    const layout = CONSTELLATIONS[activeGroup.id] ?? CONSTELLATIONS['equipment-travel'];
    const primaryIdx = Math.max(0, layout.coords.findIndex(c => c.primary));
    const currentStar = focusedStar && activeGroup.items.some(i => i.id === focusedStar.id)
        ? focusedStar
        : (activeGroup.items[primaryIdx] ?? activeGroup.items[0]);

    const displayDeg = String((((activeChannel * 60) % 360) + 360) % 360).padStart(3, '0');
    const seatWidth = telemetry?.seatWidth ?? 42;
    const travelActionCount = telemetry?.travelActionCount ?? 0;

    return (
        <section
            className="screen workbench-screen mech-monolith"
            aria-label={copyDictionary.cf9e02d3c13aaa72c}
            aria-describedby={descriptionId}
            data-mode={viewMode}
            data-large-text={isLarge}
        >
            <p id={descriptionId} className="sr-only">
                {copyDictionary.c3f4ebc4aad9793b6}
                {modules.length}
                {copyDictionary.c85fd5b143dc5c320}
            </p>

            {/* 工作台风景背景 */}
            <div className="mech-ambient-backdrop" aria-hidden="true">
                <HomeCover />
            </div>

            {/* ================= 顶部悬浮极简仪控条 ================= */}
            <header className="mech-hud-top">
                <div className="workbench-brand">
                    <AppMark />
                    <div className="mech-hud-title">
                        <h1>{copyDictionary.c4ec7c5b9618b5554}</h1>
                        <span>{displayDeg}° · {activeGroup.title}</span>
                    </div>
                </div>
                <div className="mech-hud-actions">
                    {onToggleEdition && (
                        <button
                            type="button"
                            className="mech-hud-btn is-gold"
                            aria-label="切换回已保留的纯净原生版"
                            onClick={onToggleEdition}
                        >
                            纯净版
                        </button>
                    )}
                    <button
                        type="button"
                        className="mech-hud-btn is-urgent"
                        aria-label="打开大字求助沟通卡"
                        onClick={() => (onHelp ? onHelp() : launchTarget('help', '大字求助沟通卡', '现场亮屏沟通'))}
                    >
                        求助
                    </button>
                    <button
                        type="button"
                        className="mech-hud-btn"
                        aria-label="显示与无障碍调节"
                        onClick={() => (onNeeds ? onNeeds() : onAction('needs'))}
                    >
                        显示
                    </button>
                </div>
            </header>

            {/* ================= 唯一主体：全景黑金 3D 机械星盘大仪表 ================= */}
            <div className="mech-hero-stage">
                {/* 仪表顶部状态指示（总控态显示星区名，星座态提供一键收拢返回总盘） */}
                <div className="mech-stage-caption">
                    {viewMode === 'constellation' ? (
                        <button
                            type="button"
                            className="mech-return-pill"
                            onClick={() => setViewMode('dial')}
                        >
                            <Icon name="back" size={15} strokeWidth={2.2} />
                            <span>返回总星盘</span>
                        </button>
                    ) : (
                        <span className="mech-stage-kicker">
                            第 0{activeChannel + 1} 星区 · {layout.constellationName}
                        </span>
                    )}
                    <div className="mech-stage-step">
                        <button
                            type="button"
                            className="mech-step-btn"
                            aria-label="上一星区"
                            onClick={() => selectChannel(activeChannel - 1, viewMode === 'constellation')}
                        >
                            ‹
                        </button>
                        <span className="mech-deg-badge">{displayDeg}°</span>
                        <button
                            type="button"
                            className="mech-step-btn"
                            aria-label="下一星区"
                            onClick={() => selectChannel(activeChannel + 1, viewMode === 'constellation')}
                        >
                            ›
                        </button>
                    </div>
                </div>

                {/* 单一巨幅 3D 仪表 + 盘内原生星座展开（同一块表盘，零外部拼接分区！） */}
                <div
                    className={`mech-orb-chamber${scrubbing ? ' is-scrubbing' : ''}`}
                    tabIndex={0}
                    role="group"
                    aria-label="主控 3D 黑金机械星盘仪表，点选星区展开星座，点选星位直接转场进入"
                    onPointerDown={handleDialDown}
                    onPointerMove={handleDialMove}
                    onPointerUp={handleDialUp}
                    onPointerCancel={handleDialUp}
                    onPointerLeave={handleDialLeave}
                    onKeyDown={handleDialKeyDown}
                >
                    <div
                        ref={stageRef}
                        className={`mech-orb-3d${viewMode === 'constellation' ? ' is-constellation' : ''}`}
                        style={{
                            '--tilt-x': `${viewMode === 'constellation' ? Math.min(tilt.x, 8) : tilt.x}deg`,
                            '--tilt-y': `${viewMode === 'constellation' ? tilt.y * 0.45 : tilt.y}deg`,
                        } as CSSProperties}
                    >
                        {/* Z=-26px 厚重精铣钛黑机身底座 + 香槟金倒角外圈 */}
                        <div className="mech-orb-chassis" aria-hidden="true" />

                        {/* Z=-16px 36 齿逆向啮合外圈大黄铜齿轮（展开星座时同步机械旋进 45°） */}
                        <svg
                            className="mech-orb-gear-outer"
                            viewBox="0 0 360 360"
                            style={{
                                transform: `translateZ(-16px) rotateZ(${-needleAngle * 0.5 + (viewMode === 'constellation' ? 45 : 0)}deg) scale(${viewMode === 'constellation' ? 1.03 : 1})`,
                            }}
                            aria-hidden="true"
                        >
                            <circle cx="180" cy="180" r="166" fill="none" stroke="rgba(214,178,108,0.28)" strokeWidth="2" />
                            <circle cx="180" cy="180" r="154" fill="none" stroke="rgba(214,178,108,0.14)" strokeWidth="1" />
                            {OUTER_GEAR_TEETH.map(deg => {
                                const rad = (deg * Math.PI) / 180;
                                return (
                                    <line
                                        key={deg}
                                        x1={180 + Math.cos(rad) * 165}
                                        y1={180 + Math.sin(rad) * 165}
                                        x2={180 + Math.cos(rad) * 176}
                                        y2={180 + Math.sin(rad) * 176}
                                        stroke="rgba(214,178,108,0.46)"
                                        strokeWidth="4.5"
                                    />
                                );
                            })}
                        </svg>

                        {/* Z=-8px 18 齿内层顺向同步机械副齿轮 */}
                        <svg
                            className="mech-orb-gear-inner"
                            viewBox="0 0 360 360"
                            style={{
                                transform: `translateZ(-8px) rotateZ(${needleAngle * 0.75 + (viewMode === 'constellation' ? -60 : 0)}deg)`,
                            }}
                            aria-hidden="true"
                        >
                            <circle cx="180" cy="180" r="112" fill="none" stroke="rgba(214,178,108,0.16)" strokeWidth="1.2" strokeDasharray="6 5" />
                            {INNER_GEAR_TEETH.map(deg => {
                                const rad = (deg * Math.PI) / 180;
                                return (
                                    <line
                                        key={deg}
                                        x1={180 + Math.cos(rad) * 107}
                                        y1={180 + Math.sin(rad) * 107}
                                        x2={180 + Math.cos(rad) * 115}
                                        y2={180 + Math.sin(rad) * 115}
                                        stroke="rgba(214,178,108,0.28)"
                                        strokeWidth="2.5"
                                    />
                                );
                            })}
                        </svg>

                        {/* Z=-4px 太阳纹机雕黑金盘面 + 扇形雷达金光 */}
                        <div className="mech-orb-face" aria-hidden="true">
                            <div
                                className="mech-orb-beam"
                                style={{ transform: `rotate(${needleAngle}deg)` }}
                            />
                        </div>

                        {/* Z=+2px 72 刻度精密游标环与星轨十字线 */}
                        <svg className="mech-orb-ticks" viewBox="0 0 360 360" aria-hidden="true">
                            <circle cx="180" cy="180" r="146" fill="none" stroke="rgba(214,178,108,0.34)" strokeWidth="1.2" />
                            <circle cx="180" cy="180" r="76" fill="none" stroke="rgba(214,178,108,0.18)" strokeWidth="1" />
                            <line x1="34" y1="180" x2="326" y2="180" stroke="rgba(214,178,108,0.08)" strokeWidth="1" />
                            <line x1="180" y1="34" x2="180" y2="326" stroke="rgba(214,178,108,0.08)" strokeWidth="1" />
                            {MICRO_TICKS.map(deg => {
                                const major = deg % 60 === 0;
                                const mid = deg % 30 === 0 && !major;
                                const rad = ((deg - 90) * Math.PI) / 180;
                                const rOuter = 145;
                                const rInner = major ? 131 : mid ? 137 : 140.5;
                                return (
                                    <line
                                        key={deg}
                                        x1={180 + Math.cos(rad) * rInner}
                                        y1={180 + Math.sin(rad) * rInner}
                                        x2={180 + Math.cos(rad) * rOuter}
                                        y2={180 + Math.sin(rad) * rOuter}
                                        stroke={major ? '#f2d89d' : mid ? 'rgba(214,178,108,0.52)' : 'rgba(214,178,108,0.22)'}
                                        strokeWidth={major ? 2.2 : 1}
                                    />
                                );
                            })}
                        </svg>

                        {/* ====== 图层 A：总控表盘态（6 枚大星区直接围绕 3D 仪表 + 立体剑形指针 + 中央陀飞轮核心） ====== */}
                        <div className="mech-dial-layer" aria-hidden={viewMode !== 'dial'}>
                            {/* 立体指针投影 */}
                            <div
                                className="mech-orb-needle-shadow"
                                style={{ transform: `translateZ(6px) translateY(9px) rotateZ(${needleAngle}deg)` }}
                                aria-hidden="true"
                            />
                            {/* 双棱精抛香槟金立体剑形指针 */}
                            <div
                                className="mech-orb-needle"
                                style={{ transform: `translateZ(20px) rotateZ(${needleAngle}deg)` }}
                                aria-hidden="true"
                            >
                                <svg width="56" height="256" viewBox="0 0 56 256" fill="none">
                                    <polygon points="28,22 20,128 28,128" fill="#faf0d2" />
                                    <polygon points="28,22 36,128 28,128" fill="#9f7835" />
                                    <polygon points="28,174 23,128 28,128" fill="#525a6a" />
                                    <polygon points="28,174 33,128 28,128" fill="#2a2f3a" />
                                    <circle cx="28" cy="40" r="2.8" fill="#090b0f" />
                                </svg>
                            </div>

                            {/* 6 个大星区方位按钮（带纯中文名称，点一下即展开对应星座！） */}
                            <div className="mech-orb-sectors">
                                {workbenchGroups.map((group, idx) => {
                                    const rad = ((idx * 60 - 90) * Math.PI) / 180;
                                    const xPct = 50 + Math.cos(rad) * 38.5;
                                    const yPct = 50 + Math.sin(rad) * 38.5;
                                    const isCurrent = idx === activeChannel;
                                    const info = CONSTELLATIONS[group.id];
                                    return (
                                        <button
                                            key={group.id}
                                            type="button"
                                            tabIndex={viewMode === 'dial' ? 0 : -1}
                                            className={`mech-orb-sector${isCurrent ? ' active' : ''}`}
                                            style={{ left: `${xPct}%`, top: `${yPct}%` }}
                                            aria-label={`展开第 ${idx + 1} 星区：${group.title}（${group.items.length} 项）`}
                                            onMouseEnter={() => {
                                                if (!scrubbing) selectChannel(idx, false);
                                            }}
                                            onClick={() => selectChannel(idx, true)}
                                        >
                                            <span className="mech-orb-num">0{idx + 1}</span>
                                            <span className="mech-orb-name">{info?.shortTitle ?? group.title}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 中央陀飞轮核心按钮：一键展开当前所指星区的星座 */}
                            <button
                                type="button"
                                tabIndex={viewMode === 'dial' ? 0 : -1}
                                className="mech-orb-core"
                                aria-label={`展开${activeGroup.title}星座（${activeGroup.items.length} 项功能）`}
                                onClick={() => setViewMode('constellation')}
                            >
                                <span className="mech-core-idx">0{activeChannel + 1}</span>
                                <strong>{activeGroup.title}</strong>
                                <small>点按展开 {activeGroup.items.length} 星</small>
                            </button>
                        </div>

                        {/* ====== 图层 B：星座展开态（直接在这块大表盘内部由中心绽放出星座星图！） ====== */}
                        <div
                            key={activeGroup.id}
                            className="mech-constellation-layer"
                            aria-hidden={viewMode !== 'constellation'}
                        >
                            {/* 盘内金色星轨连线 */}
                            <svg className="mech-orb-constellation-svg" viewBox="0 0 100 100" aria-hidden="true">
                                {viewMode === 'constellation' && layout.edges.map(([a, b], edgeIdx) => {
                                    const pa = layout.coords[a];
                                    const pb = layout.coords[b];
                                    if (!pa || !pb) return null;
                                    return (
                                        <line
                                            key={`${a}-${b}`}
                                            className="mech-orb-edge"
                                            style={{ '--edge-delay': `${edgeIdx * 50}ms` } as CSSProperties}
                                            x1={pa.x}
                                            y1={pa.y}
                                            x2={pb.x}
                                            y2={pb.y}
                                        />
                                    );
                                })}
                            </svg>

                            {/* 外环 6 枚微缩星区切点（展开态下可直接在外圈一键切到另一座星座！） */}
                            <div className="mech-perimeter-dots" aria-label="外圈快速切换星区">
                                {workbenchGroups.map((group, idx) => {
                                    const rad = ((idx * 60 - 90) * Math.PI) / 180;
                                    const xPct = 50 + Math.cos(rad) * 46.8;
                                    const yPct = 50 + Math.sin(rad) * 46.8;
                                    const isCurrent = idx === activeChannel;
                                    return (
                                        <button
                                            key={group.id}
                                            type="button"
                                            tabIndex={viewMode === 'constellation' ? 0 : -1}
                                            className={`mech-peri-dot${isCurrent ? ' active' : ''}`}
                                            style={{ left: `${xPct}%`, top: `${yPct}%` }}
                                            aria-label={`切换至${group.title}`}
                                            aria-pressed={isCurrent}
                                            onClick={() => selectChannel(idx, true)}
                                        >
                                            {idx + 1}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 盘内星位节点：从圆心机械绽放，点任意一颗即触发星门转场进入页面 */}
                            {activeGroup.items.map((item, idx) => {
                                const pos = layout.coords[idx] ?? { x: 50, y: 50 };
                                const isUrgent = item.target === 'help' || item.target === 'live-help';
                                const isLocked = currentStar?.id === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        tabIndex={viewMode === 'constellation' ? 0 : -1}
                                        className={`mech-orb-star${pos.primary ? ' is-primary' : ''}${isUrgent ? ' is-urgent' : ''}${isLocked ? ' is-locked' : ''}`}
                                        style={{
                                            left: `${pos.x}%`,
                                            top: `${pos.y}%`,
                                            '--from-x': `${50 - pos.x}%`,
                                            '--from-y': `${50 - pos.y}%`,
                                            '--star-delay': `${idx * 48}ms`,
                                        } as CSSProperties}
                                        data-workbench-target={item.target}
                                        aria-label={`${item.label}：${item.description}`}
                                        onMouseEnter={() => setFocusedStar(item)}
                                        onFocus={() => setFocusedStar(item)}
                                        onClick={event => launchTarget(item.target, item.label, item.description, event)}
                                    >
                                        <span className="mech-orb-star-shell" aria-hidden="true">
                                            <span className="mech-orb-star-ring" />
                                            <span className="mech-orb-star-core">
                                                <Icon name={item.icon} size={pos.primary ? 19 : 17} strokeWidth={1.9} focusable="false" />
                                            </span>
                                        </span>
                                        <span className="mech-orb-star-tag">{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Z=+32px 蓝宝石曲镜微光 */}
                        <div className="mech-orb-crystal" aria-hidden="true" />
                    </div>
                </div>

                {/* ================= 仪表下方唯一极简悬浮读数线（零堆砌卡片！） ================= */}
                <div className="mech-footer-dock">
                    {viewMode === 'constellation' && currentStar ? (
                        <div className="mech-focus-line">
                            <div className="mech-focus-copy">
                                <strong>{currentStar.label}</strong>
                                <span>{currentStar.description}</span>
                            </div>
                            <button
                                type="button"
                                className="mech-go-btn"
                                onClick={event => launchTarget(currentStar.target, currentStar.label, currentStar.description, event)}
                            >
                                进入
                                <Icon name="chevron" size={14} strokeWidth={2.2} />
                            </button>
                        </div>
                    ) : (
                        <div className="mech-hint-line">
                            <span>转动或点选星区，在盘面内展开星座</span>
                            <button
                                type="button"
                                className="mech-go-btn"
                                onClick={() => setViewMode('constellation')}
                            >
                                展开{layout.shortTitle}
                            </button>
                        </div>
                    )}

                    {/* 单行细线仪表遥测与华为云多智能体协同中枢入口 */}
                    <div className="mech-meta-bar">
                        {onAgentStudio && (
                            <>
                                <button
                                    type="button"
                                    className="mech-meta-link is-gold"
                                    data-agent-studio-trigger="true"
                                    onClick={event => {
                                        const rect = event.currentTarget.getBoundingClientRect();
                                        onAgentStudio({
                                            label: '华为云 5-Agent 协同中枢',
                                            subtitle: 'AgentArts 编排 · 自研 MCP · RDS/Redis',
                                            angleDeg: Number(displayDeg),
                                            originX: rect.left + rect.width / 2,
                                            originY: rect.top + rect.height / 2,
                                        });
                                    }}
                                >
                                    {agentBadge?.alertCount
                                        ? `5-Agent 预警 (${agentBadge.alertCount})`
                                        : agentBadge?.synced
                                            ? '5-Agent 已联动'
                                            : '5-Agent 协同'}
                                </button>
                                <i aria-hidden="true" />
                            </>
                        )}
                        <button
                            type="button"
                            className="mech-meta-link"
                            onClick={event => launchTarget('fitting', '三维量身试配', `预设座宽 ${seatWidth} cm`, event)}
                        >
                            座宽 <b>{seatWidth}cm</b>
                        </button>
                        <i aria-hidden="true" />
                        <button
                            type="button"
                            className="mech-meta-link"
                            onClick={event => launchTarget('travel', '出行查询', `当前准备 ${travelActionCount} 项`, event)}
                        >
                            出行 <b>{travelActionCount}</b>
                        </button>
                        <i aria-hidden="true" />
                        <button
                            type="button"
                            className="mech-meta-link"
                            onClick={() => setIndexDrawerOpen(true)}
                        >
                            全清单 ({workbenchItems.length})
                        </button>
                    </div>
                </div>
            </div>

            {/* ================= 全部 27 项无障碍清单抽屉（按需呼出，绝不占主界面） ================= */}
            {indexDrawerOpen && (
                <Modal title={`全部功能索引（${workbenchItems.length} 项）`} onClose={() => setIndexDrawerOpen(false)}>
                    {onSeatWidthChange && (
                        <label className="mech-drawer-slider">
                            <span>
                                快捷预设座宽（联动三维试配）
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

                    <div className="mech-drawer-groups">
                        {workbenchGroups.map((group, idx) => (
                            <section key={group.id} className="mech-drawer-section">
                                <h3>0{idx + 1} · {group.title}</h3>
                                <div className="mech-drawer-list">
                                    {group.items.map(item => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className="mech-drawer-row"
                                            onClick={event => {
                                                setIndexDrawerOpen(false);
                                                launchTarget(item.target, item.label, item.description, event);
                                            }}
                                        >
                                            <Icon name={item.icon} size={18} strokeWidth={1.9} />
                                            <span>
                                                <strong>{item.label}</strong>
                                                <small>{item.description}</small>
                                            </span>
                                            <Icon name="chevron" size={15} strokeWidth={2} />
                                        </button>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>


                    <button
                        type="button"
                        className="button button-ghost"
                        onClick={event => {
                            setIndexDrawerOpen(false);
                            launchTarget('about', copyDictionary.c0ed77920b1cd8737, copyDictionary.cee5eb5a598931a07, event);
                        }}
                    >
                        {copyDictionary.c0ed77920b1cd8737}
                    </button>
                </Modal>
            )}
        </section>
    );
}
