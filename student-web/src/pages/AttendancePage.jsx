import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  XCircle,
} from 'lucide-react';
import { getMyAttendance } from '../services/attendanceService';
import { AttendanceStreakGraph } from '../components/attendance/AttendanceStreakGraph';
import styles from './AttendancePage.css';

const EMPTY_SUMMARY = {
  totalDays: 0,
  presentDays: 0,
  halfDays: 0,
  absentDays: 0,
  attendanceUnits: 0,
  attendancePercent: 0,
  currentStreak: 0,
  bestStreak: 0,
};

const currentMonthStr = () => new Date().toISOString().slice(0, 7);

const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatDate = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const periodText = (val) => {
  if (val === true) return 'Present';
  if (val === false) return 'Absent';
  return '—';
};

export const AttendancePage = () => {
  const [month, setMonth] = useState(currentMonthStr);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getMyAttendance(month)
      .then((data) => {
        if (!active) return;
        setSummary(data?.summary || EMPTY_SUMMARY);
        setRecords(Array.isArray(data?.records) ? data.records : []);
      })
      .catch(() => {
        if (active) setError('Could not load attendance right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  const recentRecords = [...records].reverse().slice(0, 15);
  const canGoNext = month < currentMonthStr();

  return (
    <div className={styles.container}>
      <section className={styles.welcomeBanner}>
        <div className={styles.welcomeContent}>
          <div className={styles.welcomePillRow}>
            <div className={styles.welcomePill}>
              <CalendarCheck size={15} />
              <span>Monthly Attendance</span>
            </div>
            <div className={styles.welcomePillNeutral}>
              <Flame size={14} />
              <span>{summary.currentStreak} Day Present Streak</span>
            </div>
            <div className={styles.welcomePillNeutral}>
              <span>Best Streak: {summary.bestStreak} Days</span>
            </div>
          </div>

          <h1 className={styles.welcomeTitle}>
            Your Attendance <span className={styles.welcomeTitlePrimary}>Calendar</span>
          </h1>

          <p className={styles.welcomeSubtitle}>
            Attendance is marked twice daily (Morning 1st period & Afternoon 1st period).
            Both present = 1 day, one present = Half Day (0.5), neither = Absent (0).
          </p>
        </div>

        <div className={styles.scoreCard}>
          <div className={styles.scorePercent}>{summary.attendancePercent}%</div>
          <div className={styles.scoreLabel}>Month Attendance</div>
          <div className={styles.scoreSub}>
            {summary.attendanceUnits} / {summary.totalDays} days
          </div>
        </div>
      </section>

      {error && <div className={styles.errorBox}>{error}</div>}

      <section className={styles.statGrid}>
        <div className={`${styles.statCard} ${styles.statCardGreen}`}>
          <div className={`${styles.statIcon} ${styles.statIconGreen}`}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className={styles.statNum}>{summary.presentDays}</div>
            <div className={styles.statTitle}>Full Days (1)</div>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardYellow}`}>
          <div className={`${styles.statIcon} ${styles.statIconYellow}`}>
            <Clock size={20} />
          </div>
          <div>
            <div className={styles.statNum}>{summary.halfDays}</div>
            <div className={styles.statTitle}>Half Days (0.5)</div>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardRed}`}>
          <div className={`${styles.statIcon} ${styles.statIconRed}`}>
            <XCircle size={20} />
          </div>
          <div>
            <div className={styles.statNum}>{summary.absentDays}</div>
            <div className={styles.statTitle}>Absent (0)</div>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardPeach}`}>
          <div className={`${styles.statIcon} ${styles.statIconPeach}`}>
            <Flame size={20} />
          </div>
          <div>
            <div className={styles.statNum}>{summary.currentStreak}</div>
            <div className={styles.statTitle}>Present Streak</div>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Monthly Attendance Calendar</h2>
            <p className={styles.cardSubtitle}>
              Use arrows to switch months · Tap any date for morning & afternoon breakdown
            </p>
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingBox}>
            <Loader2 size={22} className={styles.spin} />
            <span>Loading attendance…</span>
          </div>
        ) : (
          <AttendanceStreakGraph
            month={month}
            onPrevMonth={() => setMonth((m) => shiftMonth(m, -1))}
            onNextMonth={() => canGoNext && setMonth((m) => shiftMonth(m, 1))}
            canGoNext={canGoNext}
            records={records}
          />
        )}
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Month Attendance Log</h2>
            <p className={styles.cardSubtitle}>Recorded days in this month</p>
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingBox}>
            <Loader2 size={20} className={styles.spin} />
          </div>
        ) : recentRecords.length === 0 ? (
          <div className={styles.emptyBox}>No attendance recorded for this month.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Morning (1st)</th>
                  <th>Afternoon (1st)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentRecords.map((row) => (
                  <tr key={row.date}>
                    <td className={styles.dateCol}>{formatDate(row.date)}</td>
                    <td>{periodText(row.morning)}</td>
                    <td>{periodText(row.afternoon)}</td>
                    <td>
                      <span
                        className={`${styles.statusPill} ${
                          row.status === 'present'
                            ? styles.pillPresent
                            : row.status === 'half_day'
                              ? styles.pillHalf
                              : styles.pillAbsent
                        }`}
                      >
                        {row.status === 'present'
                          ? 'Present (1)'
                          : row.status === 'half_day'
                            ? 'Half Day (0.5)'
                            : 'Absent (0)'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
