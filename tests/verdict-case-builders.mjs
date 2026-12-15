const dimensions = (lengthCm, widthCm, heightCm, weightKg) => ({ lengthCm, widthCm, heightCm, weightKg });
const result = (eligibility, assessment, confidence, l2) => ({ eligibility, assessment, confidence, l2 });
export const ordinary = result('allowed', 'conditions-met', 'high', true);
export const restriction = result('restricted', 'not-met', 'high', true);
export const conditional = result('conditional', 'assistance-required', 'medium', true);
export const missing = result('unknown', 'information-needed', 'low', false);

function make(caseId, mode, type, spec, basis, expectInjected, options = {}) {
    const { context, ...rest } = options;
    return {
        caseId, basis, input: { mode, type, spec, context: { carrier: mode === 'plane' ? 'airchina' : 'unspecified', ...context } },
        expectInjected, expectReal: { l2: false, onlyL3: true }, ...rest,
    };
}
export const rail = (id, mode, type, dims, expected, options) =>
    make(id, mode, type, { ...dimensions(...dims), batteryType: 'none' }, 'rail-domestic', expected, options);
export const manual = (id, dims, folded, options) =>
    make(id, 'plane', 'manual-wheelchair', { ...dimensions(...dims), folded, batteryType: 'none' }, 'airchina-assistance',
        result('conditional', 'assistance-required', 'high', true), options);
export const power = (id, type, batteryCount, batteryWh, above, options) =>
    make(id, 'plane', type, { ...dimensions(108, 64, 92, 31), folded: 'no', batteryType: 'lithium', removable: 'yes', batteryCount, batteryWh },
        'airchina-battery', result(above ? 'restricted' : 'conditional', above ? 'not-met' : 'assistance-required', 'medium', true), options);
export const measurement = (id, mode, type, dims, setup, expectMeasurement, options = {}) =>
    make(id, mode, type, { ...dimensions(...dims), batteryType: 'none' }, 'L1', missing,
        { ...options, ...setup, expectMeasurement });
