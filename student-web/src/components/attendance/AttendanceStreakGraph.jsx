import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './AttendanceStreakGraph.css';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const formatNiceDate = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const sessionText = (val) => {
  if (val === true) return 'Present';
  if (val === false) return 'Absent';
  return 'Not marked';
};

export const AttendanceStreakGraph = ({
  month,
  onPrevMonth,
  onNextMonth,
  canGoNext,
  records = [],
}) => {
  const [selectedDate, setSelectedDate] = useState(null);

  const recordMap = useMemo(() => {
    const map = new Map();
    for (const r of records) map.set(r.date, r);
    return map;
  }, [records]);

  const { monthLabel, cells, todayIso } = useMemo(() => {
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const mon = Number(monthStr);
    const firstDay = new Date(Date.UTC(year, mon - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    const startOffset = firstDay.getUTCDay();
    const label = firstDay
      .toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
      .toUpperCase();
    const today = new Date().toISOString().slice(0, 10);

    const list = [];
    for (let i = 0; i < startOffset; i++) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${yearStr}-${monthStr}-${String(day).padStart(2, '0')}`;
      const weekday = (startOffset + day - 1) % 7;
      list.push({
        day,
        date: iso,
        isSunday: weekday === 0,
        isFuture: iso > today,
        record: recordMap.get(iso) || null,
      });
    }
    return { monthLabel: label, cells: list, todayIso: today };
  }, [month, recordMap]);

  const activeDate =
    selectedDate && selectedDate.startsWith(month)
      ? selectedDate
      : records.length > 0
        ? records[records.length - 1].date
        : todayIso.startsWith(month)
          ? todayIso
          : `${month}-01`;
  const activeRecord = recordMap.get(activeDate) || null;

  return (
    <div className={styles.wrapper}>
      <div className={styles.calendarCard}>
        <div className={styles.calHeader}>
          <button
            type="button"
            onClick={onPrevMonth}
            className={styles.navBtn}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <h3 className={styles.monthTitle}>{monthLabel}</h3>
          <button
            type="button"
            onClick={onNextMonth}
            disabled={!canGoNext}
            className={styles.navBtn}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className={styles.weekdayRow}>
          {WEEKDAYS.map((day, idx) => (
            <span
              key={idx}
              className={`${styles.weekdayCell} ${idx === 0 ? styles.sundayText : ''}`}
            >
              {day}
            </span>
          ))}
        </div>

        <div className={styles.divider} />

        <div className={styles.daysGrid}>
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className={styles.emptySlot} />;
            }
            const status = cell.record?.status;
            const statusClass =
              status === 'present'
                ? styles.dayPresent
                : status === 'half_day'
                  ? styles.dayHalf
                  : status === 'absent'
                    ? styles.dayAbsent
                    : cell.isSunday
                      ? styles.daySunday
                      : styles.dayNeutral;
            const isSelected = cell.date === activeDate;
            const isToday = cell.date === todayIso;

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDate(cell.date)}
                className={`${styles.dayBtn} ${statusClass} ${
                  isSelected ? styles.daySelected : ''
                } ${isToday && !status ? styles.dayToday : ''}`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.footerRow}>
        <div className={styles.detailStrip}>
          <span className={styles.detailDate}>{formatNiceDate(activeDate)}</span>
          {activeRecord ? (
            <div className={styles.detailMeta}>
              <span>
                Morning: <strong>{sessionText(activeRecord.morning)}</strong>
              </span>
              <span>
                Afternoon: <strong>{sessionText(activeRecord.afternoon)}</strong>
              </span>
              <span
                className={`${styles.detailBadge} ${
                  activeRecord.status === 'present'
                    ? styles.badgePresent
                    : activeRecord.status === 'half_day'
                      ? styles.badgeHalf
                      : styles.badgeAbsent
                }`}
              >
                {activeRecord.status === 'present'
                  ? 'Present (1)'
                  : activeRecord.status === 'half_day'
                    ? 'Half Day (0.5)'
                    : 'Absent (0)'}
              </span>
            </div>
          ) : (
            <span className={styles.detailMuted}>No attendance recorded</span>
          )}
        </div>

        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.dotPresent}`} /> Present (1)
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.dotHalf}`} /> Half Day (0.5)
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.dotAbsent}`} /> Absent (0)
          </span>
        </div>
      </div>
    </div>
  );
};
