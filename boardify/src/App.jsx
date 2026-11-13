import React, { useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Clock3, Plus, Search } from 'lucide-react';

const LABELS = ['Product', 'Research', 'Design', 'Marketing', 'Development', 'Team'];
const uid = () => Math.random().toString(36).slice(2, 9);
const newBoard = (name) => ({
  id: uid(),
  name,
  columns: ['Te doen', 'Bezig', 'Klaar'].map((title) => ({ id: uid(), title, cards: [] })),
});

/* ---------- Store (state + opslag in localStorage) ---------- */
const useStore = create(
  persist(
    immer((set) => {
      const first = newBoard('Mijn bord');
      const active = (s) => s.boards.find((b) => b.id === s.activeId) ?? s.boards[0];
      return {
        boards: [first],
        activeId: first.id,
        select: (id) => set((s) => { s.activeId = id; }),
        addBoard: (name) => set((s) => { const b = newBoard(name); s.boards.push(b); s.activeId = b.id; }),
        addColumn: (title) => set((s) => { active(s).columns.push({ id: uid(), title, cards: [] }); }),
        saveTask: (task, columnId) => set((s) => {
          const cols = active(s).columns;
          const target = cols.find((c) => c.id === columnId);
          const i = target.cards.findIndex((c) => c.id === task.id);
          if (i >= 0) { target.cards[i] = task; return; }
          cols.forEach((c) => { c.cards = c.cards.filter((x) => x.id !== task.id); });
          target.cards.push(task);
        }),
        removeTask: (id) => set((s) => {
          active(s).columns.forEach((c) => { c.cards = c.cards.filter((x) => x.id !== id); });
        }),
        move: (from, to) => set((s) => {
          const cols = active(s).columns;
          const [card] = cols.find((c) => c.id === from.droppableId).cards.splice(from.index, 1);
          cols.find((c) => c.id === to.droppableId).cards.splice(to.index, 0, card);
        }),
      };
    }),
    { name: 'boardify-v3' },
  ),
);

/* ---------- Modal (één formulier voor taak, bord en lijst) ---------- */
function Modal({ modal, columns, onClose }) {
  const { saveTask, removeTask, addBoard, addColumn } = useStore();
  const { type, card, columnId } = modal;
  const isTask = type === 'task';

  function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (type === 'board') addBoard(f.title);
    else if (type === 'column') addColumn(f.title);
    else saveTask({ ...f, id: card?.id ?? uid(), columnId: undefined }, f.columnId);
    onClose();
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="task-modal" role="dialog" aria-modal="true">
        <h2>{{ board: 'Nieuw bord', column: 'Nieuwe lijst' }[type] ?? (card ? 'Taak bijwerken' : 'Taak toevoegen')}</h2>
        <form onSubmit={submit}>
          <label className="field-label">Titel</label>
          <input name="title" className="text-input title-input" defaultValue={card?.title} autoFocus required />
          {isTask && (
            <>
              <label className="field-label">Beschrijving</label>
              <textarea name="description" className="text-input" rows="3" defaultValue={card?.description} />
              <div className="form-grid">
                <select name="label" className="text-input" defaultValue={card?.label}>{LABELS.map((l) => <option key={l}>{l}</option>)}</select>
                <select name="priority" className="text-input" defaultValue={card?.priority ?? 'Normaal'}>
                  {['Laag', 'Normaal', 'Hoog'].map((p) => <option key={p}>{p}</option>)}
                </select>
                <input name="due" type="date" className="text-input" defaultValue={card?.due} />
                <select name="columnId" className="text-input" defaultValue={columnId}>
                  {columns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </>
          )}
          <div className="modal-footer">
            {card && <button type="button" className="delete-button" onClick={() => { removeTask(card.id); onClose(); }}>Verwijderen</button>}
            <button type="button" className="cancel-button" onClick={onClose}>Annuleren</button>
            <button type="submit" className="primary-button">Opslaan</button>
          </div>
        </form>
      </section>
    </div>
  );
}

/* ---------- App ---------- */
export default function App() {
  const { boards, activeId, select, move } = useStore();
  const board = boards.find((b) => b.id === activeId) ?? boards[0];
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [onlyHigh, setOnlyHigh] = useState(false);
  const filtering = Boolean(search) || onlyHigh; // slepen staat uit tijdens filteren

  const visible = (column) =>
    column.cards.filter(
      (t) =>
        `${t.title} ${t.description} ${t.label}`.toLowerCase().includes(search.toLowerCase()) &&
        (!onlyHigh || t.priority === 'Hoog'),
    );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span>boardify</span></div>
        <div className="boards-heading">
          <span>JOUW BORDEN</span>
          <button type="button" aria-label="Nieuw bord" onClick={() => setModal({ type: 'board' })}><Plus size={16} /></button>
        </div>
        <nav className="board-nav">
          {boards.map((b) => (
            <button key={b.id} type="button" className={`board-link ${b.id === board.id ? 'current' : ''}`} onClick={() => select(b.id)}>{b.name}</button>
          ))}
        </nav>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <label className="search-box">
            <Search size={16} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Zoeken" aria-label="Zoek taken" />
          </label>
        </header>

        <section className="board-page">
          <div className="board-heading"><h1>{board.name}</h1></div>
          <div className="toolbar-actions">
            <button type="button" className={`tool-button ${onlyHigh ? 'tool-active' : ''}`} aria-pressed={onlyHigh} onClick={() => setOnlyHigh(!onlyHigh)}>Alleen hoge prioriteit</button>
            <button type="button" className="primary-button" onClick={() => setModal({ type: 'task', columnId: board.columns[0].id })}><Plus size={16} /> Taak toevoegen</button>
          </div>

          <div className="board-scroll">
            <DragDropContext onDragEnd={({ source, destination }) => destination && move(source, destination)}>
              <div className="board-columns">
                {board.columns.map((column) => {
                  const cards = visible(column);
                  return (
                    <Droppable droppableId={column.id} key={column.id}>
                      {(drop) => (
                        <section className="column" ref={drop.innerRef} {...drop.droppableProps}>
                          <div className="column-header">
                            <div className="column-title-group"><h2>{column.title}</h2><span className="column-count">{cards.length}</span></div>
                          </div>
                          <div className="cards-list">
                            {cards.map((card, i) => (
                              <Draggable key={card.id} draggableId={card.id} index={i} isDragDisabled={filtering}>
                                {(drag) => (
                                  <article
                                    className="task-card"
                                    ref={drag.innerRef}
                                    {...drag.draggableProps}
                                    {...drag.dragHandleProps}
                                    onClick={() => setModal({ type: 'task', columnId: column.id, card })}
                                  >
                                    <span className={`task-tag tag-${card.label.toLowerCase()}`}>{card.label}</span>
                                    <h3>{card.title}</h3>
                                    {card.description && <p className="card-description">{card.description}</p>}
                                    {card.due && (
                                      <span className="due-date">
                                        <Clock3 size={13} />
                                        {new Date(`${card.due}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}
                                      </span>
                                    )}
                                  </article>
                                )}
                              </Draggable>
                            ))}
                            {drop.placeholder}
                          </div>
                          <button type="button" className="add-task-link" onClick={() => setModal({ type: 'task', columnId: column.id })}><Plus size={15} /> Taak toevoegen</button>
                        </section>
                      )}
                    </Droppable>
                  );
                })}
                <button type="button" className="add-column-button" onClick={() => setModal({ type: 'column' })}><Plus size={16} /> Lijst toevoegen</button>
              </div>
            </DragDropContext>
          </div>
        </section>
      </main>

      {modal && <Modal modal={modal} columns={board.columns} onClose={() => setModal(null)} />}
    </div>
  );
}