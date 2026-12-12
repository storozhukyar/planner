import { addDays, format, startOfWeek, type Locale } from 'date-fns';
import type { AIStyle, CurrencyCode } from '../context/AppContext';
import type { TranslateFn } from './LanguageContext';

export function translateAiStyle(
  styleId: AIStyle,
  t: TranslateFn
): { label: string; shortDesc: string } {
  const labelKey = `aiStyle.${styleId}.label`;
  const descKey = `aiStyle.${styleId}.desc`;
  return {
    label: t(labelKey),
    shortDesc: t(descKey),
  };
}

export function translateCurrencyLabel(code: CurrencyCode, t: TranslateFn): string {
  return t(`currency.${code}`);
}

export function translateBuiltInCategory(name: string, t: TranslateFn): string {
  if (!name) return '';
  const key = `cat.${name}`;
  const translated = t(key);
  return translated === key ? name : translated;
}

export function translateRiskLevel(
  level: 'low' | 'medium' | 'high' | 'critical',
  t: TranslateFn
): string {
  return t(`risk.${level}`);
}

export function translateRiskIndicator(
  id: string,
  metricValue: number,
  fallbackLabel: string,
  fallbackDesc: string,
  t: TranslateFn
): { label: string; description: string } {
  const labelKey = `risk.ind.${id}.label`;
  const descKey = `risk.ind.${id}.desc`;
  const label = t(labelKey);
  const vars: Record<string, string | number> = id === 'workload' ? { hours: metricValue } : { pct: metricValue };
  const description = t(descKey, vars);
  return {
    label: label === labelKey ? fallbackLabel : label,
    description: description === descKey ? fallbackDesc : description,
  };
}

import type { FopDeadlineLabels } from '../utils/fop';

export function getLocalizedDateUnits(locale: Locale): {
  weekdaysMonSun: string[];
  monthsShort: string[];
  monthsFull: string[];
} {
  // 2024-01-01 was a Monday
  const monday = startOfWeek(new Date(2024, 0, 1), { weekStartsOn: 1 });
  const weekdaysMonSun = Array.from({ length: 7 }, (_, i) => {
    const raw = format(addDays(monday, i), 'EEEEEE', { locale });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  const monthsShort = Array.from({ length: 12 }, (_, m) => {
    const raw = format(new Date(2024, m, 1), 'LLL', { locale });
    const cleaned = raw.replace(/\.$/, '');
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  });

  const monthsFull = Array.from({ length: 12 }, (_, m) => {
    const raw = format(new Date(2024, m, 1), 'LLLL', { locale });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  return { weekdaysMonSun, monthsShort, monthsFull };
}

export function buildFopDeadlineLabels(t: TranslateFn, locale: Locale): FopDeadlineLabels {
  const units = getLocalizedDateUnits(locale);
  return {
    epVzMonthlyTitle: monthLabel => t('fop.dlEpVzMonthlyTitle', { month: monthLabel }),
    epVzMonthlyDesc: amountLabel => t('fop.dlEpVzMonthlyDesc', { amount: amountLabel }),
    annualDeclTitle: prevYear => t('fop.dlAnnualDeclTitle', { year: prevYear }),
    annualDeclDesc: t('fop.dlAnnualDeclDesc'),
    qDeclTitle: quarterLabel => t('fop.dlQDeclTitle', { quarter: quarterLabel }),
    qDeclDesc: t('fop.dlQDeclDesc'),
    qTaxTitle: quarterLabel => t('fop.dlQTaxTitle', { quarter: quarterLabel }),
    qTaxDesc: rateLabel => t('fop.dlQTaxDesc', { rate: rateLabel }),
    qEsvTitle: quarterLabel => t('fop.dlQEsvTitle', { quarter: quarterLabel }),
    qEsvDesc: amountLabel => t('fop.dlQEsvDesc', { amount: amountLabel }),
    monthNames: units.monthsFull,
  };
}
