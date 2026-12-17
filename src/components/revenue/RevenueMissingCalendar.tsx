/**
 * 營收缺記小日曆：標示選定月份哪些日子營收未齊。
 * 綠＝完整｜紅＝缺記／未齊｜白＝未來日
 * 電腦版縮小格子；日期以羅馬數字呈現；有入帳日期顯示當日營收合計。
 */

import { useMemo, useState } from 'react';
import type { RevenueItem } from '../../types';
import { toFinancialDateFromDate } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import {
  buildRevenuePeriodsByDate,
  buildRevenueTotalsByDate,
  getRevenueDayStatus,
  listIncompleteRevenueDatesInMonth,
  type RevenueDayStatus,
} from '../../utils/revenue-completeness';

const WEEKDAY_LABELS_ZH = ['日', '一', '二', '三', '四', '五', '六'] as const;
const WEEKDAY_LABELS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

interface RevenueMissingCalendarProps {
  revenues: RevenueItem[];
  selectedDate: string;
  onSelectDate: (dateISO: string) => void;
}

function monthPrefixFromDate(dateISO: string): string {
  return dateISO.slice(0, 7);
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

function statusClass(status: RevenueDayStatus, isSelected: boolean): string {
  const ring = isSelected ? 'ring-2 ring-canton-dark/40 ring-offset-1' : '';
  switch (status) {
    case 'complete':
      return `bg-emerald-100 text-emerald-900 hover:bg-emerald-200 ${ring}`;
    case 'incomplete':
      return `bg-canton-red/15 text-canton-red hover:bg-canton-red/25 ${ring}`;
    case 'future':
      return `bg-white text-canton-dark/45 hover:bg-canton-bg ${ring}`;
    default:
      return ring;
  }
}

/** 日期轉羅馬數字（1–31） */
function toRomanDay(day: number): string {
  if (!Number.isInteger(day) || day < 1 || day > 31) return String(day);
  const table: [number, string][] = [
    [30, 'XXX'],
    [20, 'XX'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = day;
  let out = '';
  for (const [value, symbol] of table) {
    while (n >= value) {
      out += symbol;
      n -= value;
    }
  }
  return out;
}

/** 小日曆格子用精簡金額（中文萬、英文 k） */
function formatCalendarAmount(amount: number, lang: string): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (lang === 'zh') {
    if (amount >= 10000) {
      const wan = amount / 10000;
      const text =
        wan >= 10
          ? String(Math.round(wan))
          : wan.toFixed(1).replace(/\.0$/, '');
      return `${text}萬`;
    }
    return amount.toLocaleString('zh-TW');
  }
  if (amount >= 1000) {
    const k = amount / 1000;
    const text =
      k >= 10 ? String(Math.round(k)) : k.toFixed(1).replace(/\.0$/, '');
    return `$${text}k`;
  }
  return `$${amount.toLocaleString('en-US')}`;
}

export default function RevenueMissingCalendar({
  revenues,
  selectedDate,
  onSelectDate,
}: RevenueMissingCalendarProps) {
  const { t, lang } = useLanguage();
  const todayISO = toFinancialDateFromDate(new Date()) as string;
  const [viewMonth, setViewMonth] = useState(() =>
    monthPrefixFromDate(selectedDate || todayISO),
  );

  const periodsByDate = useMemo(
    () => buildRevenuePeriodsByDate(revenues),
    [revenues],
  );

  const totalsByDate = useMemo(
    () => buildRevenueTotalsByDate(revenues),
    [revenues],
  );

  const incompleteDates = useMemo(
    () => listIncompleteRevenueDatesInMonth(viewMonth, periodsByDate, todayISO),
    [viewMonth, periodsByDate, todayISO],
  );

  const cells = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    const firstWeekday = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const result: Array<{ dateISO: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      result.push({ dateISO: null, day: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateISO = `${viewMonth}-${String(day).padStart(2, '0')}`;
      result.push({ dateISO, day });
    }
    return result;
  }, [viewMonth]);

  const weekdayLabels = lang === 'en' ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS_ZH;
  const [yLabel, mLabel] = viewMonth.split('-');

  return (
    <section className="max-w-full overflow-hidden rounded-sm border border-canton-dark/8 bg-white p-4 shadow-canton sm:p-5 md:max-w-md md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-canton-dark">
            {t('revenueMissingCalendarTitle')}
          </h2>
          <p className="mt-1 text-xs text-canton-dark/50">
            {t('revenueMissingCalendarHint')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMonth((m) => shiftMonth(m, -1))}
            className="rounded-sm border border-canton-dark/15 px-2.5 py-1.5 text-xs text-canton-dark/60 hover:border-canton-red/30 hover:text-canton-red"
            aria-label={t('revenueCalendarPrevMonth')}
          >
            ‹
          </button>
          <span className="min-w-[5.5rem] text-center font-mono text-sm font-semibold text-canton-dark tabular-nums">
            {lang === 'en' ? `${yLabel}-${mLabel}` : `${yLabel}年${Number(mLabel)}月`}
          </span>
          <button
            type="button"
            onClick={() => setViewMonth((m) => shiftMonth(m, 1))}
            className="rounded-sm border border-canton-dark/15 px-2.5 py-1.5 text-xs text-canton-dark/60 hover:border-canton-red/30 hover:text-canton-red"
            aria-label={t('revenueCalendarNextMonth')}
          >
            ›
          </button>
        </div>
      </div>

      <p className="mt-3 font-mono text-xs text-canton-dark/55 tabular-nums">
        {t('revenueMissingCount', { count: incompleteDates.length })}
      </p>

      {/* 電腦版限制寬度＋固定格高，避免全寬 aspect-square 過大 */}
      <div className="mt-3 w-full max-w-[22rem] md:max-w-[20rem]">
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdayLabels.map((label) => (
            <div
              key={label}
              className="py-0.5 text-[10px] font-medium uppercase tracking-wide text-canton-dark/40"
            >
              {label}
            </div>
          ))}
          {cells.map((cell, index) => {
            if (!cell.dateISO || cell.day === null) {
              return <div key={`pad-${index}`} className="h-12 md:h-11" />;
            }
            const status = getRevenueDayStatus(
              cell.dateISO,
              periodsByDate,
              todayISO,
            );
            const isSelected = cell.dateISO === selectedDate;
            const dayTotal = totalsByDate.get(cell.dateISO) ?? 0;
            const amountLabel =
              dayTotal > 0 ? formatCalendarAmount(dayTotal, lang) : '';
            const statusLabel =
              status === 'complete'
                ? t('revenueDayComplete')
                : status === 'incomplete'
                  ? t('revenueDayIncomplete')
                  : t('revenueDayFuture');
            return (
              <button
                key={cell.dateISO}
                type="button"
                onClick={() => onSelectDate(cell.dateISO!)}
                className={`flex h-12 flex-col items-center justify-center gap-0 rounded-sm px-0.5 transition-colors md:h-11 ${statusClass(status, isSelected)}`}
                title={
                  amountLabel
                    ? `${cell.day} · ${statusLabel} · $${dayTotal.toLocaleString('zh-TW')}`
                    : `${cell.day} · ${statusLabel}`
                }
              >
                <span className="text-[10px] font-semibold leading-none tracking-tight md:text-[9px]">
                  {toRomanDay(cell.day)}
                </span>
                {amountLabel ? (
                  <span className="mt-0.5 max-w-full truncate font-mono text-[9px] leading-none opacity-80 md:text-[8px]">
                    {amountLabel}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-canton-dark/55">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-100 ring-1 ring-emerald-300" />
          {t('revenueDayComplete')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-canton-red/20 ring-1 ring-canton-red/40" />
          {t('revenueDayIncomplete')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-white ring-1 ring-canton-dark/15" />
          {t('revenueDayFuture')}
        </span>
      </div>
    </section>
  );
}
