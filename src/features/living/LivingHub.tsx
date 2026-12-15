import { copyDictionary } from "../../app/copyDictionary.ts";
import { PageHeader } from '../../components/UI';
import { Icon, type IconName } from '../../components/Icons';
import { livingEntries, livingScenes, sceneSteps, type SceneId, type ServiceToolId, type SceneStep } from '../../app/livingCatalog';
import { learningResources } from '../../app/learningCatalog';
function LivingOptionIcon({ name }: {
    name: IconName;
}) {
    const warm = ['hospital', 'briefcase', 'documents', 'digital-form'].includes(name);
    return <span className="living-option-icon" data-tone={warm ? 'warm' : 'sage'} aria-hidden="true"><Icon name={name} size={28} strokeWidth={1.7} focusable="false"/></span>;
}
export function SceneChoices({ onScene }: {
    onScene: (id: SceneId) => void;
}) { return <div className="living-scene-grid">{livingScenes.map(scene => <button key={scene.id} onClick={() => onScene(scene.id)}><LivingOptionIcon name={scene.icon}/><span><strong>{scene.title}</strong><small>{scene.detail}</small></span><Icon name="chevron" size={17}/></button>)}</div>; }
export function LivingHub({
    onBack,
    onScene,
    onTool,
    onTravel,
    onFitting,
    onProduct,
    onReservation,
    onFamily,
    onOpenSupport,
}: {
    onBack: () => void;
    onScene: (id: SceneId) => void;
    onTool: (id: ServiceToolId) => void;
    onTravel?: () => void;
    onFitting?: () => void;
    onProduct?: () => void;
    onReservation?: () => void;
    onFamily?: () => void;
    onOpenSupport?: () => void;
}) {
    const coreEntries = [
        onTravel && { id: 'travel', title: '无障碍出行查询', detail: '高铁 / 航班 / 地铁清单，内置 5-Agent 安全裁判', icon: 'train' as IconName, run: onTravel },
        onFitting && { id: 'fitting', title: '三维量身试配', detail: '3D 预览座宽与空间取证 Agent 门宽校验', icon: 'cube' as IconName, run: onFitting },
        onProduct && { id: 'shop', title: '辅具选购审核', detail: '比对商家、说明书与实测参数冲突', icon: 'cart' as IconName, run: onProduct },
        onReservation && { id: 'reservation', title: '重点旅客预约卡', detail: '生成 12306 / 航司沟通话术，融合 Agent 提示', icon: 'list' as IconName, run: onReservation },
        onFamily && { id: 'family', title: '家人实时看护', detail: '本人授权后向家人同步体征、外设与清单进度', icon: 'heart' as IconName, run: onFamily },
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));

    return (
        <section className="screen living-hub">
            <PageHeader title="出行与生活" subtitle="去哪出行、配什么辅具、去医院办事与家人看护都在这里" onBack={onBack} />
            {coreEntries.length > 0 && (
                <>
                    <h2 className="hub-section-head">出行、辅具与看护</h2>
                    <div className="hub-core-grid">
                        {coreEntries.map(item => (
                            <button key={item.id} type="button" className="hub-core-card" onClick={item.run}>
                                <span className="hub-core-icon" aria-hidden="true">
                                    <Icon name={item.icon} size={20} strokeWidth={1.9} />
                                </span>
                                <span>
                                    <strong>{item.title}</strong>
                                    <small>{item.detail}</small>
                                </span>
                            </button>
                        ))}
                    </div>
                </>
            )}
            <h2 className="hub-section-head">常见生活场景向导</h2>
            <SceneChoices onScene={onScene} />
            <h2 className="hub-section-head">{copyDictionary.cb083642d012e87d5}</h2>
            <div className="living-entry-list">
                {livingEntries.map(item => (
                    <button key={item.id} onClick={() => onTool(item.id)}>
                        <LivingOptionIcon name={item.icon} />
                        <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                        <Icon name="chevron" size={17} />
                    </button>
                ))}
            </div>
            {onOpenSupport && (
                <div className="hub-cross-banner">
                    <span>需要放大镜、拍照读字、手势或大字求助卡？</span>
                    <button type="button" className="haw-inline-link" onClick={onOpenSupport}>前往「辅助工具」→</button>
                </div>
            )}
            <aside className="living-channel-note"><h2>{copyDictionary.cbabf1cf2f4e27492}</h2><p>{copyDictionary.c3471ad49740b8b9a}</p></aside>
        </section>
    );
}
export function ScenePage({ scene, checked, onChecked, onAction, onBack, saved }: {
    scene: SceneId;
    checked: string[];
    onChecked: (ids: string[]) => void;
    onAction: (action: SceneStep['action']) => void;
    onBack: () => void;
    saved: boolean;
}) {
    const meta = livingScenes.find(s => s.id === scene)!;
    return <section className="screen living-scene-page"><PageHeader title={meta.title} subtitle={copyDictionary.cf18f741a3b93f2a9} onBack={onBack}/>
      {scene==='work'&&<section className="living-intro"><h2>{copyDictionary.learningTitle}</h2><p>{copyDictionary.learningPreview}</p><ul>{learningResources.filter(r=>['cdlvi','smartedu','cdpee'].includes(r.id)).map(r=><li key={r.id}><button onClick={()=>onAction('learning')}>{r.name}</button><p>{r.scope}</p></li>)}</ul><button onClick={()=>onAction('learning')}>{copyDictionary.learningViewAll}</button></section>}
      <p>{copyDictionary.c0e0e8f0ec14471c6}</p>{sceneSteps[scene].map((step, i) => <article key={step.id} className="living-scene-step"><span className="living-step-number">{i + 1}</span><div><h2>{step.title}</h2><p>{step.detail}</p><button onClick={() => onAction(step.action)}>{step.button}</button><label className="switch-line"><input type="checkbox" aria-label={copyDictionary.c205f07e7a6aa7f4f + "：" + step.title} checked={checked.includes(step.id)} onChange={e => onChecked(e.target.checked ? [...checked, step.id] : checked.filter(id => id !== step.id))}/>{copyDictionary.c205f07e7a6aa7f4f}</label></div></article>)}<p className="support-storage-note">{saved ? copyDictionary.cce48c7b201800260 : copyDictionary.c0e3dab45ce588140}</p><button onClick={() => onChecked([])}>{copyDictionary.clearSceneChecks}</button></section>;
}
