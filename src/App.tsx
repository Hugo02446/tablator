import { useEffect } from 'react';
import { useTablatorStore } from './store';
import { checkForUpdates } from './updater';
import GuestPanel from './components/GuestPanel';
import TableEditor from './components/TableEditor';
import TableNamesPanel from './components/TableNamesPanel';
import MultiTableView from './components/MultiTableView';
import PrintView from './components/PrintView';

export default function App() {
  const s = useTablatorStore();

  // Vérif silencieuse des mises à jour au démarrage (Tauri uniquement, no-op web)
  useEffect(() => {
    checkForUpdates(true);
  }, []);

  const handleImport = async (file: File) => {
    try {
      await s.importJSON(file);
      alert('Données importées.');
    } catch (err) {
      alert(
        'Import impossible : ' +
          (err instanceof Error ? err.message : 'fichier illisible.'),
      );
    }
  };

  const activeTables = s.tables.filter((t) => s.activeTableIds.includes(t.id));

  return (
    <>
    <div className="app">
      <header className="topbar">
        <h1>Tablator</h1>
        <span className="tagline">Plan de table du mariage</span>
      </header>

      <main className="layout">
        <TableNamesPanel
          tables={s.tables}
          guests={s.guests}
          activeTableIds={s.activeTableIds}
          onAddByName={s.addTableByName}
          onAddBulk={s.addTablesBulk}
          onSelect={s.selectTable}
          onDelete={s.deleteTable}
          onExport={s.exportJSON}
          onImport={handleImport}
          onExportPdf={() => window.print()}
        />
        <GuestPanel
          guests={s.guests}
          assignmentByGuest={s.assignmentByGuest}
          onAddGuest={s.addGuest}
          onAddBulk={s.addGuestsBulk}
          onRenameGuest={s.updateGuest}
          onRemoveGuest={s.removeGuest}
        />

        <div className="center">
          {activeTables.length === 0 && (
            <div className="placeholder">
              <p>Sélectionne une ou plusieurs tables à gauche.</p>
            </div>
          )}
          {activeTables.length === 1 && s.activeTable && (
            <TableEditor
              table={s.activeTable}
              guests={s.guests}
              assignmentByGuest={s.assignmentByGuest}
              onRename={(name) => s.updateTable(s.activeTable!.id, { name })}
              onSetSubtitle={(subtitle) => s.updateTable(s.activeTable!.id, { subtitle })}
              onSetShape={(shape) => s.updateTable(s.activeTable!.id, { shape })}
              onSetSeatCount={(n) => s.updateTable(s.activeTable!.id, { seatCount: n })}
              onToggleVertical={() =>
                s.updateTable(s.activeTable!.id, { vertical: !s.activeTable!.vertical })
              }
              onSetEndsPerSide={(n) =>
                s.updateTable(s.activeTable!.id, { endsPerSide: Math.max(0, n) })
              }
              onAssign={(seatIndex, guestId) => s.assignGuest(s.activeTable!.id, seatIndex, guestId)}
              onUnassign={(seatIndex) => s.unassignSeat(s.activeTable!.id, seatIndex)}
              onSwapWithTable={(fromTableId, fromSeatIdx, toSeatIdx) =>
                s.swapSeats(fromTableId, fromSeatIdx, s.activeTable!.id, toSeatIdx)
              }
              onRotate={(dir) => s.rotateSeats(s.activeTable!.id, dir)}
            />
          )}
          {activeTables.length > 1 && (
            <MultiTableView
              tables={activeTables}
              guests={s.guests}
              assignmentByGuest={s.assignmentByGuest}
              onAssign={(tableId, seatIndex, guestId) => s.assignGuest(tableId, seatIndex, guestId)}
              onUnassign={(tableId, seatIndex) => s.unassignSeat(tableId, seatIndex)}
              onSwapSeats={(tableAId, seatAIdx, tableBId, seatBIdx) =>
                s.swapSeats(tableAId, seatAIdx, tableBId, seatBIdx)
              }
            />
          )}
        </div>
      </main>
    </div>
    <PrintView tables={s.tables} guests={s.guests} />
    </>
  );
}
