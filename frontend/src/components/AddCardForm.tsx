import { useState, FormEvent } from 'react';

interface Props {
  onSubmit: (title: string, description: string) => Promise<void>;
}

export function AddCardForm({ onSubmit }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(title.trim(), description.trim());
      setTitle('');
      setDescription('');
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button className="add-card-trigger" onClick={() => setOpen(true)}>
        + Add idea
      </button>
    );
  }

  return (
    <form className="add-card-form" onSubmit={handleSubmit}>
      <input
        autoFocus
        className="add-card-title"
        placeholder="What do you want to build?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={280}
        required
      />
      <textarea
        className="add-card-description"
        placeholder="Describe your idea (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
      />
      <div className="add-card-actions">
        <button type="submit" disabled={submitting || !title.trim()}>
          {submitting ? 'Adding…' : 'Add idea'}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setTitle('');
            setDescription('');
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
