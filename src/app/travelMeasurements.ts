import type { TravelContext, TravelDeviceSpecs } from './types';

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

// The caller supplies confirmed device values, never a policy threshold.
export function travelMeasurements(spec: TravelDeviceSpecs, context: TravelContext, ampHours?: number, volts?: number) {
    const { lengthCm, widthCm, heightCm, weightKg } = spec;
    const { doorWidthCm, availableWeightKg } = context;
    const round = (value: number) => Number(value.toPrecision(12));
    return {
        door: positive(doorWidthCm) && positive(widthCm) ? round(doorWidthCm - widthCm) : undefined,
        sum: positive(lengthCm) && positive(widthCm) && positive(heightCm) && Number.isFinite(lengthCm + widthCm + heightCm)
            ? round(lengthCm + widthCm + heightCm) : undefined,
        weight: positive(weightKg) ? weightKg : undefined,
        weightDifference: positive(weightKg) && positive(availableWeightKg) ? round(weightKg - availableWeightKg) : undefined,
        wattHours: positive(ampHours) && positive(volts) && Number.isFinite(ampHours * volts) ? round(ampHours * volts) : undefined,
    };
}
