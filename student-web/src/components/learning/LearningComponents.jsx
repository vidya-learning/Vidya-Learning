import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Headphones,
  HelpCircle,
  History,
  Languages,
  Loader2,
  Send,
  Sparkles,
  Volume2,
  GraduationCap,
  MessageSquare,
  AlertCircle,
  X,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { learningService, speakText, stopSpeaking } from '../../services/learningService';
import { API_BASE_URL } from '../../services/apiClient';
import styles from './Learning.module.css';

const EMPTY_OVERVIEW = {
  tasks: [],
  doubts: [],
  glossary: [],
};

const formatDue = (value) => {
  if (!value) return 'No due date';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const statusLabel = (status) =>
  ({
    open: 'Open',
    escalated: 'With teacher',
    answered: 'Answered',
    resolved: 'Resolved',
    pending: 'To do',
    submitted: 'Submitted',
    late: 'Late',
    graded: 'Graded',
  }[status] || status);

const kindLabel = (kind) =>
  ({
    activity: 'Class activity',
    quiz: 'Quiz',
    test: 'Weekend test',
  }[kind] || 'Class activity');

export const DoubtComposer = ({ context = {}, compact = false, onCreated, initialDoubts = [] }) => {
  const [activeTab, setActiveTab] = useState('ask'); // 'ask' | 'history'
  const [question, setQuestion] = useState('');
  const [details, setDetails] = useState('');
  const [photo, setPhoto] = useState(null);
  const [escalate, setEscalate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [doubts, setDoubts] = useState(initialDoubts);
  const [loadingDoubts, setLoadingDoubts] = useState(false);
  const [escalatingId, setEscalatingId] = useState(null);

  // Sync initialDoubts if prop updates
  useEffect(() => {
    if (initialDoubts && initialDoubts.length > 0) {
      setDoubts(initialDoubts);
    }
  }, [initialDoubts]);

  // Fetch doubts for history tab
  const fetchDoubts = useCallback(async () => {
    setLoadingDoubts(true);
    try {
      const data = await learningService.getDoubts();
      if (Array.isArray(data)) {
        setDoubts(data);
      }
    } catch {
      // Keep existing doubts if fetch fails
    } finally {
      setLoadingDoubts(false);
    }
  }, []);

  useEffect(() => {
    fetchDoubts();
  }, [fetchDoubts]);

  const submit = async (event) => {
    event.preventDefault();
    if (question.trim().length < 8) {
      setMessage('Please describe your doubt in at least 8 characters.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await learningService.askDoubt({
        question: question.trim(),
        details: details.trim(),
        photo,
        escalate,
        ...context,
      });

      const newDoubt = result?.doubt;
      if (newDoubt) {
        setDoubts((prev) => [newDoubt, ...prev]);
        onCreated?.(newDoubt);
      } else {
        fetchDoubts();
      }

      setQuestion('');
      setDetails('');
      setPhoto(null);
      setEscalate(false);
      setMessage(
        escalate
          ? 'Sent to your teacher for escalation.'
          : 'Doubt posted. A teacher can review it from the learning desk.'
      );
    } catch (error) {
      setMessage(error?.response?.data?.error || 'Could not post your doubt. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleEscalate = async (doubtId) => {
    setEscalatingId(doubtId);
    try {
      const res = await learningService.escalateDoubt(doubtId);
      if (res?.doubt) {
        setDoubts((prev) =>
          prev.map((d) => (d.id === doubtId ? { ...d, status: 'escalated' } : d))
        );
      }
    } catch (err) {
      console.warn('Could not escalate doubt:', err?.message);
    } finally {
      setEscalatingId(null);
    }
  };

  const filteredDoubts = useMemo(() => {
    if (!context?.chapterId) return doubts;
    // Show doubts for this chapter first, or all doubts
    return doubts;
  }, [doubts, context?.chapterId]);

  return (
    <div className={`${styles.card} ${compact ? styles.compactCard : ''}`}>
      <div className={styles.cardHead}>
        <div className={styles.cardHeadLeft}>
          <span className={`${styles.iconBox} ${styles.iconPeach}`}>
            <HelpCircle size={18} />
          </span>
          <div>
            <h3 className={styles.cardTitle}>Academic Doubts</h3>
            <p className={styles.cardSubtitle}>
              {activeTab === 'ask'
                ? 'Ask questions about this lesson — a teacher will review it.'
                : 'Your previously asked questions and teacher responses.'}
            </p>
          </div>
        </div>

        {/* Tab switch: Ask vs History */}
        <div className={styles.tabGroup}>
          <button
            type="button"
            className={`${styles.tabButton} ${activeTab === 'ask' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('ask')}
          >
            <Send size={12} />
            <span>Ask a Doubt</span>
          </button>
          <button
            type="button"
            className={`${styles.tabButton} ${activeTab === 'history' ? styles.tabButtonActive : ''}`}
            onClick={() => {
              setActiveTab('history');
              fetchDoubts();
            }}
          >
            <History size={12} />
            <span>Questions History</span>
            {filteredDoubts.length > 0 && (
              <span className={styles.tabCountBadge}>{filteredDoubts.length}</span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'ask' ? (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <textarea
            className={styles.input}
            rows={compact ? 2 : 3}
            placeholder="e.g. Why can't the denominator in a rational expression be zero?"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          {!compact && (
            <textarea
              className={styles.input}
              rows={2}
              placeholder="What step did you get stuck on? (optional)"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          )}

          <div className={styles.formRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label className={styles.fileButton}>
                <Camera size={14} />
                <span>{photo ? photo.name : 'Add photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setPhoto(event.target.files?.[0] || null)}
                />
              </label>
              {photo && (
                <button
                  type="button"
                  className={styles.removePhotoBtn}
                  onClick={() => setPhoto(null)}
                  title="Remove photo"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={escalate}
                onChange={(event) => setEscalate(event.target.checked)}
              />
              <span>Escalate to teacher</span>
            </label>
          </div>

          <button type="submit" className={styles.primaryButton} disabled={busy}>
            {busy ? <Loader2 size={14} className={styles.spin} /> : <Send size={14} />}
            <span>{busy ? 'Posting…' : 'Post doubt'}</span>
          </button>
          {message && (
            <div className={styles.feedback}>
              <CheckCircle2 size={14} />
              <span>{message}</span>
            </div>
          )}
        </form>
      ) : (
        <div className={styles.historyList}>
          {loadingDoubts && doubts.length === 0 ? (
            <div className={styles.emptyHistory}>
              <Loader2 size={24} className={styles.spin} style={{ color: '#b95d3f' }} />
              <p className={styles.emptySubtitle}>Loading your asked questions…</p>
            </div>
          ) : filteredDoubts.length === 0 ? (
            <div className={styles.emptyHistory}>
              <div className={styles.emptyIcon}>
                <MessageSquare size={20} />
              </div>
              <h4 className={styles.emptyTitle}>No questions asked yet</h4>
              <p className={styles.emptySubtitle}>
                Have a doubt while reading this lesson? Click "Ask a Doubt" to get help from your teachers.
              </p>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setActiveTab('ask')}
                style={{ marginTop: '6px' }}
              >
                <HelpCircle size={14} /> Ask your first question
              </button>
            </div>
          ) : (
            filteredDoubts.map((item) => {
              const statusChipClass =
                item.status === 'answered'
                  ? styles.chipAnswered
                  : item.status === 'escalated'
                  ? styles.chipEscalated
                  : item.status === 'resolved'
                  ? styles.chipResolved
                  : styles.chipOpen;

              const fullPhotoUrl = item.photoUrl
                ? item.photoUrl.startsWith('http')
                  ? item.photoUrl
                  : `${API_BASE_URL}${item.photoUrl}`
                : null;

              return (
                <div key={item.id} className={styles.historyItem}>
                  <div className={styles.historyTop}>
                    <p className={styles.historyQuestion}>{item.question}</p>
                    <span className={`${styles.chip} ${statusChipClass}`}>
                      {statusLabel(item.status)}
                    </span>
                  </div>

                  {item.details && <p className={styles.historyDetails}>{item.details}</p>}

                  <div className={styles.historyMeta}>
                    <span>
                      <Clock size={11} /> {formatDate(item.createdAt)}
                    </span>
                    {fullPhotoUrl && (
                      <a
                        href={fullPhotoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.photoPreviewRow}
                      >
                        <Camera size={12} />
                        <span>View Photo</span>
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>

                  {item.teacherNote && (
                    <div className={styles.teacherReplyBox}>
                      <div className={styles.teacherReplyHeader}>
                        <GraduationCap size={14} />
                        <span>Teacher's Answer</span>
                        {item.answeredAt && (
                          <span style={{ fontSize: '10px', color: '#15803d', marginLeft: 'auto' }}>
                            {formatDate(item.answeredAt)}
                          </span>
                        )}
                      </div>
                      <p className={styles.teacherReplyText}>{item.teacherNote}</p>
                    </div>
                  )}

                  {item.status === 'open' && (
                    <button
                      type="button"
                      className={styles.escalateActionBtn}
                      disabled={escalatingId === item.id}
                      onClick={() => handleEscalate(item.id)}
                    >
                      {escalatingId === item.id ? (
                        <Loader2 size={11} className={styles.spin} />
                      ) : (
                        <Send size={11} />
                      )}
                      <span>Escalate to teacher</span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

const TaskInboxCard = ({ tasks, onSubmit }) => {
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const submit = async (task) => {
    if (!(notes[task.id] || '').trim()) return;
    setBusyId(task.id);
    try {
      await onSubmit(task.id, notes[task.id].trim());
      setNotes((current) => ({ ...current, [task.id]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.cardHeadLeft}>
          <span className={`${styles.iconBox} ${styles.iconLavender}`}>
            <BookOpen size={18} />
          </span>
          <div>
            <h3 className={styles.cardTitle}>Teacher task inbox</h3>
            <p className={styles.cardSubtitle}>Assignments with due dates from your teacher.</p>
          </div>
        </div>
      </div>

      {tasks.length === 0 ? (
        <p className={styles.muted}>No assignments yet. Your teacher's tasks will appear here.</p>
      ) : (
        <div className={styles.taskList}>
          {tasks.slice(0, 5).map((task) => {
            const done = ['submitted', 'graded'].includes(task.status) || Boolean(task.submittedAt);
            return (
              <div key={task.id} className={styles.taskItem}>
                <div className={styles.taskTop}>
                  <strong>{task.title}</strong>
                  <span className={`${styles.chip} ${done ? styles.chipDone : styles.chipDue}`}>
                    {statusLabel(task.status)}
                  </span>
                </div>
                <div className={styles.taskMeta}>
                  <span>{kindLabel(task.kind)}</span>
                  {task.subjectName && <span>{task.subjectName}</span>}
                  <span>
                    <Clock size={12} /> Due {formatDue(task.dueAt)}
                  </span>
                </div>
                {task.description && <p className={styles.taskDescription}>{task.description}</p>}
                {!done && (
                  <div className={styles.taskSubmit}>
                    <input
                      className={styles.input}
                      placeholder="Add a short submission note"
                      value={notes[task.id] || ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [task.id]: event.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className={styles.smallButton}
                      disabled={busyId === task.id || !(notes[task.id] || '').trim()}
                      onClick={() => submit(task)}
                    >
                      {busyId === task.id ? <Loader2 size={13} className={styles.spin} /> : <CheckCircle2 size={13} />}
                      Submit
                    </button>
                  </div>
                )}
                {task.feedback && <p className={styles.feedback}>Teacher: {task.feedback}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LearningHub = ({ context = {} }) => {
  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const refresh = async () => {
    try {
      const data = await learningService.getOverview();
      setOverview({ ...EMPTY_OVERVIEW, ...data });
    } catch {
      // Keep empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    return () => stopSpeaking();
  }, []);

  const submitTask = async (id, note) => {
    try {
      await learningService.submitTask(id, note);
      await refresh();
      setMessage('Assignment submitted.');
    } catch (error) {
      setMessage(error?.response?.data?.error || 'Could not submit the assignment.');
    }
  };

  return (
    <section className={styles.hub}>
      <div className={styles.hubHeader}>
        <div>
          <h2 className={styles.hubTitle}>Your learning space</h2>
          <p className={styles.hubSubtitle}>
            Academic doubts, teacher assignments and question history.
          </p>
        </div>
        {loading && <Loader2 size={18} className={styles.spin} />}
      </div>
      {message && <p className={styles.hubMessage}>{message}</p>}
      <div className={styles.hubGrid}>
        <TaskInboxCard tasks={overview.tasks || []} onSubmit={submitTask} />
        <DoubtComposer
          context={context}
          initialDoubts={overview.doubts || []}
          onCreated={(doubt) =>
            setOverview((current) => ({ ...current, doubts: [doubt, ...(current.doubts || [])] }))
          }
        />
      </div>
    </section>
  );
};

export const ReaderTools = ({ text, entries = [], context = {} }) => {
  const [language, setLanguage] = useState('en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const toggleSpeech = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      const ok = speakText(text, language);
      setIsSpeaking(ok);
    }
  };

  return (
    <div className={styles.readerToolsSection}>
      {/* Top Utility Bar: Audio reading controls and glossary terms count */}
      <div className={styles.readerTopBar}>
        <div className={styles.audioControlsGroup}>
          <button
            type="button"
            className={`${styles.toolButton} ${isSpeaking ? styles.toolButtonActive : ''}`}
            onClick={toggleSpeech}
            title={isSpeaking ? 'Pause reading aloud' : 'Read this lesson aloud'}
          >
            <Headphones size={15} />
            <span>{isSpeaking ? 'Stop Listening' : 'Listen'}</span>
          </button>
          <button
            type="button"
            className={styles.toolButton}
            onClick={() => {
              stopSpeaking();
              setIsSpeaking(false);
              setLanguage((current) => (current === 'en-IN' ? 'hi-IN' : 'en-IN'));
            }}
            title="Switch read-aloud language"
          >
            <Languages size={15} />
            <span>{language === 'en-IN' ? 'English Voice' : 'हिंदी Voice'}</span>
          </button>
        </div>

        {entries.length > 0 && (
          <div className={styles.glossaryBadge}>
            <Sparkles size={13} className={styles.glossaryIcon} />
            <span>{entries.length} glossary terms available as tooltips</span>
          </div>
        )}
      </div>

      {/* Clean full-width doubt card with Ask and History tabs */}
      <div className={styles.readerDoubtWrapper}>
        <DoubtComposer context={context} compact />
      </div>
    </div>
  );
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const GlossaryText = ({ text, entries = [], onSpeak }) => {
  const parts = useMemo(() => {
    if (!text || entries.length === 0) return [text];
    const terms = entries.map((entry) => entry.term).sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
    return text.split(pattern);
  }, [text, entries]);

  if (entries.length === 0) return <>{text}</>;

  return (
    <>
      {parts.map((part, index) => {
        const entry = entries.find((item) => item.term.toLowerCase() === part.toLowerCase());
        if (!entry) return <React.Fragment key={index}>{part}</React.Fragment>;
        return (
          <span
            key={index}
            className={styles.glossaryTerm}
            title={`${entry.term}\n${entry.english}\n${entry.hindi}`}
            onClick={() => onSpeak?.(`${entry.term}. ${entry.english}`)}
          >
            {part}
          </span>
        );
      })}
    </>
  );
};
