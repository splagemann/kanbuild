import { findAllColumns, findColumnById } from '../models/column';
import {
  Card,
  CreateCardInput,
  UpdateCardInput,
  createCard,
  updateCard,
  deleteCard,
  findCardById,
  findCardsByColumn,
  moveCardToColumn,
  countActiveCardsInColumn,
} from '../models/card';
import { findJobsByCard, findLatestJobByCardAndStage, AgentJob } from '../models/agent-job';
import getDb from '../db';

export interface CardWithJob extends Card {
  latest_job: AgentJob | null;
}

export interface ColumnWithCards {
  id: string;
  name: string;
  wip_limit: number;
  position: number;
  agent_stage: string | null;
  cards: CardWithJob[];
}

function attachLatestJob(card: Card): CardWithJob {
  // Find the latest job for the card's current column stage
  const stages = ['plan', 'execute', 'deploy'] as const;
  for (const stage of stages) {
    const job = findLatestJobByCardAndStage(card.id, stage);
    if (job) return { ...card, latest_job: job };
  }
  return { ...card, latest_job: null };
}

export function getBoard(): ColumnWithCards[] {
  const columns = findAllColumns();
  return columns.map((col) => ({
    ...col,
    cards: findCardsByColumn(col.id).map(attachLatestJob),
  }));
}

export function createNewCard(input: CreateCardInput): CardWithJob {
  const card = createCard(input);
  return { ...card, latest_job: null };
}

export function editCard(id: string, input: UpdateCardInput): CardWithJob | null {
  const card = updateCard(id, input);
  if (!card) return null;
  return attachLatestJob(card);
}

export function removeCard(id: string): boolean {
  return deleteCard(id);
}

export function getCardJobs(cardId: string): AgentJob[] {
  return findJobsByCard(cardId);
}

export interface MoveResult {
  success: true;
  card: CardWithJob;
}

export interface MoveError {
  success: false;
  code: 'NOT_FOUND' | 'WIP_LIMIT' | 'INVALID_COLUMN';
  message: string;
  wip_limit?: number;
  current_count?: number;
}

export function moveCard(
  cardId: string,
  targetColumnId: string,
  position: number,
): MoveResult | MoveError {
  const db = getDb();

  // Use BEGIN IMMEDIATE to prevent race conditions on WIP check
  let result: MoveResult | MoveError = {
    success: false,
    code: 'NOT_FOUND',
    message: 'Card not found',
  };

  const txn = db.transaction(() => {
    const card = findCardById(cardId);
    if (!card) {
      result = { success: false, code: 'NOT_FOUND', message: 'Card not found' };
      return;
    }

    const targetColumn = findColumnById(targetColumnId);
    if (!targetColumn) {
      result = { success: false, code: 'INVALID_COLUMN', message: 'Column not found' };
      return;
    }

    // WIP limit check (only when moving to a different column)
    if (targetColumn.wip_limit > 0 && card.column_id !== targetColumnId) {
      const activeCount = countActiveCardsInColumn(targetColumnId);
      if (activeCount >= targetColumn.wip_limit) {
        result = {
          success: false,
          code: 'WIP_LIMIT',
          message: `The ${targetColumn.name} column already has an active card. Complete or move it before adding another.`,
          wip_limit: targetColumn.wip_limit,
          current_count: activeCount,
        };
        return;
      }
    }

    const moved = moveCardToColumn(cardId, targetColumnId, position);
    if (!moved) {
      result = { success: false, code: 'NOT_FOUND', message: 'Card not found' };
      return;
    }

    result = { success: true, card: attachLatestJob(moved) };
  });

  txn();
  return result;
}
