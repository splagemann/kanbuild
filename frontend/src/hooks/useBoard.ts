import { useState, useCallback } from 'react';
import { BoardState, Card, Column, WsEvent } from '../types';
import { useWebSocket } from './useWebSocket';

function applyCardCreated(state: BoardState, card: Card): BoardState {
  return {
    columns: state.columns.map((col) =>
      col.id === card.column_id ? { ...col, cards: [...col.cards, card] } : col,
    ),
  };
}

function applyCardUpdated(state: BoardState, card: Card): BoardState {
  return {
    columns: state.columns.map((col) => ({
      ...col,
      cards: col.cards.map((c) => (c.id === card.id ? card : c)),
    })),
  };
}

function applyCardDeleted(state: BoardState, cardId: string): BoardState {
  return {
    columns: state.columns.map((col) => ({
      ...col,
      cards: col.cards.filter((c) => c.id !== cardId),
    })),
  };
}

function applyCardMoved(
  state: BoardState,
  cardId: string,
  fromColumn: string,
  toColumn: string,
  position: number,
): BoardState {
  let movedCard: Card | undefined;
  let nextState = {
    columns: state.columns.map((col) => {
      if (col.id === fromColumn) {
        const card = col.cards.find((c) => c.id === cardId);
        if (card) movedCard = card;
        return { ...col, cards: col.cards.filter((c) => c.id !== cardId) };
      }
      return col;
    }),
  };

  if (movedCard) {
    const updated = { ...movedCard, column_id: toColumn, position };
    nextState = {
      columns: nextState.columns.map((col) => {
        if (col.id === toColumn) {
          const cards = [...col.cards];
          cards.splice(position, 0, updated);
          return { ...col, cards };
        }
        return col;
      }),
    };
  }

  return nextState;
}

export function useBoard() {
  const [board, setBoard] = useState<BoardState>({ columns: [] });
  const [error, setError] = useState<string | null>(null);

  const handleEvent = useCallback((event: WsEvent) => {
    switch (event.type) {
      case 'board:snapshot': {
        const payload = event.payload as { columns: Column[] };
        setBoard({ columns: payload.columns });
        break;
      }
      case 'board:card_created': {
        const { card } = event.payload as { card: Card };
        setBoard((prev) => applyCardCreated(prev, card));
        break;
      }
      case 'board:card_updated': {
        const { card } = event.payload as { card: Card };
        setBoard((prev) => applyCardUpdated(prev, card));
        break;
      }
      case 'board:card_deleted': {
        const { card_id } = event.payload as { card_id: string };
        setBoard((prev) => applyCardDeleted(prev, card_id));
        break;
      }
      case 'board:card_moved': {
        const { card_id, from_column, to_column, position } = event.payload as {
          card_id: string;
          from_column: string;
          to_column: string;
          position: number;
        };
        setBoard((prev) => applyCardMoved(prev, card_id, from_column, to_column, position));
        break;
      }
      case 'agent:rate_limited': {
        const { card_id } = event.payload as { card_id: string };
        setBoard((prev) => ({
          columns: prev.columns.map((col) => ({
            ...col,
            cards: col.cards.map((c) =>
              c.id === card_id ? { ...c, status: 'rate-limited' as const } : c,
            ),
          })),
        }));
        break;
      }
      case 'agent:job_retrying': {
        const { card_id } = event.payload as { card_id: string };
        setBoard((prev) => ({
          columns: prev.columns.map((col) => ({
            ...col,
            cards: col.cards.map((c) =>
              c.id === card_id ? { ...c, status: 'running' as const } : c,
            ),
          })),
        }));
        break;
      }
    }
  }, []);

  useWebSocket(handleEvent);

  function optimisticallyMoveCard(
    cardId: string,
    fromColumn: string,
    toColumn: string,
    position: number,
  ) {
    setBoard((prev) => applyCardMoved(prev, cardId, fromColumn, toColumn, position));
  }

  return { board, setBoard, error, setError, optimisticallyMoveCard };
}
