// Framingham 10-year CVD risk, ported from FraminghamCalculator.js.

export type Sex = 'male' | 'female';
export type RiskLevel = 'Low' | 'Moderate' | 'High';

export interface PatientInput {
  age: number;
  sex: Sex;
  bpTreated: boolean;
  systolicBp: number;
  totalCholesterol: number; // mmol/L
  hdl: number; // mmol/L
  smoker: boolean;
  diabetic: boolean;
}

export interface RiskResult {
  totalPoints: number;
  riskPercent: string; // e.g. "12.0", "<1", ">30"
  heartAge: string; // e.g. "45", "<30", ">80"
  level: RiskLevel;
}

// [male, female], index 0 = score of -3
const CVD_RISK_TABLE: [string, string][] = [
  ['<1', '<1'], ['1.1', '<1'], ['1.4', '1.0'], ['1.6', '1.2'], ['1.9', '1.5'], ['2.3', '1.7'],
  ['2.8', '2.0'], ['3.3', '2.3'], ['3.9', '2.8'], ['4.7', '3.3'], ['5.6', '3.9'], ['6.7', '4.5'],
  ['7.9', '5.3'], ['9.4', '6.3'], ['11.2', '7.3'], ['13.3', '8.6'], ['15.6', '10.0'], ['18.4', '11.7'],
  ['21.6', '13.7'], ['25.3', '15.9'], ['29.4', '18.5'], ['>30', '21.5'], ['>30', '24.8'],
  ['>30', '27.5'], ['>30', '>30'],
];

// [male, female], index 0 = score of -1
const HEART_AGE_TABLE: [string, string][] = [
  ['<30', '<30'], ['30', '<30'], ['32', '31'], ['34', '34'], ['36', '36'], ['38', '39'], ['40', '42'],
  ['42', '45'], ['45', '48'], ['48', '51'], ['51', '55'], ['54', '59'], ['57', '64'], ['60', '68'],
  ['64', '73'], ['68', '79'], ['72', '>80'], ['76', '>80'], ['>80', '>80'],
];

const bySex = <T>(sex: Sex, male: T, female: T): T => (sex === 'male' ? male : female);

const ageScore = (age: number, sex: Sex): number =>
  age <= 34 ? 0
  : age <= 39 ? 2
  : age <= 44 ? bySex(sex, 5, 4)
  : age <= 49 ? bySex(sex, 7, 5)
  : age <= 54 ? bySex(sex, 8, 7)
  : age <= 59 ? bySex(sex, 10, 8)
  : age <= 64 ? bySex(sex, 11, 9)
  : age <= 69 ? bySex(sex, 13, 10)
  : age <= 74 ? bySex(sex, 14, 11)
  : bySex(sex, 15, 12);

const cholesterolScore = (chol: number, sex: Sex): number =>
  chol < 4.1 ? 0
  : chol < 5.2 ? 1
  : chol < 6.2 ? bySex(sex, 2, 3)
  : chol <= 7.2 ? bySex(sex, 3, 4)
  : bySex(sex, 4, 5);

const hdlScore = (hdl: number): number =>
  hdl < 0.9 ? 2
  : hdl <= 1.19 ? 1
  : hdl <= 1.29 ? 0
  : hdl <= 1.6 ? -1
  : -2;

// [untreated, treated] points per band, each as [male, female].
type BpBand = [untreated: [number, number], treated: [number, number]];
const bpBand = (systolic: number): BpBand =>
  systolic < 120 ? [[-2, -3], [0, -1]]
  : systolic <= 129 ? [[0, 0], [2, 2]]
  : systolic <= 139 ? [[1, 1], [3, 3]]
  : systolic <= 149 ? [[2, 2], [4, 5]]
  : systolic <= 159 ? [[2, 4], [4, 6]]
  : [[3, 5], [5, 7]];

const bloodPressureScore = (systolic: number, sex: Sex, treated: boolean): number => {
  const [male, female] = bpBand(systolic)[treated ? 1 : 0];
  return bySex(sex, male, female);
};

const smokingScore = (smoker: boolean, sex: Sex): number => (smoker ? bySex(sex, 4, 3) : 0);

const diabetesScore = (diabetic: boolean, sex: Sex): number =>
  diabetic ? bySex(sex, 3, 4) : 0;

const lookup = (table: [string, string][], index: number, sex: Sex): string =>
  bySex(sex, ...table[index]);

const riskLevel = (riskPercent: string): RiskLevel => {
  const value = parseFloat(riskPercent.replace(/[<>]/g, ''));
  return value < 10 ? 'Low' : value >= 20 ? 'High' : 'Moderate';
};

export class ValidationError extends Error {}

// Checked in order; the first failing rule's message is reported.
// Keep in step with FraminghamCalculator.ValidationRules in the C# domain.
const VALIDATION_RULES: [isInvalid: (i: PatientInput) => boolean, message: string][] = [
  [(i) => Number.isNaN(i.age) || i.age < 30,
    'The Framingham calculator only applies to patients aged 30 and over.'],
  [(i) => !(i.systolicBp >= 10), 'Enter a systolic blood pressure of at least 10 mmHg.'],
  [(i) => !(i.totalCholesterol >= 0), 'Total cholesterol must be 0 or greater.'],
  [(i) => !(i.hdl >= 0), 'HDL must be 0 or greater.'],
  [(i) => i.age > 120, 'Enter an age of 120 or less.'],
  [(i) => i.systolicBp > 300, 'Enter a systolic blood pressure of 300 mmHg or less.'],
  [(i) => i.totalCholesterol > 20, 'Total cholesterol must be 20 mmol/L or less.'],
  [(i) => i.hdl > 10, 'HDL must be 10 mmol/L or less.'],
];

const validate = (input: PatientInput): void => {
  const failed = VALIDATION_RULES.find(([isInvalid]) => isInvalid(input));
  if (failed) throw new ValidationError(failed[1]);
};

export function calculateRisk(input: PatientInput): RiskResult {
  validate(input);

  const totalPoints =
    ageScore(input.age, input.sex) +
    cholesterolScore(input.totalCholesterol, input.sex) +
    hdlScore(input.hdl) +
    bloodPressureScore(input.systolicBp, input.sex, input.bpTreated) +
    smokingScore(input.smoker, input.sex) +
    diabetesScore(input.diabetic, input.sex);

  const riskIndex = Math.min(Math.max(totalPoints + 3, 0), CVD_RISK_TABLE.length - 1);
  const heartIndex = Math.min(Math.max(totalPoints + 1, 0), HEART_AGE_TABLE.length - 1);

  const riskPercent = lookup(CVD_RISK_TABLE, riskIndex, input.sex);
  const heartAge = lookup(HEART_AGE_TABLE, heartIndex, input.sex);

  return {
    totalPoints,
    riskPercent,
    heartAge,
    level: riskLevel(riskPercent),
  };
}
