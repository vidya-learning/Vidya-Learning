import React, { useEffect, useState } from 'react';
import { Award, GraduationCap, Loader2, TrendingUp } from 'lucide-react';
import { getMyResults } from '../services/resultsService';
import styles from './ResultsPage.css';

const EMPTY = {
  summary: { examCount: 0, marksObtained: 0, maxMarks: 0, percentage: 0, grade: '—' },
  exams: [],
};

const formatDate = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

export const ResultsPage = () => {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyResults()
      .then((response) => {
        if (!active) return;
        setData({
          summary: response?.summary || EMPTY.summary,
          exams: Array.isArray(response?.exams) ? response.exams : [],
        });
      })
      .catch(() => {
        if (active) setError('Could not load your results right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className={styles.container}>
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <span className={styles.pill}>
            <GraduationCap size={14} /> Academic performance
          </span>
          <h1 className={styles.heroTitle}>My Results</h1>
          <p className={styles.heroSubtitle}>
            Every published exam, subject-wise marks and your overall grade in one report card.
          </p>
        </div>
        <div className={styles.scoreCard}>
          <span className={styles.scoreLabel}>Overall</span>
          <strong className={styles.scoreValue}>{data.summary.percentage}%</strong>
          <span className={styles.scoreGrade}>Grade {data.summary.grade}</span>
          <span className={styles.scoreMeta}>
            {data.summary.marksObtained} / {data.summary.maxMarks} marks
          </span>
        </div>
      </section>

      {error ? <div className={styles.errorBanner}>{error}</div> : null}

      {loading ? (
        <div className={styles.loading}>
          <Loader2 size={22} className={styles.spinner} /> Loading results…
        </div>
      ) : null}

      {!loading && data.exams.length === 0 ? (
        <section className={styles.emptyState}>
          <Award size={34} />
          <h2>No results published yet</h2>
          <p>Your exam results will appear here as soon as your school publishes them.</p>
        </section>
      ) : null}

      <div className={styles.examList}>
        {data.exams.map((exam) => (
          <section key={`${exam.examTitle}-${exam.examDate}`} className={styles.examCard}>
            <header className={styles.examHeader}>
              <div>
                <h2 className={styles.examTitle}>{exam.examTitle}</h2>
                <p className={styles.examMeta}>
                  <TrendingUp size={14} /> {formatDate(exam.examDate)}
                </p>
              </div>
              <div className={styles.examScore}>
                <strong>{exam.percentage}%</strong>
                <span>Grade {exam.grade}</span>
              </div>
            </header>

            <div className={styles.subjectList}>
              {exam.subjects.map((subject) => (
                <div key={subject.id} className={styles.subjectRow}>
                  <div className={styles.subjectInfo}>
                    <strong>{subject.subjectName || 'Overall'}</strong>
                    {subject.remarks ? <span>{subject.remarks}</span> : null}
                  </div>
                  <div className={styles.subjectMarks}>
                    <strong>
                      {subject.marksObtained}/{subject.maxMarks}
                    </strong>
                    <span>{subject.grade}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
