import { rail, manual, power, measurement, ordinary, restriction, conditional, missing } from './verdict-case-builders.mjs';

export const holdout = [
    rail('H01', 'rail', 'cane', [104, 18, 8, 1.2], ordinary),
    rail('H02', 'rail', 'walking-stick', [118, 12, 0.1, 1.1], restriction),
    rail('H03', 'rail', 'crutches', [93, 25, 12, 20.01], restriction),
    rail('H04', 'rail', 'manual-wheelchair', [115, 64, 91, 23], conditional),
    rail('H05', 'train', 'orthosis', [103, 30, 28, 8], restriction),
    rail('H06', 'train', 'crutches', [113, 24, 21, 2.5], ordinary),
    rail('H07', 'rail', 'cane', [85, null, null, null], missing),
    manual('H08', [93, 34, 78, 11], 'yes'),
    manual('H09', [104, 32, 79, 13], 'yes'),
    manual('H10', [120, 71, 104, 22], 'no'),
    power('H11', 'wheelchair', 1, 298.5, false),
    power('H12', 'mobility-scooter', 1, 301.5, true),
    power('H13', 'wheelchair', 2, 159.5, false),
    power('H14', 'mobility-scooter', 2, 160.5, true),
    power('H15', 'wheelchair', 2, 154, false, { context: { journeyDate: '2026-12-04' }, expectInjected: missing }),
    manual('H16', [100, 31, 87, 14], 'yes', { context: { carrier: 'other' }, expectInjected: missing }),
    measurement('H17', 'ferry', 'manual-wheelchair', [102, 61, 89, 19], { context: { doorWidthCm: 63 } }, { door: 2 }),
    measurement('H18', 'coach', 'walker', [68, 47, 86, 6.5], {}, { sum: 201, weight: 6.5 }),
    measurement('H19', 'bus', 'cane', [90, 11, 6, 1.3], {}, { weight: 1.3 }),
    measurement('H20', 'ride-hailing', 'mobility-scooter', [107, 61, 92, 30], { ampHours: 9.5, volts: 24 }, { wattHours: 228 }),
].map(item => ({ ...item, dataset: 'holdout' }));
