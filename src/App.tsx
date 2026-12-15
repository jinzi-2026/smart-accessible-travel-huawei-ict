import { MorePage } from './features/MorePage';
import { ReservationCard } from './features/ReservationCard';
import { copyDictionary } from "./app/copyDictionary.ts";
import { SceneryBackdrop, useSystemMotionPreference } from './components/SceneryBackdrop';
import { MechPortalOverlay, type PortalState } from './components/MechPortalOverlay';
import type { MechLaunchOrigin } from './features/MechWorkbench';
import { applyVisualEdition, readInitialVisualEdition, type VisualEdition } from './app/visualEdition';
import { LearningCenter } from './features/learning/LearningCenter';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PrimaryButton } from './components/UI';
import { isPages, isStudio } from './app/deployment';
import { Welcome, SelectSituation, Consent, Home } from './features/Basics';
import { TravelQuery, travelOptions } from './features/TravelQuery';
import { TravelTaskResult } from './features/travel/TravelTaskResult';
import type { TravelGapPatch } from './features/travel/TravelGapEditor';
import { buildTravelTaskPlan } from './app/travelPlan';
import { readTravelTask, writeTravelTask, clearTravelTask, clearTravelProfileStorage, scopeTravelProfile, storedDeviceSpecs, travelActionSignature, exportTravelTask, type TravelTaskSnapshot } from './app/travelTaskStorage';
import { canonicalTripKey } from './app/travelTripIdentity';
import { allTravelActions, type TravelTaskPlan } from './app/travelTaskTypes';
import { diffTravelPlans, noTravelChanges } from './app/travelPlanDiff';
import { AssistantPage } from './features/Assistant';
import { AgentOrchestraStudio } from './features/AgentOrchestraStudio';
import { useAgentKernel, type BlackboardSyncPayload } from './app/useAgentKernel';
import { FittingAgentAdvisor, TravelAgentGuard } from './components/AgentInlineAdvisor';
import { aidOptions, hasWheeledFrame } from './app/fitting';
import { HardwareStatusDock } from './components/HardwareStatusDock';
import type { HardwareDeviceSnapshot } from './app/hardwareBus';
import { HelpCard } from './features/HelpCard';
import { FittingWorkspace } from './features/FittingWorkspace';
import { FitShopping } from './features/fitting/FitShopping';
import { FeatureNav } from './components/FeatureNav';
import { BottomNav } from './components/BottomNav';
import { useFittingDraft } from './app/useFittingDraft';
import { usePageNavigation } from './app/usePageNavigation';
import { lifeMenu, type TravelStep } from './app/navigation';
import { Equipment } from './features/Equipment';
import { FeedbackDialog } from './features/Feedback';
import { LifeTools } from './features/LifeWorkspace';
import { SupportHub } from './features/SupportHub';
import { SupportToolPage } from './features/SupportToolPage';
import type { SupportToolId } from './app/supportCatalog';
import { ReminderNotice } from './features/support/Reminders';
import { LivingHub, ScenePage } from './features/living/LivingHub';
import { LivingServicesPage } from './features/living/LivingServicesPage';
import { FacilityMap } from './features/living/FacilityMap';
import { LiveHelp } from './features/living/LiveHelp';
import { livingEntries, type SceneId, type ServiceToolId } from './app/livingCatalog';
import { initialLivingServices, type LivingServicesData } from './app/livingServices';
import { PageHeader } from './components/UI';
import { Encouragement, type EncouragementContext } from './components/Encouragement';
import { OfflineWorkspace } from './features/Sharing';
import { initialPrivacy, NeedsDialog, ProfilePage } from './features/Profile';
import { AboutPage } from './features/About';
import { DisabilitySelector } from './features/DisabilitySelector';
import { normalizeDisabilityProfile, type DisabilityProfile } from './app/disabilityProfile';
import { analyzeInBrowser } from './app/browserAI';
import { assistantEvidence, packEvidence } from './app/assistantEvidence';
import { ruleCatalog, ruleDocumentsFromResponse, type RuleDocument } from './app/ruleCatalog';
import {sampleDeviceField,updateTravelSpec} from './app/travelSpecEvidence';
import { prepareService, service } from './app/service';
import { productAnalysis } from './app/mock';
import { buildTravelResults } from './app/travelRules';
import { deviceCard, initialJourney, rememberTravelSpecs } from './app/journey';
import { readSnapshot, scopeSnapshot, STORAGE_KEY, canSaveDisabilityProfile, restoreDisabilityProfile, persistDisabilityProfile, clearProfileStorage, sharesForPrivacyWithdrawal, withoutLifeAssistance, writeScopedSnapshot } from './app/storage';
import { QuickProductIntake as ProductIntake } from './features/QuickProductIntake';
import type { IntakeDraft } from './app/intake';
import { TravelCoverage } from './features/TravelCoverage';
import { ProductInsightView } from './features/ProductInsight';
import { analyzeSources } from './app/product-api';
import { initialNeeds, localAnalysis, preserveConfirmations, type ProductSource } from './app/product';
import { readText, stopReading, downloadText } from './app/accessibility';
import type { AppSettings, ChecklistItem, ConsentState, CustomTravelDevice, CustomTravelMode, Device, DeviceCard, Feedback, JourneyData, LifeData, ModuleId, PrivacyPreferences, ProductAnalysis, TravelCheckResult, TravelContext, TravelDeviceSpecs } from './app/types';
const defaultSettings = (): AppSettings => ({ elderMode: false, stepMode: false, readAloud: false, largeText: false, textOnly: false, reducedMotion: false, encouragement: true, travelSingleStep: false, travelDisplayVersion: 2 });
function load() { try {
    const portable = document.getElementById('portable-data');
    if (portable) {
        const data = readSnapshot(portable.textContent);
        return data ? { ...data, consent: 'skipped' as const } : null;
    }
    return readSnapshot(localStorage.getItem(STORAGE_KEY));
}
catch {
    return null;
} }
export default function App() {
    const [saved, setSaved] = useState(load);
    const [profileState,setProfileState] = useState(()=>restoreDisabilityProfile(saved));
    const {profile:disabilityProfile,error:profileError}=profileState;
    const setDisabilityProfile=(profile:DisabilityProfile)=>setProfileState(current=>({...current,profile}));
    const setProfileError=(error:string)=>setProfileState(current=>({...current,error}));
    const moduleForCategory = { vision: 'vision', hearing: 'hearing', speech: 'speech', physical: 'mobility', intellectual: 'cognitive', mental: 'chronic' } as const;
    const changeDisabilityProfile = (value: DisabilityProfile) => { const profile=normalizeDisabilityProfile(value);setDisabilityProfile(profile); setModules(profile.selections.map(item => moduleForCategory[item.category])); try {
        persistDisabilityProfile(profile,consent,privacy);setProfileError('');
    }
    catch {
        setProfileError(canSaveDisabilityProfile(consent,privacy)?copyDictionary.profileSaveFailed:copyDictionary.profileStartupCleanupFailed);
    } };
    const fitting = useFittingDraft();
    const [travelSaved, setTravelSaved] = useState(()=>readTravelTask({profileAllowed:canSaveDisabilityProfile(saved?.consent,saved?.privacy)}));
    const [travelChecked, setTravelChecked] = useState<Record<string, string>>(travelSaved?.checked ?? {});
    const [reservation, setReservation] = useState(false);
    const [travelPersistence, setTravelPersistence] = useState(true), [travelSaveMessage, setTravelSaveMessage] = useState(''), [travelOnline, setTravelOnline] = useState(navigator.onLine);
    useEffect(() => { const update = () => setTravelOnline(navigator.onLine); window.addEventListener('online', update); window.addEventListener('offline', update); return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); }; }, []);
    const [ruleDocuments, setRuleDocuments] = useState<RuleDocument[]>(ruleCatalog), [ruleMessage, setRuleMessage] = useState(''), [ruleLoading, setRuleLoading] = useState(false), [assistantContext, setAssistantContext] = useState<'product' | 'travel' | 'none'>('none'), [aiProgress, setAiProgress] = useState('');
    useEffect(() => { if (isPages) return; service<{
        documents: RuleDocument[];
    }>('rules').then(value => setRuleDocuments(ruleDocumentsFromResponse(value))).catch(() => setRuleMessage(copyDictionary.cf3b18ec47d1ceca2)); }, []);
    const requestVersion = useRef(0);
    const productRequest = useRef<AbortController | null>(null);
    const { page, open, openPage, back, replace, reset: resetNavigation, isCurrent } = usePageNavigation();
    const { screen } = page;
    const openTravel = (step: TravelStep = 1) => open({ screen: 'travel-input', step });
    const serviceTool = page.screen === 'living-service' ? page.tool : undefined;
    const supportTool = page.screen === 'support-tool' ? page.tool : undefined;
    const livingScene = page.screen === 'living-scene' ? page.scene : undefined;
    const [modules, setModules] = useState<ModuleId[]>(disabilityProfile.selections.map(item => moduleForCategory[item.category]));
    const [consent, setConsent] = useState<ConsentState>(saved?.consent ?? 'undecided'), [privacy, setPrivacy] = useState<PrivacyPreferences>(saved?.privacy ?? initialPrivacy);
    const profileAllowed=canSaveDisabilityProfile(consent,privacy);
    useEffect(()=>{
        if(profileAllowed)return;
        try{clearProfileStorage();clearTravelProfileStorage();setProfileError('');}
        catch{setProfileError(copyDictionary.profileStartupCleanupFailed);}
    },[profileAllowed]);
    const [devices, setDevices] = useState<Device[]>(saved?.devices ?? []), [journey, setJourney] = useState<JourneyData>(saved?.journey ?? initialJourney);
    const [settings, setSettings] = useState<AppSettings>(() => { const stored = saved?.settings, migrated = stored?.travelDisplayVersion === 2 || travelSaved?.displayVersion === 2; return { ...defaultSettings(), ...(stored ?? {}), travelSingleStep: migrated ? (travelSaved?.onlyNext ?? stored?.travelSingleStep ?? false) : false, travelDisplayVersion: 2 }; }), [customModes, setCustomModes] = useState<CustomTravelMode[]>(travelSaved?.customModes ?? saved?.customModes ?? []), [customDevices, setCustomDevices] = useState<CustomTravelDevice[]>(travelSaved?.customDevices ?? saved?.customDevices ?? []);
    const [feedback, setFeedback] = useState<Feedback[]>(saved?.feedback ?? []), [storageError, setStorageError] = useState(''), [savedAt, setSavedAt] = useState<number | null>(saved?.savedAt ?? null);
    const [help, setHelp] = useState(false), [needs, setNeeds] = useState(false), [report, setReport] = useState<string | null>(null);
    const [showAllSupportTools, setShowAllSupportTools] = useState(true);
    const [intakeDraft, setIntakeDraft] = useState<IntakeDraft | null>(null), [assistantDevice, setAssistantDevice] = useState('*');
    const [shoppingQuery, setShoppingQuery] = useState(copyDictionary.c4157eed714966bbc);
    const [product, setProduct] = useState<ProductAnalysis>(productAnalysis), [productInput, setProductInput] = useState<'link' | 'image'>('link'), [productValue, setProductValue] = useState(''), [productLoading, setProductLoading] = useState(false), [productError, setProductError] = useState('');
    const [travelMode, setTravelMode] = useState(travelSaved?.mode ?? 'rail'), [selected, setSelected] = useState<string[]>(travelSaved?.selected ?? []), [specs, setSpecs] = useState<Record<string, TravelDeviceSpecs>>(travelSaved?.specs ?? {}), [context, setContext] = useState<TravelContext>(travelSaved?.context ?? { carrier: 'unspecified' }), [results, setResults] = useState<TravelCheckResult[]>([]), [checklist, setChecklist] = useState<ChecklistItem[]>([]);
    const allDevices = useMemo(() => [...devices.map(device => journey.cards.find(card => card.id === device.id) ?? device), ...journey.cards.filter(card => !devices.some(device => device.id === card.id))], [devices, journey.cards]);
    const travelDevices = useMemo(() => [...allDevices, ...(travelSaved?.devices ?? []).filter(device => !allDevices.some(item => item.id === device.id))], [allDevices, travelSaved]);
    const chosenTravelDevices = useMemo(() => travelOptions(travelDevices, customDevices).filter(device => selected.includes(device.id)), [travelDevices, customDevices, selected]);
    const travelInputKey = canonicalTripKey({ mode: travelMode, devices: chosenTravelDevices, specs, context, disabilityProfile });
    const travelGenerationTimes = useRef(new Map<string, number>());
    const taskPlan = useMemo(() => {
        if (travelSaved && travelSaved.inputKey === travelInputKey && !navigator.onLine)
            return travelSaved.plan;
        let now = travelGenerationTimes.current.get(travelInputKey);
        if (now === undefined) {
            const restored = travelSaved && travelSaved.inputKey === travelInputKey ? Date.parse(travelSaved.plan.generatedAt) : NaN;
            now = Number.isFinite(restored) ? restored : Date.now();
            travelGenerationTimes.current.set(travelInputKey, now);
        }
        return buildTravelTaskPlan({ mode: travelMode, devices: chosenTravelDevices, specs, context, documents: ruleDocuments, now, disabilityProfile });
    }, [travelInputKey, ruleDocuments, travelSaved, chosenTravelDevices, disabilityProfile]);
    const previousTaskPlan = useRef<TravelTaskPlan | null>(travelSaved?.lastViewedPlan ?? null);
    const [lastViewedPlan, setLastViewedPlan] = useState<TravelTaskPlan | null>(travelSaved?.lastViewedPlan ?? null);
    const [travelChanges, setTravelChanges] = useState(noTravelChanges), [travelHasBaseline, setTravelHasBaseline] = useState(false), [travelCompletionUpdate, setTravelCompletionUpdate] = useState(false);
    useEffect(() => {
        if (screen !== 'travel-result')
            return;
        const previous = previousTaskPlan.current;
        if (previous && previous.id !== taskPlan.id) {
            setTravelChanges(diffTravelPlans(previous, taskPlan));
            setTravelHasBaseline(true);
        }
        else if (!previous) {
            setTravelChanges(noTravelChanges());
            setTravelHasBaseline(false);
        }
        previousTaskPlan.current = taskPlan;
        setLastViewedPlan(taskPlan);
    }, [screen, taskPlan]);
    const completeTravelGaps = (patch: TravelGapPatch) => {
        setTravelPersistence(true);
        setTravelCompletionUpdate(true);
        setSelected(patch.deviceIds);
        setSpecs(current => ({ ...current, ...patch.specs }));
        setContext(patch.context);
        if (patch.mode)
            setTravelMode(patch.mode);
    };
    const travelSnapshot: TravelTaskSnapshot = { version: 1, mode: travelMode, selected, specs, context, devices: chosenTravelDevices.map(device => ({ id:device.id,name:device.name,type:device.type,battery:device.battery,dimensions:device.dimensions,weight:device.weight,source:device.source,sample:sampleDeviceField(device) })), customModes, customDevices, plan: taskPlan, checked: travelChecked, savedAt: taskPlan.generatedAt, inputKey: travelInputKey, onlyNext: settings.travelSingleStep === true, displayVersion: 2, lastViewedPlan: lastViewedPlan ?? undefined };
    useEffect(() => {
        if (!travelPersistence || (!['travel-input', 'travel-result'].includes(screen) && !travelSaved))
            return;
        try {
            writeTravelTask(travelSnapshot,{profileAllowed});
            setTravelSaveMessage(copyDictionary.c8f2e5dfdea439d70);
        }
        catch {
            setTravelSaveMessage(copyDictionary.ca70f56ef9cf83fe3);
        }
    }, [screen, taskPlan, specs, travelChecked, travelPersistence, customModes, customDevices, settings.travelSingleStep, lastViewedPlan, profileAllowed]);
    const clearTravel = () => { try {
        clearTravelTask();
        previousTaskPlan.current = null;
        setLastViewedPlan(null);
        setTravelHasBaseline(false);
        setTravelChanges(noTravelChanges());
        setTravelCompletionUpdate(false);
        setTravelPersistence(false);
        setTravelSaved(null);
        setTravelChecked({});
        setSelected([]);
        setSpecs({});
        setContext({ carrier: 'unspecified' });
        setCustomModes([]);
        setCustomDevices([]);
        setResults([]);
        setChecklist([]);
        setTravelSaveMessage(copyDictionary.cbc96bd7a42f9133a);
        replace({ screen: 'travel-input', step: 1 });
    }
    catch {
        setTravelSaveMessage(copyDictionary.ca40bdbc1d09b2ca1);
    } };
    const evidencePack = useMemo(() => packEvidence(assistantEvidence(assistantContext === 'product' ? product : undefined, assistantContext === 'travel' ? results.filter(item => assistantDevice === '*' || item.deviceId === assistantDevice) : [])), [assistantContext, product, results, assistantDevice]);
    const assistantKey = assistantContext === 'product' ? 'product:' + product.id + ':' + product.insight?.selectedModel : assistantContext === 'travel' ? 'travel:' + assistantDevice + ':' + results.map(item => item.deviceId + item.summary + item.updatedAt).join('|') : 'none';
    const contextLabel = assistantContext === 'product' ? product.title : assistantContext === 'travel' ? assistantDevice === '*' ? copyDictionary.c901a3d0c696f685a : results.find(item => item.deviceId === assistantDevice)?.deviceName ?? copyDictionary.cc68978537cf3b65c : copyDictionary.c8c4fea9d86ac1aef;
    useEffect(() => {
        try {
            if (consent !== 'granted') {
                localStorage.removeItem(STORAGE_KEY);
                setSavedAt(null);
                return;
            }
            const snapshot = scopeSnapshot({ modules, devices, consent, settings, customModes, customDevices, journey, privacy, feedback });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
            setSavedAt(snapshot.savedAt);
            setStorageError('');
        }
        catch {
            setStorageError(copyDictionary.c33da85f4a6352535);
        }
    }, [consent, modules, devices, settings, customModes, customDevices, journey, privacy, feedback]);
    useEffect(() => {
        document.body.classList.toggle('large-text', Boolean(settings.largeText));
        document.body.classList.toggle('reduce-motion', Boolean(settings.reducedMotion));
        if (!settings.readAloud)
            stopReading();
    }, [settings]);
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        const pageHeading = document.querySelector<HTMLElement>('h1');
        if (pageHeading) {
            pageHeading.tabIndex = -1;
            pageHeading.focus();
        }
        if (settings.readAloud && screen !== 'learning') {
            const heading = document.querySelector('h1');
            if (heading)
                readText(heading.textContent ?? '', settings.elderMode ? .8 : 1);
        }
        return stopReading;
    }, [screen, supportTool, serviceTool, livingScene, settings.readAloud, settings.textOnly, settings.elderMode]);
    const updateLife = (updater: LifeData | ((current: LifeData) => LifeData)) => setJourney(current => { const life = typeof updater === 'function' ? updater(current.life) : updater; return { ...current, life, living: { ...current.living, doorCm: life.home.doorCm, elevatorDoorCm: life.home.elevatorDoorCm } }; });
    const saveCard = (input: DeviceCard) => {
        const v = input.values;
        const card: DeviceCard = { ...input, dimensions: [v.lengthCm ?? '?', v.widthCm ?? '?', v.heightCm ?? '?'].join(' × ') + ' cm', weight: v.weightKg ? v.weightKg + ' kg' : '', battery: v.batteryType === 'none' ? copyDictionary.c484d55613910eb8c : v.batteryWh ? v.batteryWh + ' Wh' : '' };
        setJourney(current => ({ ...current, cards: [...current.cards.filter(item => item.id !== card.id), card] }));
        setSpecs(current => ({ ...current, [card.id]: storedDeviceSpecs(card) }));
        if (!card.prospective)
            setDevices(current => [...current.filter(item => item.id !== card.id), card]);
        setResults([]);
        setChecklist([]);
    };
    const travelWithCard = (card: DeviceCard) => { setTravelPersistence(true); setSelected([card.id]); setSpecs(current => ({ ...current, [card.id]: storedDeviceSpecs(card) })); openTravel(); };
    const selectDevices = (ids: string[]) => { setTravelPersistence(true); setSelected(ids); setSpecs(current => ({ ...current, ...Object.fromEntries(ids.map(id => { const device = travelDevices.find(item => item.id === id); return [id, current[id] ?? (device ? storedDeviceSpecs(device) : {})]; })) })); };
    const removeDevice = async (id: string) => {
        try {
            for (const item of journey.shares.filter(item => item.serverId && item.ownerToken))
                await service('shares/' + item.serverId + '/owner', undefined, item.ownerToken, undefined, 'DELETE');
        }
        catch (error) {
            setStorageError(copyDictionary.c61eb80f6e8764b50 + (error as Error).message);
            throw error;
        }
        setTravelSaved(current => current ? { ...current, devices: current.devices.filter(device => device.id !== id) } : null);
        setDevices(current => current.filter(item => item.id !== id));
        setSelected(current => current.filter(item => item !== id));
        setSpecs(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
        setResults([]);
        setChecklist([]);
        setJourney(current => ({ ...current, cards: current.cards.filter(item => item.id !== id), life: { ...current.life, care: current.life.care.filter(item => item.deviceId !== id), emergency: { ...current.life.emergency, medicalIds: current.life.emergency.medicalIds?.filter(key => key !== id) } }, packet: null, records: [], shares: [] }));
    };
    const resetProfileMemory = (keepTrip=true) => {
        setDisabilityProfile({selections:[]});setModules([]);setSaved(null);
        const clean=scopeTravelProfile(travelSnapshot,false);
        setTravelChecked(keepTrip?clean.checked:{});setTravelSaved(current=>keepTrip&&current?scopeTravelProfile(current,false):null);
        previousTaskPlan.current=null;setLastViewedPlan(null);setTravelHasBaseline(false);setTravelChanges(noTravelChanges());
        setResults([]);setChecklist([]);if(assistantContext==='travel')setAssistantContext('none');
    };
    const eraseProfileData = (all=false) => {
        try{clearTravelProfileStorage();clearProfileStorage({all});setProfileError('');}
        catch{setProfileError(copyDictionary.profileCleanupFailed);throw Error(copyDictionary.profileCleanupFailed);}
    };
    const deleteScope = async (scope: 'profile' | 'devices' | 'life' | 'all') => {
        if (scope === 'life' || scope === 'all')
            for (const item of journey.life.helpSessions ?? []) {
                if (item.lastStatus !== 'revoked')
                    await service('help/' + item.id + '/owner', undefined, item.ownerToken, undefined, 'DELETE');
            }
        if (scope !== 'profile') {
            for (const share of journey.shares.filter(item => item.serverId && item.ownerToken)) {
                await service('shares/' + share.serverId + '/owner', undefined, share.ownerToken, undefined, 'DELETE');
            }
            if (scope === 'life' || scope === 'all')
                for (const item of feedback.filter(item => item.serverId && item.accessToken)) {
                    await service('cases/' + item.serverId, undefined, item.accessToken, undefined, 'DELETE');
                }
        }
        if (scope === 'profile' || scope === 'all')eraseProfileData(scope==='all');
        if (scope === 'devices' || scope === 'life' || scope === 'all') {
            clearTravelTask();
            previousTaskPlan.current = null;
            setLastViewedPlan(null);
            setTravelHasBaseline(false);
            setTravelChanges(noTravelChanges());
            setTravelCompletionUpdate(false);
            setTravelPersistence(false);
            setTravelSaved(null);
            setTravelChecked({});
            setContext({ carrier: 'unspecified' });
            setSelected([]);
            setSpecs({});
        }
        requestVersion.current++;
        productRequest.current?.abort();
        setProductLoading(false);
        setSaved(null);
        if (scope === 'profile' || scope === 'all') {
            resetProfileMemory(scope!=='all');fitting.clear();
            setPrivacy(current => ({ ...current, profile: false }));
        }
        if (scope === 'devices' || scope === 'all') {
            setDevices([]);
            setCustomDevices([]);
            setSelected([]);
            setSpecs({});
            setResults([]);
            setChecklist([]);
            setProduct(productAnalysis);
            setIntakeDraft(null);
            setAssistantContext('none');
            setAssistantDevice('*');
            setProductValue('');
            setJourney(current => ({ ...current, cards: [], comparisons: [], records: [], packet: null, shares: [], life: { ...current.life, care: [], emergency: { ...current.life.emergency, medicalIds: [] } } }));
            setPrivacy(current => ({ ...current, devices: false }));
        }
        if (scope === 'life' || scope === 'all') {
            setAssistantContext(product.insight ? 'product' : 'none');
            setAssistantDevice('*');
            setProduct(current => ({ ...current, insight: current.insight ? { ...current.insight, needs: initialNeeds() } : undefined }));
            const base = initialJourney();
            setJourney(current => ({ ...base, cards: current.cards, comparisons: current.comparisons.map(item => ({ ...item, insight: item.insight ? { ...item.insight, needs: initialNeeds() } : undefined })) }));
            setFeedback([]);
            setCustomModes([]);
            setChecklist([]);
            setResults([]);
            setContext({ carrier: 'unspecified' });
            setPrivacy(current => ({ ...current, life: false }));
        }
        if (scope === 'all') {
            stopReading();
            setJourney(initialJourney());
            setSettings(defaultSettings());
            setConsent('undecided');
            setPrivacy(initialPrivacy());
            resetNavigation();
            setShowAllSupportTools(false);
            setHelp(false);
            setNeeds(false);
            setReport(null);
            setProductInput('link');
            setProductError('');
            setShoppingQuery(copyDictionary.c4157eed714966bbc);
            setTravelMode('rail');
        }
    };
    const cancelProduct = () => { requestVersion.current++; productRequest.current?.abort(); setProductLoading(false); setAiProgress(''); };
    const runProduct = async (sources: ProductSource[], mode: 'ai' | 'browser' | 'local' | 'sample') => {
        productRequest.current?.abort();
        const controller = new AbortController();
        productRequest.current = controller;
        const version = ++requestVersion.current;
        setProductError('');
        setAiProgress('');
        setProductLoading(true);
        const revisingProduct = screen === 'product-result';
        const needs = revisingProduct && product.insight ? product.insight.needs : { ...initialNeeds(), doorCm: journey.life.home.doorCm, elevatorDoorCm: journey.life.home.elevatorDoorCm, liftKg: journey.living.liftKg, canFold: journey.living.canFold };
        try {
            const progress = (message: string) => { if (version === requestVersion.current)
                setAiProgress(message); };
            const result = mode === 'ai' ? await analyzeSources(sources, controller.signal, progress) : mode === 'browser' ? await analyzeInBrowser(sources, progress, controller.signal) : localAnalysis(sources, mode, needs);
            if (version === requestVersion.current) {
                const next = { ...result, id: revisingProduct ? product.id : result.id, insight: result.insight ? { ...result.insight, needs: revisingProduct || ['wheelchair', 'manual-wheelchair', 'mobility-scooter', 'walker', 'rollator'].includes(result.deviceType ?? '') ? needs : initialNeeds() } : undefined };
                setProduct(revisingProduct ? preserveConfirmations(product, next) : next);
                setAssistantContext('product');
                setAssistantDevice('*');
                if (isCurrent(page)) openPage('product-result');
                return true;
            }
        }
        catch (error) {
            if (version === requestVersion.current && (error as Error).name !== 'AbortError')
                setProductError((error as Error).message);
        }
        finally {
            if (version === requestVersion.current) {
                setProductLoading(false);
                setAiProgress('');
            }
        }
        return false;
    };
    const refreshRuleRecords = async () => {
        setRuleLoading(true);
        try { await prepareService(); setRuleDocuments(ruleDocumentsFromResponse(await service('rules'))); setRuleMessage(copyDictionary.ruleRefreshSuccess); }
        catch { setRuleMessage(copyDictionary.ruleRefreshFailed); }
        finally { setRuleLoading(false); }
    };
    const runTravel = () => { setTravelCompletionUpdate(false); setTravelPersistence(true); setResults(buildTravelResults(travelMode, chosenTravelDevices, specs, context, ruleDocuments)); setAssistantContext('travel'); setAssistantDevice('*'); openPage('travel-result'); };
    const openService = (tool: ServiceToolId) => open({ screen: 'living-service', tool });
    const openScene = (scene: SceneId) => open({ screen: 'living-scene', scene });
    const updateServices = (update: LivingServicesData | ((current: LivingServicesData) => LivingServicesData)) => updateLife(current => ({ ...current, services: typeof update === 'function' ? update(current.services ?? initialLivingServices()) : update }));
    const openSupportTool = (id: SupportToolId) => { if (id === 'learning') { openPage('learning'); return; } if (livingEntries.some(item => item.id === id)) {
        openService(id as ServiceToolId);
        return;
    } if (id === 'help') {
        setHelp(true);
        return;
    } if (id === 'needs') {
        setNeeds(true);
        return;
    } if (id === 'life') {
        open(lifeMenu);
        return;
    } open({ screen: 'support-tool', tool: id }); };
    const serviceAction = (id: SupportToolId | 'fitting' | 'shop' | 'travel') => { if (id === 'fitting')
        openPage('fitting-workspace');
    else if (id === 'shop')
        openPage('product-input');
    else if (id === 'travel') {
        openTravel();
    }
    else
        openSupportTool(id); };
    const encouragementContext: EncouragementContext | null = screen === 'home' ? 'home' : screen === 'support' ? 'support' : screen === 'living-hub' ? 'services' : screen === 'living-scene' ? 'scene' : screen === 'living-service' ? (serviceTool === 'healthcare' ? 'hospital' : 'services') : screen === 'fitting-workspace' ? 'fitting' : screen.startsWith('product') || screen === 'fit-shopping' ? 'shopping' : screen.startsWith('travel') ? 'travel' : screen === 'life-tools' || screen === 'support-tool' ? 'daily' : screen === 'assistant' ? 'assistant' : ['profile', 'devices', 'device-cards', 'offline-pack'].includes(screen) ? 'profile' : null;
    const removeCorrection = (id: string) => {
        const nextFeedback = feedback.filter(item => item.id !== id);
        if (consent === 'granted' && privacy.life) {
            writeScopedSnapshot({ modules, devices, consent, settings, customModes, customDevices, journey, privacy, feedback: nextFeedback });
        }
        setFeedback(nextFeedback);
    };
    const changePrivacy = async (value: PrivacyPreferences) => { try {
        const withdrawal = { devices: privacy.devices && !value.devices, life: !value.life };
        const affected = sharesForPrivacyWithdrawal(journey.shares, withdrawal);
        for (const item of affected) {
            if (!item.serverId) continue;
            if (!item.ownerToken) throw Error(copyDictionary.sharingRevokeFailed + ' ' + copyDictionary.managementCredentialMissing);
            try {
                const result = await service<{ deleted: boolean }>('shares/' + item.serverId + '/owner', undefined, item.ownerToken, undefined, 'DELETE');
                if (result.deleted !== true) throw Error();
            } catch {
                throw Error(copyDictionary.sharingRevokeFailed);
            }
        }
        let nextJourney = journey;
        let nextFeedback = feedback;
        if (!value.life) {
            for (const item of journey.life.helpSessions ?? []) {
                if (item.lastStatus !== 'revoked')
                    await service('help/' + item.id + '/owner', undefined, item.ownerToken, undefined, 'DELETE');
            }
            for (const item of feedback.filter(item => item.serverId && item.accessToken))
                await service('cases/' + item.serverId, undefined, item.accessToken, undefined, 'DELETE');
            nextJourney = { ...journey, shares: [], life: { ...withoutLifeAssistance(journey.life), helpSessions: (journey.life.helpSessions ?? []).map(item => ({ ...item, lastStatus: 'revoked' as const })) } };
            nextFeedback = feedback.filter(item => !item.serverId);
        } else if (withdrawal.devices) {
            nextJourney = { ...journey, shares: journey.shares.map(item => affected.includes(item) ? { ...item, revoked: true } : item) };
        }
        if(value.profile){
            if(!profileAllowed)eraseProfileData();
            try{persistDisabilityProfile(disabilityProfile,'granted',value);setProfileError('');}
            catch{setProfileError(copyDictionary.profileSaveFailed);throw Error(copyDictionary.profileSaveFailed);}
        }else{eraseProfileData();if(profileAllowed)resetProfileMemory();}
        if (consent === 'granted' && (withdrawal.devices || privacy.life && !value.life)) {
            try {
                writeScopedSnapshot({ modules, devices, consent, settings, customModes, customDevices, journey: nextJourney, privacy: value, feedback: nextFeedback });
            } catch {
                throw Error(copyDictionary.privacyCleanupFailed);
            }
        }
        if (nextJourney !== journey) setJourney(nextJourney);
        if (nextFeedback !== feedback) setFeedback(nextFeedback);
        setStorageError('');
        setPrivacy(value);
        setConsent('granted');
        return true;
    }
    catch (error) {
        setStorageError(copyDictionary.c3518f978b2155a72 + (error as Error).message);
        return false;
    } };
    const visibleStorageError=profileError||storageError;
    const systemMotionBlocked = useSystemMotionPreference();
    const [visualEdition, setVisualEdition] = useState<VisualEdition>(readInitialVisualEdition);
    useEffect(() => { applyVisualEdition(visualEdition); }, [visualEdition]);
    const toggleVisualEdition = () => setVisualEdition(current => current === 'mech' ? 'native' : 'mech');
    const [hardwareDevices, setHardwareDevices] = useState<HardwareDeviceSnapshot[]>([]);
    const agentKernel = useAgentKernel();
    const applyBlackboardSync = (payload: BlackboardSyncPayload, destination?: 'travel' | 'fitting') => {
        if (payload.mode === 'rail' || payload.mode === 'plane' || payload.mode === 'metro' || payload.mode === 'bus') {
            setTravelMode(payload.mode);
        }
        setContext(current => ({
            ...current,
            ...(payload.carrier && ['unspecified', 'airchina', 'ceair', 'csair', 'other'].includes(payload.carrier)
                ? { carrier: payload.carrier as TravelContext['carrier'] }
                : {}),
            ...(payload.from ? { from: payload.from } : {}),
            ...(payload.to ? { to: payload.to } : {}),
            ...(payload.date ? { journeyDate: payload.date } : {}),
            ...(payload.homeDoorCm ? { doorWidthCm: payload.homeDoorCm } : {}),
        }));
        if ((payload.homeDoorCm && payload.homeDoorCm > 0) || payload.signboardText) {
            updateLife(current => ({
                ...current,
                ...(payload.homeDoorCm && payload.homeDoorCm > 0
                    ? { home: { ...current.home, doorCm: payload.homeDoorCm } }
                    : {}),
                ...(payload.signboardText
                    ? {
                        emergency: {
                            ...current.emergency,
                            helpText: payload.signboardText,
                            ...(payload.to ? { location: payload.to } : {}),
                        },
                    }
                    : {}),
            }));
        }
        if (payload.seatWidthCm && payload.seatWidthCm > 0) {
            fitting.setDraft(current => ({
                ...current,
                parameters: { ...current.parameters, seatWidth: payload.seatWidthCm! },
            }));
        }
        if ((payload.batteryWh && payload.batteryWh > 0) || (payload.wheelchairWidthCm && payload.wheelchairWidthCm > 0)) {
            const targetId = chosenTravelDevices[0]?.id ?? allDevices[0]?.id ?? 'catalog-wheelchair';
            if (!selected.includes(targetId)) {
                setSelected(current => [...current, targetId]);
            }
            setSpecs(current => ({
                ...current,
                [targetId]: {
                    ...(current[targetId] ?? {}),
                    ...(payload.batteryWh && payload.batteryWh > 0 ? { batteryType: 'lithium', batteryWh: payload.batteryWh } : {}),
                    ...(payload.wheelchairWidthCm && payload.wheelchairWidthCm > 0 ? { widthCm: payload.wheelchairWidthCm } : {}),
                },
            }));
        }
        if (destination === 'travel') {
            openPage('travel-result');
        } else if (destination === 'fitting') {
            openPage('fitting-workspace');
        }
    };
    const [mechPortal, setMechPortal] = useState<PortalState | null>(null);
    const portalTimers = useRef<number[]>([]);
    useEffect(() => () => { portalTimers.current.forEach(id => window.clearTimeout(id)); }, []);
    const runWithMechPortal = (launch: MechLaunchOrigin, run: () => void) => {
        portalTimers.current.forEach(id => window.clearTimeout(id));
        portalTimers.current = [];
        if (visualEdition !== 'mech' || systemMotionBlocked || settings.reducedMotion || settings.elderMode) {
            setMechPortal(null);
            run();
            return;
        }
        setMechPortal({ phase: 'entering', ...launch });
        const t1 = window.setTimeout(() => {
            run();
            setMechPortal({ phase: 'revealing', ...launch });
        }, 250);
        const t2 = window.setTimeout(() => {
            setMechPortal(null);
        }, 560);
        portalTimers.current = [t1, t2];
    };
    const activeFamilyHealthShares = journey.shares.filter(
        item => item.serverId && item.ownerToken && !item.revoked && item.expiresAt > Date.now() && item.scopes.includes('health'),
    );
    const activeFamilyHealthKey = activeFamilyHealthShares.map(s => s.serverId).join(',');

    useEffect(() => {
        if (!activeFamilyHealthShares.length) return;
        const pushHealth = () => {
            const healthPayload = {
                devices: hardwareDevices.filter(d => d.connected),
                daily: journey.life.daily,
                emergency: {
                    caregiver: journey.life.emergency.caregiver,
                    phone: journey.life.emergency.phone,
                    helpText: journey.life.emergency.helpText,
                },
            };
            for (const share of activeFamilyHealthShares) {
                void service('shares/' + share.serverId + '/health', healthPayload, share.ownerToken).catch(() => {});
            }
        };
        pushHealth();
        const heartbeat = window.setInterval(pushHealth, 25000);
        return () => window.clearInterval(heartbeat);
    }, [activeFamilyHealthKey, hardwareDevices, journey.life.daily, journey.life.emergency.caregiver, journey.life.emergency.phone, journey.life.emergency.helpText]);

    const primaryTravelDevice = chosenTravelDevices[0];
    const primaryTravelSpecs = primaryTravelDevice ? specs[primaryTravelDevice.id] : undefined;
    const activeTravelDeviceSpecs = primaryTravelDevice
        ? {
            name: primaryTravelDevice.name,
            type: primaryTravelDevice.type,
            widthCm: primaryTravelSpecs?.widthCm,
            lengthCm: primaryTravelSpecs?.lengthCm,
            heightCm: primaryTravelSpecs?.heightCm,
            weightKg: primaryTravelSpecs?.weightKg,
            batteryType: primaryTravelSpecs?.batteryType,
            batteryWh: primaryTravelSpecs?.batteryWh,
            batteryConfirmed: Boolean(primaryTravelSpecs?.confirmed?.batteryWh),
            removable: primaryTravelSpecs?.removable,
        }
        : undefined;
    const primaryFittingAid = aidOptions.find(a => a.id === fitting.draft.aids[0]) ?? aidOptions[0];
    const fittingIsWheeled = fitting.draft.aids.some(hasWheeledFrame);

    const allowPageMotion = !systemMotionBlocked && !settings.reducedMotion && !settings.elderMode;
    const homeWorkbench = <Home directory={screen === 'more'} onMore={() => openPage('more')} onReservation={() => setReservation(true)} visualEdition={visualEdition} onToggleEdition={toggleVisualEdition} onMechLaunch={runWithMechPortal} onAgentStudio={() => openPage('agent-studio')} onOpenLiving={() => openPage('living-hub')} onOpenSupport={() => openPage('support')} agentKernel={agentKernel} selections={disabilityProfile.selections} hardwareDevices={hardwareDevices} onApplyBlackboardSync={applyBlackboardSync} modules={modules} settings={settings} encouragement={<Encouragement context='home' enabled={settings.encouragement !== false} onDismiss={() => setSettings(current => ({ ...current, encouragement: false }))}/>} telemetry={{ devicesCount: allDevices.length, comparisonsCount: journey.comparisons.length, travelMode, travelActionCount: allTravelActions(taskPlan).length, travelSelectedCount: chosenTravelDevices.length, travelLockedCount: taskPlan.completion.locked, seatWidth: fitting.draft.parameters.seatWidth, seatDepth: fitting.draft.parameters.seatDepth, seatHeight: fitting.draft.parameters.seatHeight, pose: fitting.draft.pose, homeDoorCm: journey.life.home.doorCm }} onSeatWidthChange={seatWidth => fitting.setDraft(current => ({ ...current, parameters: { ...current.parameters, seatWidth } }))} onHelp={() => setHelp(true)} onNeeds={() => setNeeds(true)} onFitting={() => openPage('fitting-workspace')} onProduct={() => openPage('product-input')} onTravel={() => openTravel()} onAssistant={() => openPage('assistant')} onProfile={() => openPage('profile')} onDevices={() => openPage('devices')} onOffline={() => openPage('offline-pack')} onChoose={() => openPage('profile')} onAbout={() => openPage('about')} onTool={openSupportTool}/>;
    const reservationMarked = travelChecked['reservation-input'] === taskPlan.id;
    return <main data-page-motion={allowPageMotion ? '' : undefined} className={`app-shell ${settings.elderMode ? 'elder-mode' : ''} ${screen === 'fitting-workspace' ? 'fit-wide-shell' : ''}`}><SceneryBackdrop/><a className="skip-content" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>{copyDictionary.c006bef4da739a57b}</a><div className="app-frame" id="main-content" tabIndex={-1}>
    {!['welcome', 'select', 'consent'].includes(screen) && <HardwareStatusDock devices={hardwareDevices} onDevicesChange={setHardwareDevices} onOpenAgentStudio={() => openPage('agent-studio')} onOpenHelp={() => setHelp(true)} onOpenFamily={() => open({ ...lifeMenu, task: 'family' })} familySyncActive={activeFamilyHealthShares.length > 0} compact={screen === 'home' && visualEdition === 'mech'}/>}
    {['fitting-workspace', 'fit-shopping', 'product-input', 'product-result', 'travel-input', 'travel-result'].includes(screen) && <FeatureNav active={screen === 'home' ? 'home' : screen === 'fitting-workspace' ? 'fitting' : screen.startsWith('travel') ? 'travel' : 'shop'} onHome={() => openPage('home')} onFitting={() => openPage('fitting-workspace')} onShop={() => openPage('product-input')} onTravel={() => openTravel()}/>}
    {isStudio && screen !== 'home' && <aside className="prototype-note" aria-label={copyDictionary.cc4d85f9c3ddebc0f}><strong>{copyDictionary.ce2bdd89ad4a0a9c8}</strong><p>{copyDictionary.c39df7b0795734442}</p></aside>}
    <ReminderNotice rows={journey.life.assistance?.reminders ?? []} onOpen={() => openSupportTool('reminders')}/>
    {(screen === 'select' || screen === 'switch-modules') && <PageHeader title={copyDictionary.c73e604f285c89e61} onBack={back}/>}
    {['select', 'switch-modules'].includes(screen) && <DisabilitySelector value={disabilityProfile} onChange={changeDisabilityProfile} devices={allDevices}/>}
    {document.getElementById('portable-data') && <p className="prototype-note">{copyDictionary.ca397d2dca2905ce7}</p>}
    {screen === 'welcome' && <Welcome onSelect={() => openPage('select')}/>}
    {(screen === 'select' || screen === 'switch-modules') && <PrimaryButton onClick={() => screen === 'switch-modules' ? back() : openPage('consent')}>{copyDictionary.c7c9691192f1b7340}</PrimaryButton>}
    {screen === 'consent' && <Consent modules={modules} privacy={privacy} setPrivacy={setPrivacy} onConsent={async () => { if(await changePrivacy(privacy))openPage('devices'); }} onSkip={() => { try{eraseProfileData();if(profileAllowed)resetProfileMemory();setConsent('skipped');setPrivacy(initialPrivacy());openPage('devices');}catch{/* The profile error remains visible. */} }} onBack={back}/>}
    {(screen === 'devices' || screen === 'device-cards') && <Equipment devices={allDevices} cards={journey.cards} onSave={saveCard} onRemove={removeDevice} onTravel={travelWithCard} onBack={back}/>}
    {screen === 'home' && homeWorkbench}
    {screen === 'more' && <MorePage onBack={back} links={[
        { label: copyDictionary.verdictMoreAgent, open: () => openPage('agent-studio') },
        { label: copyDictionary.verdictMoreType, open: () => { if (visualEdition !== 'mech') toggleVisualEdition(); openPage('home'); } },
        { label: copyDictionary.reservationTitle, open: () => setReservation(true) },
        { label: copyDictionary.verdictMoreServices, open: () => openPage('living-hub') },
        { label: copyDictionary.verdictMoreFamily, open: () => open({ ...lifeMenu, task: 'family' }) },
        { label: copyDictionary.c93f004ab9ea94276, open: () => openPage('offline-pack') },
        { label: copyDictionary.c0542b7f63404edef, open: () => openPage('devices') },
        { label: copyDictionary.cc3f46556ef6b7d3b, open: () => openPage('profile') },
        { label: copyDictionary.c0ed77920b1cd8737, open: () => openPage('about') },
        { label: copyDictionary.learningTitle, open: () => openPage('learning') },
    ]}>{homeWorkbench}</MorePage>}
    {screen === 'agent-studio' && <AgentOrchestraStudio seatWidth={fitting.draft.parameters.seatWidth} homeDoorCm={journey.life.home.doorCm} hardwareDevices={hardwareDevices} sharedKernel={agentKernel} onApplyBlackboardSync={payload => applyBlackboardSync(payload)} onOpenReservation={() => setReservation(true)} onBack={back} onOpenFitting={() => openPage('fitting-workspace')} onOpenTravel={() => openTravel()} onOpenShop={() => openPage('product-input')} onOpenHelp={() => setHelp(true)}/>}
    {screen === 'learning' && <LearningCenter life={journey.life} setLife={updateLife} modules={modules} saved={consent === 'granted' && privacy.life} onBack={back} onPrivacy={() => openPage('profile')} onTool={openSupportTool}/>}
    {screen === 'living-hub' && <LivingHub onBack={back} onScene={openScene} onTool={openService} onTravel={() => openTravel()} onFitting={() => openPage('fitting-workspace')} onProduct={() => openPage('product-input')} onReservation={() => setReservation(true)} onFamily={() => open({ ...lifeMenu, task: 'family' })} onOpenSupport={() => openPage('support')}/>}
    {page.screen === 'living-scene' && <ScenePage key={page.scene} scene={page.scene} checked={journey.life.sceneProgress?.[page.scene] ?? []} onChecked={checked => updateLife(current => ({ ...current, sceneProgress: { ...current.sceneProgress, [page.scene]: checked } }))} onAction={serviceAction} onBack={back} saved={consent === 'granted' && privacy.life}/>}
    {page.screen === 'living-service' && (page.tool === 'live-help' ? <section className="screen living-services-page support-tool-page"><PageHeader title={copyDictionary.cc1ec5e0e6d50e455} subtitle={copyDictionary.c2f6b821c4e957e12} onBack={back}/>{isPages ? <><p className="prototype-note">{copyDictionary.pagesLiveHelpUnavailable}</p><button onClick={() => setHelp(true)}>{copyDictionary.cc1ec5e0e6d50e455}</button></> : <LiveHelp records={journey.life.helpSessions ?? []} onRecordsChange={helpSessions => updateLife(current => ({ ...current, helpSessions }))}/>}</section> : <LivingServicesPage key={page.tool} tool={page.tool} data={journey.life.services ?? initialLivingServices()} onChange={updateServices} onTool={serviceAction} onBack={back} saved={consent === 'granted' && privacy.life} mapSlot={!isPages && <FacilityMap facilities={journey.life.services?.facilities ?? []} onSave={record => updateServices(current => ({ ...current, facilities: current.facilities.some(item => item.id === record.id) ? current.facilities.map(item => item.id === record.id ? { ...item, source: record.source, notes: (item.notes + copyDictionary.c576321743e7376fc).slice(0, 1500) } : item) : [...current.facilities, record] }))}/>}/>)}
    {screen === 'support' && <SupportHub all={showAllSupportTools} setAll={setShowAllSupportTools} modules={modules} onToggle={id => setModules(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])} onChoose={() => openPage('profile')} onTool={openSupportTool} onBack={back} saved={consent === 'granted' && privacy.profile} onOpenLiving={() => openPage('living-hub')}/>}
    {page.screen === 'support-tool' && <SupportToolPage key={page.tool} tool={page.tool} life={journey.life} setLife={updateLife} saved={consent === 'granted' && privacy.life} onBack={back} onPrivacy={() => openPage('profile')} onHelp={() => setHelp(true)}/>}
    {screen === 'fitting-workspace' && <FittingWorkspace draft={fitting.draft} setDraft={fitting.setDraft} saveStatus={fitting.saveStatus} onClear={fitting.clear} onBack={back} onAssistant={() => openPage('assistant')} onProfile={() => openPage('profile')} onShop={() => openPage('fit-shopping')} onTravel={() => openTravel()} agentSlot={<FittingAgentAdvisor kernel={agentKernel} seatWidthCm={fitting.draft.parameters.seatWidth} seatDepthCm={fitting.draft.parameters.seatDepth} primaryAidLabel={primaryFittingAid.label} isWheeled={fittingIsWheeled} homeDoorCm={journey.life.home.doorCm ?? 74} onDoorCmChange={doorCm => updateLife(current => ({ ...current, home: { ...current.home, doorCm } }))} selections={disabilityProfile.selections} hardwareDevices={hardwareDevices} onOpenTravel={() => openTravel()} onOpenStudio={() => openPage('agent-studio')}/>}/>}
    {screen === 'fit-shopping' && <section className="screen fitting-workspace fit-shopping-page"><PageHeader title={copyDictionary.cb1806088cde1f043} onBack={back}/><FitShopping draft={fitting.draft} setDraft={fitting.setDraft} products={[...journey.comparisons, ...(product.insight ? [product] : [])]} onFitting={() => openPage('fitting-workspace')} onAnalyze={() => openPage('product-input')}/><button onClick={() => openPage('product-input')}>{copyDictionary.cf21ff1926176baf5}</button></section>}
    {screen === 'product-input' && <div className="shopping-page"><div className="shopping-compare-entry"><button onClick={() => openPage('fit-shopping')}>{copyDictionary.cc324a08328a55110}</button><p>{copyDictionary.c8a523f61083ed3a0}</p></div><ProductIntake progress={aiProgress} draft={intakeDraft} onDraftChange={setIntakeDraft} initialQuery={shoppingQuery} initialSources={product.insight?.sources} loading={productLoading} error={productError} onAnalyze={runProduct} onCancel={cancelProduct} onBack={back}/></div>}
    {screen === 'product-result' && <ProductInsightView key={product.id} product={product} setProduct={setProduct} journey={journey} devices={allDevices} setJourney={setJourney} onSaveCard={saveCard} onAssistant={() => { setAssistantContext('product'); openPage('assistant'); }} onReport={() => setReport(copyDictionary.c5bda2ea1877f8690 + product.title)} onBack={back} onCards={() => openPage('device-cards')} onTravel={card => { saveCard(card); travelWithCard(card); }} onReanalyze={runProduct} onCancel={cancelProduct} loading={productLoading} error={productError} stepMode={settings.stepMode}/>}
    {page.screen === 'travel-input' && <TravelQuery step={page.step} onNextStep={openTravel} livePreview={<section className="travel-live-preview" aria-label={copyDictionary.c9eb4aaf4d02c32f6}><h2>{taskPlan.readiness === 'preparation' ? copyDictionary.c604dad45b34f0c19 : copyDictionary.c5b076bb5b0f3c469}</h2><p role="status">{taskPlan.summary}</p>{lastViewedPlan && lastViewedPlan.id !== taskPlan.id ? <p>{copyDictionary.c99f168789c4ad007}{diffTravelPlans(lastViewedPlan, taskPlan).added.length}{copyDictionary.c9e0ed19b1e6e61f4}{diffTravelPlans(lastViewedPlan, taskPlan).removed.length}{copyDictionary.ccc9c006f62bfa8e5}{diffTravelPlans(lastViewedPlan, taskPlan).updated.length}{copyDictionary.cc8bf29372979066b}</p> : taskPlan.completion.locked > 0 ? <p>{copyDictionary.ccf0b94941acc04d4}{taskPlan.completion.estimatedAdditional}{copyDictionary.cfe73003825b5d6ed}</p> : null}<PrimaryButton onClick={runTravel}>{copyDictionary.cfe7da57aba8f3686}</PrimaryButton><p>{travelSaveMessage}</p></section>} coverage={<TravelCoverage mode={travelMode} context={context} documents={ruleDocuments} loading={ruleLoading} message={ruleMessage} onRefresh={async () => { setRuleLoading(true); try {
        await prepareService();
        const data = await service<{
            documents: RuleDocument[];
        }>('rules');
        setRuleDocuments(ruleDocumentsFromResponse(data));
        setRuleMessage(copyDictionary.ruleRefreshSuccess);
    }
    catch {
        setRuleMessage(copyDictionary.ruleRefreshFailed);
    }
    finally {
        setRuleLoading(false);
    } }}/>} mode={travelMode} setMode={setTravelMode} devices={travelDevices} customModes={customModes} setCustomModes={setCustomModes} customDevices={customDevices} setCustomDevices={setCustomDevices} selected={selected} setSelected={selectDevices} specs={specs} setSpecs={setSpecs} context={context} setContext={setContext} stepMode={settings.stepMode} loading={false} onRemember={(device, value) => saveCard(rememberTravelSpecs(journey.cards.find(card => card.id === device.id) ?? deviceCard(device), value))} onStart={runTravel} onBack={back}/>}
    {screen === 'travel-result' && <TravelTaskResult agentSlot={<TravelAgentGuard kernel={agentKernel} mode={travelMode} carrier={context.carrier} from={context.from} to={context.to} date={context.journeyDate} homeDoorCm={journey.life.home.doorCm} seatWidthCm={fitting.draft.parameters.seatWidth} selections={disabilityProfile.selections} hardwareDevices={hardwareDevices} deviceSpecs={activeTravelDeviceSpecs} onSyncArtifacts={payload => applyBlackboardSync(payload)} onOpenStudio={() => openPage('agent-studio')}/>} onReservation={() => setReservation(true)} ruleDocuments={ruleDocuments} legacySpecs={travelSaved?.needsSpecReview} coverage={<TravelCoverage mode={travelMode} context={context} documents={ruleDocuments} loading={ruleLoading} message={ruleMessage} onRefresh={refreshRuleRecords}/>} plan={taskPlan} checked={travelChecked} onToggle={action => setTravelChecked(current => ({ ...current, [action.id]: current[action.id] === travelActionSignature(action, taskPlan) ? '' : travelActionSignature(action, taskPlan) }))} devices={chosenTravelDevices} specs={specs} onSpecChange={(id, field, value) => { setTravelCompletionUpdate(true); setTravelPersistence(true); setSpecs(current => ({ ...current, [id]: updateTravelSpec(current[id],field,value) })); }} storageMessage={travelSaveMessage} online={travelOnline} onBack={back} onEdit={() => openTravel()} onChooseDevice={() => openTravel(2)} changes={travelChanges} hasBaseline={travelHasBaseline} completionUpdate={travelCompletionUpdate} availableDevices={travelOptions(travelDevices, customDevices)} context={context} onCompleteGaps={completeTravelGaps} onlyNext={settings.travelSingleStep === true} onOnlyNextChange={value => setSettings(current => ({ ...current, travelSingleStep: value, travelDisplayVersion: 2 }))} onExport={() => downloadText(JSON.stringify(exportTravelTask(travelSnapshot), null, 2), copyDictionary.c04cc49dca6e24d76, 'application/json')} onClear={clearTravel} onHelp={() => setHelp(true)} onReport={() => setReport(copyDictionary.cfd277b9fe1ae7043 + taskPlan.route.from + '→' + taskPlan.route.to)} onAssistant={() => { setResults(buildTravelResults(travelMode, chosenTravelDevices, specs, context, ruleDocuments).map(result => ({ ...result, summary: taskPlan.summary, nextSteps: allTravelActions(taskPlan).map(action => action.title + '：' + action.detail) }))); setAssistantContext('travel'); openPage('assistant'); }}/>}
    {screen === 'assistant' && <AssistantPage onOpenStudio={() => openPage('agent-studio')} onAskAgentKernel={async question => {
        const res = await agentKernel.run({
            triggerSource: 'assistant',
            prompt: question,
            mode: travelMode,
            carrier: context.carrier,
            from: context.from || undefined,
            to: context.to || undefined,
            date: context.journeyDate || undefined,
            homeDoorCm: journey.life.home.doorCm,
            seatWidthCm: fitting.draft.parameters.seatWidth,
            selections: disabilityProfile.selections.length ? disabilityProfile.selections : undefined,
            hardwareDevices: hardwareDevices.filter(d => d.connected),
            deviceSpecs: activeTravelDeviceSpecs,
        });
        if (!res) return null;
        if (res.actionableArtifacts.appSyncPayload) {
            applyBlackboardSync(res.actionableArtifacts.appSyncPayload);
        }
        return {
            answer: res.executiveSummary,
            alerts: res.actionableArtifacts.blockedAlerts.map(a => `${a.reason} —— ${a.action}`),
            synced: Boolean(res.actionableArtifacts.appSyncPayload),
        };
    }} onProduct={query => { setShoppingQuery(query); openPage('product-input'); }} readAloud={settings.readAloud} preferBrowser={product.insight?.engine === 'webllm'} evidence={evidencePack.items} contextKey={assistantKey} contextLabel={contextLabel} omitted={evidencePack.omitted} evidenceTotal={evidencePack.total} requiresNarrowing={evidencePack.requiresNarrowing} contextControls={<section className="task-panel"><label>{copyDictionary.cfd6fb66978a90c0e}<select value={assistantContext} onChange={e => { setAssistantContext(e.target.value as typeof assistantContext); setAssistantDevice('*'); }}><option value="none">{copyDictionary.c7e2b699176c3f30a}</option>{product.insight && <option value="product">{copyDictionary.cd76bd260f588f7be}{product.title}</option>}{results.length > 0 && <option value="travel">{copyDictionary.ce00dda94f63f0330}</option>}</select></label>{assistantContext === 'travel' && results.length > 1 && <label>{copyDictionary.c0ab94185e5877cbb}<select value={assistantDevice} onChange={e => setAssistantDevice(e.target.value)}><option value="*">{evidencePack.requiresNarrowing ? copyDictionary.c0e8a6e4a4fd1d650 : copyDictionary.assistantAllDevices}</option>{results.map(item => <option key={item.deviceId} value={item.deviceId}>{item.deviceName}</option>)}</select></label>}</section>} onBack={back} onTravel={slots => { if (slots.mode)
        setTravelMode(slots.mode); const option = travelOptions(allDevices, customDevices).find(item => slots.device && item.name.includes(slots.device)); selectDevices(option ? [option.id] : []); openTravel(); }}/>}
    {screen === 'profile' && <ProfilePage disabilityEditor={<DisabilitySelector value={disabilityProfile} onChange={changeDisabilityProfile} devices={allDevices}/>} onRemoveCorrection={removeCorrection} onImportManagement={(cases, shares) => { setFeedback(current => [...current, ...cases.filter(item => !current.some(row => row.serverId === item.serverId))]); setJourney(current => ({ ...current, shares: [...current.shares, ...shares.filter(item => !current.shares.some(row => row.serverId === item.serverId))] })); }} modules={modules} devices={allDevices} journey={journey} consent={consent} privacy={privacy} settings={settings} feedback={feedback} storageError={visibleStorageError} savedAt={savedAt} onBack={back} onModules={() => openPage('switch-modules')} onDevices={() => openPage('device-cards')} onCards={() => openPage('device-cards')} onLife={() => open(lifeMenu)} onOffline={() => openPage('offline-pack')} onNeeds={() => setNeeds(true)} onAbout={() => openPage('about')} onPrivacy={async value=>{await changePrivacy(value);}} onDelete={deleteScope}/>}
    {screen === 'about' && <AboutPage onBack={back}/>}
    {isPages && screen === 'about' && <aside className="prototype-note"><strong>{copyDictionary.pagesHeader}</strong><p>{copyDictionary.pagesHomeNotice}</p></aside>}
    {page.screen === 'life-tools' && <LifeTools task={page.task} dailyTool={page.tool} onTask={task => open({ ...lifeMenu, task })} onDailyTool={tool => open({ ...lifeMenu, tool })} saved={consent === 'granted' && privacy.life} onPrivacy={() => openPage('profile')} life={journey.life} setLife={updateLife} journey={journey} setJourney={setJourney} devices={allDevices} hardwareDevices={hardwareDevices} onBack={back} onHelp={() => setHelp(true)} onOffline={() => openPage('offline-pack')}/>}
    {screen === 'offline-pack' && <OfflineWorkspace journey={journey} devices={allDevices} onBack={back}/>}
    {encouragementContext && screen !== 'home' && <div className="page-encouragement"><Encouragement key={screen + ':' + supportTool + ':' + serviceTool} context={encouragementContext} enabled={settings.encouragement !== false} onDismiss={() => setSettings(current => ({ ...current, encouragement: false }))}/></div>}
    {productLoading && aiProgress && screen === 'product-result' && <p className="operation-status" role="status">{aiProgress}</p>}
    {(screen === 'home' || screen === 'living-hub' || screen === 'support' || screen === 'profile') && <BottomNav active={screen} onNavigate={openPage}/>}
    {visibleStorageError && screen !== 'profile' && <p className="storage-error" role="alert">{visibleStorageError}</p>}
  </div>
    {help && <HelpCard life={journey.life} setLife={updateLife} devices={allDevices} onClose={() => setHelp(false)} onSpeakSis={agentKernel.speakSis} onGenerateAgentSignboard={async () => {
        const res = await agentKernel.run({
            triggerSource: 'help-card',
            prompt: `请根据我当前行程与外设状态生成清晰、高对比的现场大字求助语（${context.from || '出发地'} 到 ${context.to || '目的地'}）。`,
            mode: travelMode,
            carrier: context.carrier,
            from: context.from || undefined,
            to: context.to || undefined,
            date: context.journeyDate || undefined,
            homeDoorCm: journey.life.home.doorCm,
            seatWidthCm: fitting.draft.parameters.seatWidth,
            selections: disabilityProfile.selections.length ? disabilityProfile.selections : undefined,
            hardwareDevices: hardwareDevices.filter(d => d.connected),
            deviceSpecs: activeTravelDeviceSpecs,
        });
        return res?.actionableArtifacts.signboardText ?? null;
    }}/>}
    {reservation && <ReservationCard agentBrief={agentKernel.lastRun?.actionableArtifacts.reservationBrief} plan={taskPlan} marked={reservationMarked} onClose={() => setReservation(false)} onEdit={() => { setReservation(false); openTravel(); }} onMark={() => {
        const checked = { ...travelChecked };
        if (reservationMarked) delete checked['reservation-input'];
        else checked['reservation-input'] = taskPlan.id;
        try { writeTravelTask({ ...travelSnapshot, checked }, { profileAllowed }); }
        catch { return false; }
        setTravelChecked(checked);
        return true;
    }}/>}
    {needs && <NeedsDialog settings={settings} setSettings={setSettings} onClose={() => setNeeds(false)}/>}
    {report && <FeedbackDialog subject={report} onSave={item => setFeedback(current => [...current, item])} onClose={() => setReport(null)}/>}
    <MechPortalOverlay portal={mechPortal} />
  </main>;
}
