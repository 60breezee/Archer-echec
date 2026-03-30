function MoveHistory({ moves, collapsible = false, isOpen = true, onToggle }) {
  const rows = [];

  for (let index = 0; index < moves.length; index += 2) {
    rows.push({
      moveNumber: index / 2 + 1,
      white: moves[index]?.san || "",
      black: moves[index + 1]?.san || ""
    });
  }

  return (
    <section className="panel history-panel">
      <div className="panel__header">
        <p className="eyebrow">Historique</p>
        <div className="panel__header-actions">
          <strong>{moves.length} coups</strong>
          {collapsible && (
            <button type="button" className="panel-toggle" onClick={onToggle}>
              {isOpen ? "Masquer" : "Afficher"}
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="history-table">
          {rows.length ? (
            rows.map((row) => (
              <div key={row.moveNumber} className="history-row">
                <span>{row.moveNumber}.</span>
                <span>{row.white}</span>
                <span>{row.black}</span>
              </div>
            ))
          ) : (
            <p className="muted">Aucun coup joue pour le moment.</p>
          )}
        </div>
      )}
    </section>
  );
}

export default MoveHistory;
