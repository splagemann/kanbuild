import { Droppable } from '@hello-pangea/dnd';
import { Column as ColumnType } from '../types';
import { Card } from './Card';
import { AddCardForm } from './AddCardForm';

interface Props {
  column: ColumnType;
  onAddCard: (title: string, description: string) => Promise<void>;
  onDeleteCard: (id: string) => void;
  onEditCard: (id: string, title: string, description: string) => void;
}

export function Column({ column, onAddCard, onDeleteCard, onEditCard }: Props) {
  const activeCount = column.cards.filter(
    (c) => c.status !== 'done' && c.status !== 'idle',
  ).length;
  const atLimit = column.wip_limit > 0 && activeCount >= column.wip_limit;

  return (
    <div className={`column ${atLimit ? 'column--at-limit' : ''}`}>
      <div className="column__header">
        <h2 className="column__name">{column.name}</h2>
        {column.wip_limit > 0 && (
          <span className={`column__wip-badge ${atLimit ? 'column__wip-badge--full' : ''}`}>
            {activeCount}/{column.wip_limit}
          </span>
        )}
      </div>

      <Droppable droppableId={column.id}>
        {(provided, snapshot) => (
          <div
            className={`column__cards ${snapshot.isDraggingOver ? 'column__cards--drag-over' : ''}`}
            ref={provided.innerRef}
            {...provided.droppableProps}
          >
            {column.cards.map((card, index) => (
              <Card
                key={card.id}
                card={card}
                index={index}
                onDelete={onDeleteCard}
                onEdit={onEditCard}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {column.id === 'ideas' && (
        <div className="column__footer">
          <AddCardForm onSubmit={onAddCard} />
        </div>
      )}
    </div>
  );
}
