import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Command,
  Filter,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

const storageKey = 'boardify-workspaces-v1';
const legacyStorageKey = 'boardify-board-v1';

const labelClasses = {
  Product: 'tag-product',
  Research: 'tag-research',
  Design: 'tag-design',
  Marketing: 'tag-marketing',
  Development: 'tag-development',
  Team: 'tag-team',
};

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyBoard(name = 'Mijn bord') {
  const id = createId('board');
  return {
    id,
    name,
    columns: [
      { id: `${id}-todo`, title: 'Te doen', color: 'mint', cards: [] },
      { id: `${id}-progress`, title: 'Bezig', color: 'orange', cards: [] },
      { id: `${id}-done`, title: 'Klaar', color: 'green', cards: [] },
    ],
  };
}

function readWorkspaceData() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored?.workspaces?.length) return stored;

    const legacyBoard = JSON.parse(localStorage.getItem(legacyStorageKey));
    const board = createEmptyBoard('Mijn bord');
    if (legacyBoard?.columns?.length) {
      board.columns = legacyBoard.columns.map((column) => ({
        ...column,
        cards: column.cards.map(({ members, ...card }) => card),
      }));
    }
    const workspace = { id: createId('workspace'), name: 'Mijn werkruimte', boards: [board] };
    return { workspaces: [workspace], activeWorkspaceId: workspace.id, activeBoardId: board.id };
  } catch {
    const board = createEmptyBoard();
    const workspace = { id: createId('workspace'), name: 'Mijn werkruimte', boards: [board] };
    return { workspaces: [workspace], activeWorkspaceId: workspace.id, activeBoardId: board.id };
  }
}

function App() {
  const [appData, setAppData] = useState(readWorkspaceData);
  const [search, setSearch] = useState('');
  const [filterHigh, setFilterHigh] = useState(false);
  const [modal, setModal] = useState(null);
  const [draggedCard, setDraggedCard] = useState(null);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

  const activeWorkspace = appData.workspaces.find((item) => item.id === appData.activeWorkspaceId) || appData.workspaces[0];
  const board = activeWorkspace?.boards.find((item) => item.id === appData.activeBoardId) || activeWorkspace?.boards[0] || createEmptyBoard();

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(appData));
  }, [appData]);

  function updateBoard(updater) {
    setAppData((current) => ({
      ...current,
      workspaces: current.workspaces.map((workspace) => workspace.id !== activeWorkspace.id ? workspace : {
        ...workspace,
        boards: workspace.boards.map((currentBoard) => currentBoard.id !== board.id ? currentBoard : updater(currentBoard)),
      }),
    }));
  }

  function selectWorkspace(workspaceId) {
    const workspace = appData.workspaces.find((item) => item.id === workspaceId);
    if (!workspace) return;
    setAppData((current) => ({ ...current, activeWorkspaceId: workspaceId, activeBoardId: workspace.boards[0]?.id || null }));
    setWorkspaceMenuOpen(false);
  }

  function selectBoard(boardId) {
    setAppData((current) => ({ ...current, activeBoardId: boardId }));
  }

  function createWorkspace(name) {
    const board = createEmptyBoard();
    const workspace = { id: createId('workspace'), name: name.trim(), boards: [board] };
    setAppData((current) => ({ ...current, workspaces: [...current.workspaces, workspace], activeWorkspaceId: workspace.id, activeBoardId: board.id }));
    setWorkspaceMenuOpen(false);
    setModal(null);
  }

  function createBoard(name) {
    const board = createEmptyBoard(name.trim());
    setAppData((current) => ({
      ...current,
      workspaces: current.workspaces.map((workspace) => workspace.id === activeWorkspace.id
        ? { ...workspace, boards: [...workspace.boards, board] }
        : workspace),
      activeBoardId: board.id,
    }));
    setModal(null);
  }

  const totalCards = useMemo(
    () => board.columns.reduce((total, column) => total + column.cards.length, 0),
    [board],
  );

  function saveTask(task, columnId) {
    updateBoard((current) => ({
      ...current,
      columns: current.columns.map((column) => ({
        ...column,
        cards: column.cards.filter((card) => card.id !== task.id),
      })).map((column) => column.id === columnId ? { ...column, cards: [...column.cards, task] } : column),
    }));
    setModal(null);
  }

  function removeTask(taskId) {
    updateBoard((current) => ({
      ...current,
      columns: current.columns.map((column) => ({
        ...column,
        cards: column.cards.filter((card) => card.id !== taskId),
      })),
    }));
    setModal(null);
  }

  function addColumn(title) {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    updateBoard((current) => ({
      ...current,
      columns: [...current.columns, { id: createId('list'), title: cleanTitle, color: 'mint', cards: [] }],
    }));
    setModal(null);
  }

  function moveCard(cardId, targetColumnId) {
    if (!cardId) return;
    updateBoard((current) => {
      let movingCard;
      const columns = current.columns.map((column) => ({
        ...column,
        cards: column.cards.filter((card) => {
          if (card.id === cardId) {
            movingCard = card;
            return false;
          }
          return true;
        }),
      }));
      return {
        ...current,
        columns: columns.map((column) => column.id === targetColumnId && movingCard
          ? { ...column, cards: [...column.cards, movingCard] }
          : column),
      };
    });
    setDraggedCard(null);
  }

  const activeColumnId = modal?.columnId || board.columns[0]?.id;
  const searchTerm = search.trim().toLowerCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#board" aria-label="Boardify startpagina">
          <span className="brand-mark"><LayoutGrid size={18} strokeWidth={2.5} /></span>
          <span>boardify</span>
        </a>

        <button className="workspace-switcher" type="button" aria-expanded={workspaceMenuOpen} onClick={() => setWorkspaceMenuOpen((open) => !open)}>
          <span className="workspace-avatar">{activeWorkspace.name.slice(0, 1).toUpperCase()}</span>
          <span className="workspace-copy"><strong>{activeWorkspace.name}</strong><small>Lokale werkruimte</small></span>
          <ChevronDown size={16} />
        </button>
        {workspaceMenuOpen && <div className="workspace-menu">
          <span className="workspace-menu-title">WERKRUIMTES</span>
          {appData.workspaces.map((workspace) => <button type="button" className={`workspace-option ${workspace.id === activeWorkspace.id ? 'selected' : ''}`} key={workspace.id} onClick={() => selectWorkspace(workspace.id)}><span className="workspace-option-mark">{workspace.name.slice(0, 1).toUpperCase()}</span>{workspace.name}</button>)}
          <button type="button" className="workspace-create" onClick={() => { setModal({ type: 'workspace' }); setWorkspaceMenuOpen(false); }}><Plus size={15} /> Werkruimte maken</button>
        </div>}

        <div className="boards-heading"><span>JOUW BORDEN</span><button type="button" aria-label="Nieuw bord" onClick={() => setModal({ type: 'board' })}><Plus size={16} /></button></div>
        <nav className="board-nav" aria-label="Borden">
          {activeWorkspace.boards.map((item) => <button type="button" className={`board-link ${item.id === board.id ? 'current' : ''}`} key={item.id} onClick={() => selectBoard(item.id)}><span className="board-dot coral-dot" />{item.name}</button>)}
        </nav>

        <div className="sidebar-bottom">
          <div className="local-storage-note"><span className="local-status-dot" /><span><strong>Privé opgeslagen</strong><small>Alleen in deze browser</small></span></div>
        </div>
      </aside>

      <main className="main-area" id="board">
        <header className="topbar">
          <div className="breadcrumb"><span>{activeWorkspace.name}</span><span className="crumb-slash">/</span><strong>{board.name}</strong></div>
          <div className="topbar-actions">
            <label className={`search-box ${search ? 'is-filled' : ''}`}>
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Zoeken" aria-label="Zoek taken" />
              {!search && <kbd><Command size={10} /> K</kbd>}
              {search && <button type="button" aria-label="Zoekopdracht wissen" onClick={() => setSearch('')}><X size={14} /></button>}
            </label>
          </div>
        </header>

        <section className="board-page">
          <div className="board-heading">
            <div className="board-title-wrap">
              <div className="title-eyebrow"><span className="board-dot coral-dot" /> {activeWorkspace.name.toUpperCase()}</div>
              <h1>{board.name}</h1>
              <p>Werk aan je taken en houd alles overzichtelijk op één plek.</p>
            </div>
            <div className="board-heading-actions">
              <button type="button" className="outline-button" onClick={() => setModal({ type: 'board' })}><Plus size={15} /> Nieuw bord</button>
            </div>
          </div>

          <div className="board-toolbar">
            <div className="view-tabs" role="tablist" aria-label="Bordweergave">
              <button type="button" className="view-tab selected"><LayoutGrid size={15} /> Bord</button>
              <button type="button" className="view-tab"><CalendarDays size={15} /> Planning</button>
              <button type="button" className="view-tab"><ArrowDownWideNarrow size={15} /> Tijdlijn</button>
            </div>
            <div className="toolbar-actions">
              <button type="button" className={`tool-button ${filterHigh ? 'tool-active' : ''}`} onClick={() => setFilterHigh((value) => !value)} aria-pressed={filterHigh}><Filter size={15} /> Filter{filterHigh && <span className="filter-dot" />}</button>
              <span className="toolbar-divider" />
              <button type="button" className="icon-button view-options" aria-label="Weergaveopties"><SlidersHorizontal size={17} /></button>
              <button type="button" className="primary-button" onClick={() => setModal({ type: 'task', columnId: activeColumnId })}><Plus size={16} /> Taak toevoegen</button>
            </div>
          </div>

          <div className="board-meta"><span><span className="live-dot" /> Alle wijzigingen opgeslagen</span><span>{totalCards} taken <span className="meta-separator">·</span> laatst bijgewerkt zojuist</span></div>

          <div className="board-scroll">
            <div className="board-columns">
              {board.columns.map((column) => {
                const cards = column.cards.filter((card) => {
                  const matchesSearch = !searchTerm || `${card.title} ${card.description} ${card.label}`.toLowerCase().includes(searchTerm);
                  return matchesSearch && (!filterHigh || card.priority === 'Hoog');
                });
                return (
                  <section
                    className={`column column-${column.color}`}
                    key={column.id}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => moveCard(draggedCard, column.id)}
                    aria-label={`${column.title}, ${cards.length} taken`}
                  >
                    <div className="column-header">
                      <div className="column-title-group"><span className="column-indicator" /><h2>{column.title}</h2><span className="column-count">{cards.length}</span></div>
                      <button type="button" className="column-menu" aria-label={`Opties voor ${column.title}`}><MoreHorizontal size={18} /></button>
                    </div>
                    <div className="cards-list">
                      {cards.map((card, index) => (
                        <article
                          className="task-card"
                          key={card.id}
                          draggable
                          onDragStart={() => setDraggedCard(card.id)}
                          onDragEnd={() => setDraggedCard(null)}
                          onClick={() => setModal({ type: 'task', columnId: column.id, card })}
                          style={{ '--card-index': index }}
                        >
                          <div className="card-topline"><span className={`task-tag ${labelClasses[card.label] || 'tag-product'}`}>{card.label}</span><button type="button" className="card-menu" aria-label="Taakopties" onClick={(event) => { event.stopPropagation(); setModal({ type: 'task', columnId: column.id, card }); }}><MoreHorizontal size={16} /></button></div>
                          <h3>{card.title}</h3>
                          {card.description && <p className="card-description">{card.description}</p>}
                          <div className="card-footer">
                            <div className="card-signals">
                              {card.due && <span className={`due-date ${card.priority === 'Hoog' && column.id !== 'done' ? 'due-soon' : ''}`}><Clock3 size={13} />{new Date(`${card.due}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</span>}
                              {card.checklist && <span className="checklist-count"><Check size={13} />{card.checklist}</span>}
                            </div>
                          </div>
                        </article>
                      ))}
                      {cards.length === 0 && <div className="empty-column">{searchTerm || filterHigh ? 'Geen taken gevonden' : 'Sleep hier een taak naartoe'}</div>}
                    </div>
                    <button type="button" className="add-task-link" onClick={() => setModal({ type: 'task', columnId: column.id })}><Plus size={15} /> Taak toevoegen</button>
                  </section>
                );
              })}
              <button type="button" className="add-column-button" onClick={() => setModal({ type: 'column' })}><Plus size={16} /> Lijst toevoegen</button>
            </div>
          </div>

          <footer className="board-footer"><span><Sparkles size={14} /> Werkruimte op dit apparaat</span><span>{board.name} <span className="meta-separator">·</span> {board.columns.length} lijsten</span></footer>
        </section>
      </main>

      {modal && <BoardModal modal={modal} columns={board.columns} onClose={() => setModal(null)} onSaveTask={saveTask} onRemoveTask={removeTask} onAddColumn={addColumn} onCreateWorkspace={createWorkspace} onCreateBoard={createBoard} />}
    </div>
  );
}

function BoardModal({ modal, columns, onClose, onSaveTask, onRemoveTask, onAddColumn, onCreateWorkspace, onCreateBoard }) {
  const isWorkspace = modal.type === 'workspace';
  const isBoard = modal.type === 'board';
  const isColumn = modal.type === 'column';
  const [title, setTitle] = useState(modal.card?.title || '');
  const [description, setDescription] = useState(modal.card?.description || '');
  const [label, setLabel] = useState(modal.card?.label || 'Product');
  const [priority, setPriority] = useState(modal.card?.priority || 'Normaal');
  const [due, setDue] = useState(modal.card?.due || '');
  const [columnId, setColumnId] = useState(modal.columnId || columns[0]?.id || '');

  function submit(event) {
    event.preventDefault();
    if (!title.trim()) return;
    if (isWorkspace) {
      onCreateWorkspace(title);
      return;
    }
    if (isBoard) {
      onCreateBoard(title);
      return;
    }
    if (isColumn) {
      onAddColumn(title);
      return;
    }
    onSaveTask({
      id: modal.card?.id || `task-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      label,
      priority,
      due,
      checklist: modal.card?.checklist || '',
    }, columnId);
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header">
          <div><span className="modal-kicker">{isWorkspace ? 'WERKRUIMTE' : isBoard ? 'BORD' : isColumn ? 'BORD INDELEN' : modal.card ? 'TAAK BEWERKEN' : 'NIEUWE TAAK'}</span><h2 id="modal-title">{isWorkspace ? 'Je werkruimte maken' : isBoard ? 'Een bord maken' : isColumn ? 'Een lijst toevoegen' : modal.card ? 'Taak bijwerken' : 'Een taak toevoegen'}</h2></div>
          <button className="icon-button" type="button" aria-label="Sluiten" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label" htmlFor="task-title">{isWorkspace ? 'Naam van je werkruimte' : isBoard ? 'Naam van je bord' : isColumn ? 'Naam van de lijst' : 'Taaktitel'}</label>
          <input id="task-title" className="text-input title-input" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isWorkspace ? 'Bijvoorbeeld: Mijn projecten' : isBoard ? 'Bijvoorbeeld: Website vernieuwen' : isColumn ? 'Bijvoorbeeld: Review' : 'Wat moet er gebeuren?'} required />
          {!isColumn && !isBoard && !isWorkspace && <>
            <label className="field-label" htmlFor="task-description">Beschrijving <span>OPTIONEEL</span></label>
            <textarea id="task-description" className="text-input description-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Voeg wat context toe..." rows="3" />
            <div className="form-grid">
              <div><label className="field-label" htmlFor="task-label">Label</label><select id="task-label" className="text-input" value={label} onChange={(event) => setLabel(event.target.value)}>{Object.keys(labelClasses).map((option) => <option key={option}>{option}</option>)}</select></div>
              <div><label className="field-label" htmlFor="task-priority">Prioriteit</label><select id="task-priority" className="text-input" value={priority} onChange={(event) => setPriority(event.target.value)}><option>Laag</option><option>Normaal</option><option>Hoog</option></select></div>
            </div>
            <div className="form-grid bottom-fields">
              <div><label className="field-label" htmlFor="task-due">Deadline</label><input id="task-due" className="text-input" type="date" value={due} onChange={(event) => setDue(event.target.value)} /></div>
              <div><label className="field-label" htmlFor="task-column">Lijst</label><select id="task-column" className="text-input" value={columnId} onChange={(event) => setColumnId(event.target.value)}>{columns.map((column) => <option value={column.id} key={column.id}>{column.title}</option>)}</select></div>
            </div>
          </>}
          <div className="modal-footer">
            {modal.card && !isColumn && !isBoard && !isWorkspace && <button type="button" className="delete-button" onClick={() => onRemoveTask(modal.card.id)}>Verwijderen</button>}
            <button type="button" className="cancel-button" onClick={onClose}>Annuleren</button>
            <button type="submit" className="primary-button" disabled={!title.trim()}>{isWorkspace ? 'Werkruimte maken' : isBoard ? 'Bord maken' : isColumn ? 'Lijst toevoegen' : 'Opslaan'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default App;
