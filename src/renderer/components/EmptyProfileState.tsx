import React, { useState } from 'react';

interface EmptyProfileStateProps {
  onCreateProfile: (name: string) => Promise<void>;
}

export const EmptyProfileState: React.FC<EmptyProfileStateProps> = ({ onCreateProfile }) => {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onCreateProfile(trimmed);
      setName('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="empty-state">
      <div className="empty-state-card">
        <h2 className="empty-state-title">No profile yet</h2>
        <p className="empty-state-desc">
          Create a profile to start tracking daily tasks. Each profile comes with its own sections,
          projects, and history.
        </p>
        <form className="empty-state-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="field-input"
            placeholder="Profile name (e.g. Work, Personal)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || submitting}>
            Create
          </button>
        </form>
      </div>
    </div>
  );
};
