import { useState } from 'react';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { useBoard } from '../hooks/useBoard';
import { Column } from './Column';
import { api } from '../services/api';

export function Board() {
  const { board, setBoard, setError, optimisticallyMoveCard } = useBoard();
  const [notification, setNotification] = useState<string | null>(null);

  function showNotification(message: string) {
    setNotification(message);
    setTimeout(() => setNotification(null), 4000);
  }

  async function handleAddCard(title: string, description: string) {
    try {
      await api.createCard(title, description);
    } catch {
      showNotification('Could not add your idea. Please try again.');
    }
  }

  async function handleDeleteCard(id: string) {
    try {
      await api.deleteCard(id);
    } catch {
      showNotification('Could not delete this card. Please try again.');
    }
  }

  async function handleEditCard(id: string, title: string, description: string) {
    try {
      await api.updateCard(id, { title, description });
    } catch {
      showNotification('Could not save your changes. Please try again.');
    }
  }

  async function handleDragEnd(result: DropResult) {
    const { draggableId, destination, source } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    // Apply optimistic update immediately so the card stays in its new position
    const previousBoard = board;
    optimisticallyMoveCard(draggableId, source.droppableId, destination.droppableId, destination.index);

    try {
      await api.moveCard(draggableId, destination.droppableId, destination.index);
    } catch (err: unknown) {
      // Revert to previous state on failure
      setBoard(previousBoard);
      const apiErr = err as Error & { body?: { message?: string; error?: string } };
      const msg =
        apiErr.body?.message ??
        apiErr.body?.error ??
        'Could not move this card. Please try again.';
      showNotification(msg);
      setError(msg);
    }
  }

  return (
    <div className="board">
      {notification && (
        <div className="board__notification" role="alert">
          {notification}
          <button onClick={() => setNotification(null)}>✕</button>
        </div>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="board__columns">
          {board.columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
              onEditCard={handleEditCard}
            />
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}
