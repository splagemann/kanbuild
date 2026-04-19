import { useState } from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { Card as CardType, CardStatus } from '../types';
import { CardDetail } from './CardDetail';

interface Props {
  card: CardType;
  index: number;
  onDelete: (id: string) => void;
  onEdit: (id: string, title: string, description: string) => void;
}

const STATUS_LABELS: Record<CardStatus, string> = {
  idle: '',
  running: 'Working on it…',
  done: 'Done',
  failed: 'Something went wrong',
  'rate-limited': 'Paused — will resume shortly',
};

const STAGE_LABELS: Record<string, string> = {
  plan: 'Writing your feature plan…',
  execute: 'Building your feature…',
  deploy: 'Deploying your feature…',
};

function getStatusLabel(card: CardType): string {
  if (card.status === 'running' && card.latest_job?.stage) {
    return STAGE_LABELS[card.latest_job.stage] ?? STATUS_LABELS.running;
  }
  if (card.status === 'rate-limited' && card.latest_job?.retry_after) {
    const retryAt = new Date(card.latest_job.retry_after);
    const diffMs = retryAt.getTime() - Date.now();
    if (diffMs > 0) {
      const totalMins = Math.ceil(diffMs / 60000);
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      const timeStr = h > 0 ? `${h} h ${m} min` : `${m} min`;
      return `Paused — will resume in ${timeStr}`;
    }
  }
  return STATUS_LABELS[card.status] ?? '';
}

export function Card({ card, index, onDelete, onEdit }: Props) {
  const [showDetail, setShowDetail] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(card.title);

  function handleEditSubmit() {
    if (editTitle.trim()) {
      onEdit(card.id, editTitle.trim(), card.description);
    }
    setEditing(false);
  }

  const statusLabel = getStatusLabel(card);
  const isActive = card.status === 'running' || card.status === 'rate-limited';

  return (
    <Draggable draggableId={card.id} index={index}>
      {(provided, snapshot) => (
        <div
          className={`card ${isActive ? 'card--active' : ''} ${snapshot.isDragging ? 'card--dragging' : ''}`}
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
        >
          <div className="card__header">
            {editing ? (
              <input
                autoFocus
                className="card__title-input"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onBlur={handleEditSubmit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleEditSubmit();
                  if (e.key === 'Escape') setEditing(false);
                }}
                maxLength={280}
              />
            ) : (
              <span className="card__title" onDoubleClick={() => setEditing(true)}>
                {card.title}
              </span>
            )}
            <div className="card__actions">
              {!isActive && (
                <button
                  className="card__action card__action--edit"
                  onClick={() => setEditing(true)}
                  title="Edit"
                >
                  ✎
                </button>
              )}
              {card.latest_job && (
                <button
                  className="card__action card__action--detail"
                  onClick={() => setShowDetail(true)}
                  title="View details"
                >
                  ⋯
                </button>
              )}
              <button
                className="card__action card__action--delete"
                onClick={() => onDelete(card.id)}
                title="Delete"
              >
                ✕
              </button>
            </div>
          </div>

          {statusLabel && (
            <div className={`card__status card__status--${card.status}`}>{statusLabel}</div>
          )}

          {card.status === 'failed' && card.latest_job?.error && (
            <div className="card__error">
              Something went wrong. You can move this card back to Ideas and try again.
            </div>
          )}

          {showDetail && (
            <CardDetail card={card} onClose={() => setShowDetail(false)} />
          )}
        </div>
      )}
    </Draggable>
  );
}
