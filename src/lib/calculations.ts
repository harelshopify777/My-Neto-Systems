/**
 * Core financial calculation logic for MYNETO.
 * Ported from the original HTML/JS app while strictly maintaining business rules.
 */

export interface Transaction {
  id: number;
  x: number; // Gross amount
  y: number; // Expense amount
  date: string;
  desc: string;
  txVat: boolean;
  expVat: boolean;
  subIncomes?: SubIncome[];
  priceBreakdown?: PriceLine[];
  installments?: Installment[];
  expInstallments?: Installment[];
}

export interface SubIncome {
  id: number;
  amount: number;
  desc: string;
  date: string;
  vatIncluded: boolean;
}

export interface PriceLine {
  desc: string;
  amount: number;
}

export interface Installment {
  id: number | string;
  month: number;
  year: number;
  amount: number;
  date: string;
  note?: string;
}

export interface Expense {
  id: number;
  amount: number;
  type: string;
  linkedTx: string | null;
  date: string;
  desc: string;
  vatIncluded: boolean;
  // Fuel specifics
  fuelVehicleType?: string;
  fuelTaxRecognition?: string;
  fuelVatPaid?: number;
  fuelVatRefund?: number;
  fuelNetAfterVat?: number;
  fuelRecognizedForTax?: number;
  fuelUnrecognized?: number;
  taxDeductible?: number;
  // Eshel specifics
  eshelRecognition?: string;
}

export interface Employee {
  id: number | string;
  name: string;
  salary: number;
  freq: string;
  rate: number;
  days: number;
  freqLabel: string;
  date: string;
  note: string;
  fromDiary?: boolean;
}

export interface MonthData {
  txs: Transaction[];
  exps: Expense[];
  employees: Employee[];
  extras: any[];
  cashflow?: any;
}

export const VAT_RATE = 0.18;
export const VAT_MULTIPLIER = 18 / 118;

export function toGross(amount: number, vatIncluded: boolean): number {
  return vatIncluded ? amount : amount * 1.18;
}

export function calcBituachLeumi(base: number): number {
  const T1 = 7703;   // Standard tier 1
  const T2 = 51900;  // Standard tier 2 (cap)
  if (base <= 0) return 0;
  if (base <= T1) return base * 0.077;
  const low = T1 * 0.077;
  const high = Math.min(base, T2) - T1;
  return low + (high * 0.18);
}

export function calcIncomeTaxDetailed(base: number, noTaxMode: boolean = false) {
  if (noTaxMode) return { total: 0, rows: [] };
  const brackets = [
    { label: 'עד 7,010 ₪', from: 0, to: 7010, rate: 0.10 },
    { label: '7,011–10,060 ₪', from: 7010, to: 10060, rate: 0.14 },
    { label: '10,061–19,000 ₪', from: 10060, to: 19000, rate: 0.20 },
    { label: '19,001–25,100 ₪', from: 19000, to: 25100, rate: 0.31 },
    { label: '25,101–46,690 ₪', from: 25100, to: 46690, rate: 0.35 },
    { label: '46,691–60,130 ₪', from: 46690, to: 60130, rate: 0.47 },
    { label: 'מעל 60,131 ₪', from: 60130, to: Infinity, rate: 0.50 },
  ];
  let total = 0;
  const rows: any[] = [];
  for (const b of brackets) {
    if (base <= b.from) break;
    const chunk = Math.min(base, b.to) - b.from;
    const tax = chunk * b.rate;
    total += tax;
    rows.push({ label: b.label, rate: b.rate, chunk, tax });
  }
  return { total, rows };
}

export function calcAnnualIncomeTax(annualBase: number, noTaxMode: boolean = false): number {
  if (noTaxMode) return 0;
  const brackets = [
    { to: 84120, rate: 0.10 },
    { to: 120720, rate: 0.14 },
    { to: 193800, rate: 0.20 },
    { to: 269280, rate: 0.31 },
    { to: 569280, rate: 0.35 },
    { to: 721560, rate: 0.47 },
    { to: Infinity, rate: 0.50 },
  ];
  let total = 0, prev = 0;
  for (const b of brackets) {
    if (annualBase <= prev) break;
    const chunk = Math.min(annualBase, b.to) - prev;
    total += chunk * b.rate;
    prev = b.to;
  }
  return total;
}

export function calcMonth(
  d: MonthData, 
  month: number, 
  year: number, 
  allData: Record<string, any>, 
  noTaxMode: boolean = false,
  appliedCreditNIS: number = 0
) {
  if (noTaxMode) {
    let totalGross = 0;
    for (const t of (d.txs || [])) {
      if (t.installments && t.installments.length > 0) {
        totalGross += t.installments.filter(p => p.month === month && p.year === year).reduce((s, p) => s + (p.amount || 0), 0);
      } else {
        totalGross += (t.x || 0);
        for (const si of (t.subIncomes || [])) totalGross += (si.amount || 0);
      }
    }
    for (const e of (d.extras || [])) totalGross += (e.grossUnit || 0) * (e.qty || 0);

    let totalExpenses = 0;
    for (const t of (d.txs || [])) totalExpenses += (t.y || 0);
    for (const e of (d.exps || [])) totalExpenses += (e.amount || 0);
    for (const emp of (d.employees || [])) totalExpenses += (emp.salary || 0);

    const netProfit = totalGross - totalExpenses;
    return {
      totalGross, netProfit, pocket: netProfit, base: netProfit, margin: totalGross > 0 ? (netProfit / totalGross) * 100 : 0,
      totalExpenses, vatOnIncome: 0, liability: 0, bituach: 0, incomeTax: 0,
      _noTaxMode: true
    };
  }

  // Real calculation with taxes
  let totalGross = 0;
  let totalExpensesTx = 0;
  const cashflow = d.cashflow || {};
  const otherPay = cashflow.otherPay || {};
  const paidAmount = (p: any, fallback: number) => (p && p.paid) ? (p.paidAmount !== undefined ? p.paidAmount : fallback) : 0;

  for (const t of (d.txs || [])) {
    if (t.installments && t.installments.length > 0) {
      totalGross += t.installments.filter(p => p.month === month && p.year === year).reduce((s, p) => s + (p.amount || 0), 0);
    } else {
      totalGross += (t.x || 0);
      for (const si of (t.subIncomes || [])) totalGross += (si.amount || 0);
    }

    if (t.expInstallments && t.expInstallments.length > 0) {
      totalExpensesTx += t.expInstallments.filter(p => p.month === month && p.year === year).reduce((s, p) => s + (p.amount || 0), 0);
    } else {
      totalExpensesTx += paidAmount(otherPay['tx-' + t.id], t.y || 0);
    }
  }

  for (const e of (d.extras || [])) totalGross += (e.grossUnit || 0) * (e.qty || 0);

  let totalExpensesRegular = 0;
  let totalFuelGross = 0;
  let totalFuelVatRefund = 0;
  let totalFuelTaxDeductible = 0;
  let totalEshelGross = 0;
  let totalEshelDeductible = 0;

  for (const e of (d.exps || [])) {
    if (e.type === 'fuel') {
      totalFuelGross += (e.amount || 0);
      totalFuelVatRefund += (e.fuelVatRefund || 0);
      totalFuelTaxDeductible += (e.taxDeductible || 0);
    } else if (e.type === 'eshel') {
      totalEshelGross += (e.amount || 0);
      totalEshelDeductible += (e.taxDeductible || 0);
    } else {
      totalExpensesRegular += (e.amount || 0);
    }
  }

  // Simplified Payroll for core logic extraction
  const totalPayroll = (d.employees || []).reduce((s, e) => s + (e.salary || 0), 0);

  const vatOnIncome = totalGross * VAT_MULTIPLIER;
  const afterVat = totalGross / 1.18;
  const totalRegularWithVat = totalExpensesTx + totalExpensesRegular;
  const netRegularExpenses = totalRegularWithVat / 1.18;

  const base = afterVat - netRegularExpenses - totalFuelTaxDeductible - totalEshelDeductible - totalPayroll;
  const bituach = calcBituachLeumi(Math.max(0, base));
  const niTaxBenefit = bituach * 0.52;
  const baseForTax = Math.max(0, base - niTaxBenefit);

  const taxDetail = calcIncomeTaxDetailed(baseForTax, noTaxMode);
  const incomeTax = Math.max(0, taxDetail.total - appliedCreditNIS);

  const totalEshelUnrecognized = totalEshelGross - totalEshelDeductible;
  const netProfit = base - bituach - incomeTax - totalEshelUnrecognized;
  const pocket = base - bituach - totalEshelUnrecognized;

  return {
    totalGross, vatOnIncome, afterVat, 
    totalExpenses: totalRegularWithVat + totalFuelGross + totalEshelGross + totalPayroll,
    base, baseForTax, niTaxBenefit, bituach, incomeTax,
    netProfit, pocket, liability: incomeTax, margin: totalGross > 0 ? (netProfit / totalGross) * 100 : 0
  };
}

export function calcYTDData(year: number, currentMonth: number, allData: Record<string, any>, noTaxMode: boolean = false) {
  let ytdBase = 0;
  let monthsWithData = 0;

  for (let m = 1; m <= currentMonth; m++) {
    const key = `${year}-${m}`;
    const md = allData[key];
    if (md && (md.txs?.length || md.exps?.length || md.employees?.length || md.extras?.length)) {
      const c = calcMonth(md, m, year, allData, noTaxMode);
      ytdBase += Math.max(0, c.base);
      monthsWithData++;
    }
  }

  const ytdNI = noTaxMode ? 0 : calcBituachLeumi(Math.max(0, ytdBase / 12)) * 12;
  const ytdTax = noTaxMode ? 0 : Math.max(0, calcAnnualIncomeTax(ytdBase, noTaxMode));

  return {
    ytdBase,
    ytdNI,
    ytdTax,
    monthsWithData,
    taxBase: noTaxMode ? ytdBase : Math.max(0, ytdBase - (ytdNI * 0.52))
  };
}

export function calcAnnualMetrics(year: number, allData: Record<string, any>, noTaxMode: boolean = false) {
  let totGross = 0;
  let totBase = 0;
  let monthsWithData = 0;
  const monthlyGross: number[] = [];
  const monthlyNet: number[] = [];

  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${m}`;
    const md = allData[key];
    if (md && (md.txs?.length || md.exps?.length || md.employees?.length || md.extras?.length)) {
      const c = calcMonth(md, m, year, allData, noTaxMode);
      totGross += c.totalGross;
      totBase += Math.max(0, c.base);
      monthsWithData++;
      monthlyGross.push(c.totalGross);
      monthlyNet.push(c.netProfit);
    } else {
      monthlyGross.push(0);
      monthlyNet.push(0);
    }
  }

  const annualNI = noTaxMode ? 0 : calcBituachLeumi(Math.max(0, totBase / 12)) * 12;
  const annualTax = noTaxMode ? 0 : Math.max(0, calcAnnualIncomeTax(totBase, noTaxMode));
  const annualNet = totBase - annualNI - annualTax;

  return {
    totGross,
    totBase,
    annualNI,
    annualTax,
    annualNet,
    monthsWithData,
    monthlyGross,
    monthlyNet
  };
}

