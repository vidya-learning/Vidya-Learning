import React, { useState } from 'react';
import { Check, Loader2, UserPlus, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/apiClient';
import styles from './SiblingSwitcherModal.css';

const initials = (name) =>
  String(name || 'S')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'S';

export const SiblingSwitcherModal = ({ isOpen, onClose }) => {
  const { siblings, switchingSibling, switchSibling, linkSibling, unlinkSibling } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setError('');
    setShowAddForm(false);
    setEmail('');
    setPassword('');
    onClose();
  };

  const handleSwitch = async (studentId, isCurrent) => {
    if (isCurrent) {
      handleClose();
      return;
    }
    setError('');
    setBusyId(studentId);
    try {
      await switchSibling(studentId);
      handleClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not switch child account.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleLink = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter your child's student email and password.");
      return;
    }
    setError('');
    setBusyId('add');
    try {
      await linkSibling(trimmedEmail, password);
      handleClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not link child account.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (studentId) => {
    setError('');
    setBusyId(`remove-${studentId}`);
    try {
      await unlinkSibling(studentId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not remove child.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Switch child">
      <div className={styles.modal}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Switch Child</h2>
            <p className={styles.subtitle}>
              Manage multiple children from one parent sign-in.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className={styles.closeBtn}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {error ? <div className={styles.errorBox}>{error}</div> : null}

        <div className={styles.list}>
          {siblings.map((child) => {
            const meta = [
              child.className || (child.grade ? `Class ${child.grade}` : null),
              child.section ? `Sec ${child.section}` : null,
              child.schoolName,
            ]
              .filter(Boolean)
              .join(' • ');
            const isBusy = busyId === child.id || (switchingSibling && busyId === child.id);

            return (
              <div
                key={child.id}
                className={`${styles.childRow} ${child.isCurrent ? styles.childRowActive : ''}`}
              >
                <button
                  type="button"
                  onClick={() => handleSwitch(child.id, child.isCurrent)}
                  disabled={Boolean(busyId)}
                  className={styles.childMain}
                >
                  <div
                    className={`${styles.childAvatar} ${
                      child.isCurrent ? styles.childAvatarActive : ''
                    }`}
                  >
                    {initials(child.name)}
                  </div>
                  <div className={styles.childInfo}>
                    <span className={styles.childName}>{child.name}</span>
                    <span className={styles.childMeta}>{meta || child.email}</span>
                  </div>
                  {isBusy ? (
                    <Loader2 size={16} className={styles.spinner} />
                  ) : child.isCurrent ? (
                    <span className={styles.activeBadge}>
                      <Check size={12} /> Active
                    </span>
                  ) : (
                    <span className={styles.switchPill}>Switch</span>
                  )}
                </button>

                {!child.isCurrent ? (
                  <button
                    type="button"
                    onClick={() => handleRemove(child.id)}
                    disabled={Boolean(busyId)}
                    className={styles.removeBtn}
                    title={`Remove ${child.name}`}
                    aria-label={`Remove ${child.name}`}
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {showAddForm ? (
          <form onSubmit={handleLink} className={styles.addForm}>
            <h3 className={styles.addTitle}>Add Another Child</h3>
            <p className={styles.addHint}>
              Verify their student email and password once to switch anytime in one click.
            </p>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Child's email (e.g. diya.student@vidya.test)"
              className={styles.input}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={styles.input}
            />
            <div className={styles.formActions}>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setError('');
                }}
                disabled={Boolean(busyId)}
                className={styles.cancelBtn}
              >
                Cancel
              </button>
              <button type="submit" disabled={Boolean(busyId)} className={styles.submitBtn}>
                {busyId === 'add' ? 'Linking…' : 'Link & Switch'}
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className={styles.addTriggerBtn}
          >
            <UserPlus size={16} />
            <span>Add Another Child</span>
          </button>
        )}
      </div>
    </div>
  );
};
