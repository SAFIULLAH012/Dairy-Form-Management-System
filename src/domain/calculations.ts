/**
 * Pure Mathematical & Biological Domain Calculations
 * Completely platform-independent, testable, deterministic.
 */

export interface FormattedAge {
  years: number;
  months: number;
  days: number;
  display: string;
}

/**
 * Calculates animal age at a given reference date (defaulting to today).
 * Authoritative source of truth is always Date of Birth (DOB).
 */
export function calculateAge(dobString: string, referenceDateString?: string): FormattedAge {
  if (!dobString) {
    return { years: 0, months: 0, days: 0, display: '-' };
  }

  const dob = new Date(dobString + 'T00:00:00');
  const ref = referenceDateString
    ? new Date(referenceDateString + 'T00:00:00')
    : new Date();

  if (isNaN(dob.getTime()) || isNaN(ref.getTime()) || ref < dob) {
    return { years: 0, months: 0, days: 0, display: '0d' };
  }

  let years = ref.getFullYear() - dob.getFullYear();
  let months = ref.getMonth() - dob.getMonth();
  let days = ref.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    // Days in previous month
    const prevMonthLastDay = new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let display = '';
  if (years > 0) {
    display = `${years}y ${months}m`;
  } else if (months > 0) {
    display = `${months}m ${days}d`;
  } else {
    display = `${days}d`;
  }

  return { years, months, days, display };
}

/**
 * Converts Maund to KG.
 * Domain Rule: 1 Maund = 40 KG exactly.
 * Guard: negative values clamped to 0.
 */
export function maundToKg(maund: number): number {
  return Number((Math.max(0, Number(maund || 0)) * 40).toFixed(4));
}

/**
 * Converts KG to Maund.
 * Guard: negative values clamped to 0.
 */
export function kgToMaund(kg: number): number {
  return Number((Math.max(0, Number(kg || 0)) / 40).toFixed(4));
}

/**
 * Calculates feed total cost.
 * Formula: KG * Price per KG
 */
export function calculateFeedCost(kg: number, pricePerKg: number): number {
  return Number((Number(kg || 0) * Number(pricePerKg || 0)).toFixed(2));
}

export interface MilkWeightedMetrics {
  totalLitres: number;
  weightedFat: number | null;
  weightedSnf: number | null;
  cowsCount: number;
  completedCount: number;
  remainingCount: number;
  sickCount: number;
}

/**
 * Calculates sum of litres, weighted Fat %, and weighted SNF %.
 * Weighted Fat = SUM(litres * fat) / SUM(litres with fat)
 * Weighted SNF = SUM(litres * snf) / SUM(litres with snf)
 */
export function calculateMilkWeighted(
  entries: Array<{
    litres: number;
    fatPercent?: number | null;
    snfPercent?: number | null;
    reason?: string;
  }>,
  totalActiveCowsCount: number
): MilkWeightedMetrics {
  let totalLitres = 0;
  let fatProductSum = 0;
  let fatLitresSum = 0;
  let snfProductSum = 0;
  let snfLitresSum = 0;
  let completedCount = 0;
  let sickCount = 0;

  for (const entry of entries) {
    const l = Number(entry.litres || 0);
    totalLitres += l;

    if (entry.reason === 'Sick') {
      sickCount++;
    }

    if (l > 0 || (entry.reason && entry.reason !== 'Normal')) {
      completedCount++;
    }

    if (l > 0 && entry.fatPercent != null && !isNaN(Number(entry.fatPercent))) {
      fatProductSum += l * Number(entry.fatPercent);
      fatLitresSum += l;
    }

    if (l > 0 && entry.snfPercent != null && !isNaN(Number(entry.snfPercent))) {
      snfProductSum += l * Number(entry.snfPercent);
      snfLitresSum += l;
    }
  }

  const weightedFat = fatLitresSum > 0 ? Number((fatProductSum / fatLitresSum).toFixed(2)) : null;
  const weightedSnf = snfLitresSum > 0 ? Number((snfProductSum / snfLitresSum).toFixed(2)) : null;
  const remainingCount = Math.max(0, totalActiveCowsCount - completedCount);

  return {
    totalLitres: Number(totalLitres.toFixed(2)),
    weightedFat,
    weightedSnf,
    cowsCount: totalActiveCowsCount,
    completedCount,
    remainingCount,
    sickCount,
  };
}

/**
 * Adds days to a date string (YYYY-MM-DD) deterministically using UTC.
 */
export function addDays(dateStr: string, days: number): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-');
  if (parts.length < 3) return '';
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return '';
  const date = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  if (isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * Calculates Breeding Predictions:
 * - Expected Calving: Insemination Date + 283 days
 * - Expected Next Heat: Heat Date + 21 days
 * - Recommended Dry-off: Expected Calving - 60 days
 */
export function calculateBreedingPredictions(params: {
  inseminationDate?: string;
  lastHeatDate?: string;
  isPregnant?: boolean;
}) {
  let expectedCalvingDate: string | undefined;
  let recommendedDryOffDate: string | undefined;
  let expectedNextHeatDate: string | undefined;

  if (params.inseminationDate) {
    expectedCalvingDate = addDays(params.inseminationDate, 283);
    recommendedDryOffDate = addDays(expectedCalvingDate, -60);
  }

  if (params.lastHeatDate && !params.isPregnant) {
    expectedNextHeatDate = addDays(params.lastHeatDate, 21);
  }

  return {
    expectedCalvingDate,
    recommendedDryOffDate,
    expectedNextHeatDate,
  };
}

/**
 * Calculates Inventory Days Remaining.
 * Formula: Current Stock / Average Daily Consumption
 */
export function calculateDaysRemaining(currentStock: number, avgDailyConsumption: number): number | null {
  if (!avgDailyConsumption || avgDailyConsumption <= 0) {
    return null;
  }
  return Number((Math.max(0, currentStock) / avgDailyConsumption).toFixed(1));
}

/**
 * Calculates invoice balance & status.
 */
export function calculateInvoiceBalance(
  totalAmount: number,
  paidAmount: number,
  dueDate: string,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): { remainingBalance: number; status: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overdue' } {
  const remainingBalance = Math.max(0, Number((totalAmount - paidAmount).toFixed(2)));
  if (totalAmount <= 0) {
    return { remainingBalance: 0, status: 'Unpaid' };
  }
  if (remainingBalance <= 0) {
    return { remainingBalance: 0, status: 'Paid' };
  }
  if (paidAmount > 0) {
    const isOverdue = referenceDate > dueDate;
    return { remainingBalance, status: isOverdue ? 'Overdue' : 'Partially Paid' };
  }
  const isOverdue = referenceDate > dueDate;
  return { remainingBalance, status: isOverdue ? 'Overdue' : 'Unpaid' };
}

/**
 * Reconciles Farm Total Milk vs Delivered / Sold Milk.
 */
export function reconcileMilkSales(totalProduced: number, totalDelivered: number) {
  const discrepancy = Number((totalProduced - totalDelivered).toFixed(2));
  return {
    totalProduced,
    totalDelivered,
    discrepancy, // Positive = more produced than sold (farm use / retained / calf milk), Negative = more delivered than produced!
    percentageSold: totalProduced > 0 ? Number(((totalDelivered / totalProduced) * 100).toFixed(1)) : 0,
  };
}

export interface MilkFormulaConfig {
  snfLrDivisor?: number;
  snfFatMultiplier?: number;
  snfConstant?: number;
  milkPriceFormulaType?: 'base_only' | 'fat_snf_multiplier' | 'ts_rate' | 'custom';
  milkPriceBaseRate?: number;
  milkPriceFatMultiplier?: number;
  milkPriceSnfMultiplier?: number;
  milkPriceTsRate?: number;
  milkPriceCustomExpression?: string;
}

/**
 * Calculates SNF (%) from Lactometer Reading (LR) and Fat (%) using active Settings constants.
 * Standard default: SNF (%) = (LR / 4) + (0.21 * Fat) + 0.36
 */
export function calculateSnfFromLrAndFat(
  lr: number,
  fat: number,
  config?: MilkFormulaConfig | null
): number {
  const divisor = Number(config?.snfLrDivisor ?? 4) || 4;
  const fatMult = Number(config?.snfFatMultiplier ?? 0.21);
  const constant = Number(config?.snfConstant ?? 0.36);
  const lrVal = Number(lr || 0);
  const fatVal = Number(fat || 0);
  if (lrVal <= 0 && fatVal <= 0) return 0;
  const snf = (lrVal / divisor) + (fatMult * fatVal) + constant;
  return Math.max(0, Math.round(snf * 100) / 100);
}

/**
 * Pure recursive-descent arithmetic parser for custom milk price expressions.
 * Supports +, -, *, /, parentheses, unary minus, numbers, and {variable} tokens.
 */
export function evaluateSafeMathExpression(
  expression: string,
  variables: Record<string, number>
): number {
  let expr = String(expression || '').trim();
  if (!expr) return 0;

  for (const [key, val] of Object.entries(variables)) {
    const safeVal = Number.isFinite(val) ? String(val) : '0';
    expr = expr.split(`{${key}}`).join(safeVal);
  }

  // Reject any unexpected characters after variable substitution
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
    return NaN;
  }

  let pos = 0;
  const skipWs = () => {
    while (pos < expr.length && /\s/.test(expr[pos])) pos++;
  };

  const parseExpr = (): number => {
    let left = parseTerm();
    while (true) {
      skipWs();
      const ch = expr[pos];
      if (ch === '+' || ch === '-') {
        pos++;
        const right = parseTerm();
        left = ch === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (true) {
      skipWs();
      const ch = expr[pos];
      if (ch === '*' || ch === '/') {
        pos++;
        const right = parseFactor();
        left = ch === '*' ? left * right : (right === 0 ? 0 : left / right);
      } else {
        break;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    skipWs();
    if (expr[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (expr[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (expr[pos] === '(') {
      pos++;
      const val = parseExpr();
      skipWs();
      if (expr[pos] === ')') pos++;
      return val;
    }
    const start = pos;
    while (pos < expr.length && /[0-9.]/.test(expr[pos])) pos++;
    if (start === pos) return NaN;
    return parseFloat(expr.slice(start, pos));
  };

  const result = parseExpr();
  skipWs();
  if (pos < expr.length || !Number.isFinite(result)) return NaN;
  return result;
}

/**
 * Evaluates the active Milk Price formula from Settings.
 * Returns { ratePerLiter, totalAmount } rounded to 2 decimal places.
 */
export function calculateMilkPrice(
  params: { fat?: number; snf?: number; lr?: number; liters: number },
  config?: MilkFormulaConfig | null
): { ratePerLiter: number; totalAmount: number } {
  const liters = Math.max(0, Number(params.liters || 0));
  const fat = Math.max(0, Number(params.fat || 0));
  const lr = Math.max(0, Number(params.lr || 0));
  const snf = params.snf != null
    ? Math.max(0, Number(params.snf))
    : (lr > 0 || fat > 0 ? calculateSnfFromLrAndFat(lr, fat, config) : 0);

  const type = config?.milkPriceFormulaType || 'base_only';
  const baseRate = Number(config?.milkPriceBaseRate ?? 150);
  const fatMult = Number(config?.milkPriceFatMultiplier ?? 0);
  const snfMult = Number(config?.milkPriceSnfMultiplier ?? 0);
  const tsRate = Number(config?.milkPriceTsRate ?? 0);

  let totalAmount = 0;

  if (type === 'fat_snf_multiplier') {
    const rate = baseRate + (fat * fatMult) + (snf * snfMult);
    totalAmount = rate * liters;
  } else if (type === 'ts_rate') {
    const ts = fat + snf;
    const rate = baseRate + (ts * tsRate);
    totalAmount = rate * liters;
  } else if (type === 'custom' && config?.milkPriceCustomExpression) {
    const evaluated = evaluateSafeMathExpression(config.milkPriceCustomExpression, {
      fat,
      snf,
      lr,
      liters,
      base_rate: baseRate,
      ts: fat + snf,
    });
    totalAmount = Number.isFinite(evaluated) ? Math.max(0, evaluated) : baseRate * liters;
  } else {
    totalAmount = baseRate * liters;
  }

  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const ratePerLiter = liters > 0 ? Math.round((roundedTotal / liters) * 100) / 100 : Math.round(baseRate * 100) / 100;

  return { ratePerLiter, totalAmount: roundedTotal };
}

export function getAnimalDisplayLabel(animal: { id: string; name?: string; cowNumber?: string; tag1?: string }): string {
  const tag = animal.cowNumber || animal.tag1 || animal.id;
  return animal.name ? `${tag} (${animal.name})` : tag;
}
