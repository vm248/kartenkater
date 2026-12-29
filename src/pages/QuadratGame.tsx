import { useState } from 'react';
import { useBackButton } from '../useBackButton';
import { Grid3x3, Check, X, RotateCcw, RotateCw, Clock, Beer } from 'lucide-react';
import type { QuadratRoom, QCell } from '../quadratTypes';
import { isAvailable, COMPARISON, getQuadratGuessOptions, impossibleQuadratOptions } from '../quadratLogic';
import { cardLabel } from '../gameLogic';
import { makeQuadratGuess, giveSip, finishSipDistribution, restartQuadratGame, passQuadratTurn, confirmQuadratDrink } from '../quadratActions';
import { useAction } from '../useAction';
import { playerColor } from '../playerColors';
import CardComponent from '../components/CardComponent';
import Confetti from '../components/Confetti';

interface Props {
  room: QuadratRoom;
  playerId: string;
  isLocalMode?: boolean;
}

function sipsLabel(n: number): string {
  return `${n} ${n === 1 ? 'Schluck' : 'Schlücke'}`;
}

/** Who got how many sips from the winner – visible to everyone. */
function SipsSummary({ room }: { room: QuadratRoom }) {
  const entries = room.playerOrder
    .map(id => ({ id, n: room.sipsGiven?.[id] ?? 0 }))
    .filter(e => e.n > 0);
  if (entries.length === 0) return null;
  return (
    <ul className="player-list" style={{ marginTop: 8 }}>
      {entries.map(({ id, n }) => (
        <li key={id}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="player-dot" style={{ background: playerColor(room.playerOrder, id) }} />
            {room.players[id]?.name}
          </span>
          <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {sipsLabel(n)} <Beer size={13} strokeWidth={2} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ComparisonDisplay({ cell, grid }: { cell: QCell; grid: QCell[] }) {
  const comp = COMPARISON[cell.index];
  if (cell.type === 'S') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, opacity: 0.7 }}>Vergleichskarte:</span>
        <CardComponent card={grid[comp as number].card} small />
      </div>
    );
  }
  if (cell.type === 'M') {
    const [p1, p2] = comp as [number, number];
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, opacity: 0.7 }}>Grenzen:</span>
        <CardComponent card={grid[p1].card} small />
        <span style={{ opacity: 0.8 }}>–</span>
        <CardComponent card={grid[p2].card} small />
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 13, opacity: 0.7 }}>Vergleichskarte:</span>
      <CardComponent card={grid[comp as number].card} small />
    </div>
  );
}

export default function QuadratGame({ room, playerId, isLocalMode }: Props) {
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const { busy: loading, run } = useAction();
  const [passPopup, setPassPopup] = useState(false);
  useBackButton(passPopup, () => setPassPopup(false));
  const [flipped, setFlipped] = useState(false);

  const { status, grid, currentPlayerIndex, playerOrder, streak, lastAction, players, awaitingDrinkConfirm } = room;
  const isHost = isLocalMode || room.hostId === playerId;

  // --- Distributing phase ---
  if (status === 'distributing') {
    const isWinner = room.winnerId === playerId;
    return (
      <>
        <Confetti />
        <div className="game-area split-play half">
          <div className="split-board">
          <h1><Grid3x3 size={22} strokeWidth={1.75} /> Das Fenster</h1>
          {!room.isLocal && (
            <p style={{ textAlign: 'center', fontSize: 12, opacity: 0.8, margin: '-8px 0 8px', letterSpacing: 2, fontWeight: 600 }}>
              {room.id}
            </p>
          )}
          <div className="info-box">
            <p style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
              {room.winnerName} hat das Quadrat gelöst!
            </p>
            {isWinner && (
              <p style={{ margin: 0, opacity: 0.8 }}>Verteile deine 10 Schlücke!</p>
            )}
          </div>
          {isWinner && (
            <p style={{ textAlign: 'center', fontWeight: 700, fontSize: 18 }}>
              Noch {sipsLabel(room.sipsRemaining)}
            </p>
          )}
          </div>

          <div className="split-actions">
          {isWinner && (
            <>
              <ul className="player-list">
                {playerOrder.filter(id => id !== playerId).map(id => {
                  const color = playerColor(playerOrder, id);
                  const given = room.sipsGiven?.[id] ?? 0;
                  return (
                    <li key={id}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="player-dot" style={{ background: color }} />
                        {players[id]?.name}
                        {given > 0 && (
                          <span className="badge" style={{ background: '#C01818', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            {given}× <Beer size={10} strokeWidth={2} />
                          </span>
                        )}
                      </span>
                      <button
                        style={{ width: 'auto', padding: '6px 16px', margin: 0, fontSize: 15 }}
                        onClick={() => run(() => giveSip(room, id))}
                        aria-label={`${players[id]?.name} einen Schluck geben`}
                        disabled={room.sipsRemaining <= 0 || loading}
                      >
                        +1
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="split-dock">
                <button onClick={() => run(() => finishSipDistribution(room))} disabled={loading} style={{ marginTop: 8 }}>
                  {room.sipsRemaining > 0 ? `Fertig (${room.sipsRemaining} übrig)` : 'Fertig'}
                </button>
              </div>
            </>
          )}

          {!isWinner && (
            <>
              <div className="waiting-text">
                {room.winnerName} verteilt Schlücke… (noch {room.sipsRemaining})
              </div>
              <SipsSummary room={room} />
            </>
          )}
          </div>
        </div>
      </>
    );
  }

  // --- Finished phase ---
  if (status === 'finished') {
    return (
      <>
        <Confetti />
        <div className="game-area split-play half">
          <div className="split-board">
          <h1><Grid3x3 size={22} strokeWidth={1.75} /> Das Fenster</h1>
          {!room.isLocal && (
            <p style={{ textAlign: 'center', fontSize: 12, opacity: 0.8, margin: '-8px 0 8px', letterSpacing: 2, fontWeight: 600 }}>
              {room.id}
            </p>
          )}
          <div className="info-box">
            <p style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
              {room.winnerName} hat das Quadrat gelöst!
            </p>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 15 }}>Prost an alle!</p>
          </div>
          </div>
          <div className="split-actions">
          <SipsSummary room={room} />
          </div>
          <div className="split-dock">
          {isHost && (
            <button onClick={() => run(() => restartQuadratGame(room))} disabled={loading}>
              <RotateCcw size={15} /> Nochmal spielen
            </button>
          )}
          {!isHost && (
            <div className="waiting-text">Warte auf den Host…</div>
          )}
          </div>
        </div>
      </>
    );
  }

  // --- Playing phase ---
  if (!grid || grid.length === 0) {
    return <div className="game-area"><div className="waiting-text">Lade Spiel…</div></div>;
  }

  const currentPlayerId = playerOrder[currentPlayerIndex];
  const isMyTurn = currentPlayerId === playerId;

  async function handleGuess(guess: string) {
    if (selectedCell === null) return;
    const cell = selectedCell;
    await run(async () => {
      await makeQuadratGuess(room, cell, guess, playerId);
      setSelectedCell(null);
    });
  }

  const selectedCellData = selectedCell !== null ? grid[selectedCell] : null;

  async function handlePass() {
    await run(async () => {
      await passQuadratTurn(room, playerId);
      setPassPopup(false);
    });
  }

  async function handleConfirmDrink() {
    await run(() => confirmQuadratDrink(room, playerId));
  }

  const impossible = selectedCell !== null ? impossibleQuadratOptions(selectedCell, grid) : [];

  return (
    <div className="game-area split-play fenster">
      {passPopup && (
        <div className="overlay" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200,
        }}>
          <div style={{
            background: 'var(--card)', borderRadius: 18, padding: '28px 32px',
            textAlign: 'center', maxWidth: 300, width: '90%',
          }}>
            <Beer size={32} strokeWidth={1.5} color="var(--primary)" style={{ margin: '0 auto 8px' }} />
            <p style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>
              Verteile {sipsLabel(streak)}!
            </p>
            <p style={{ opacity: 0.8, fontSize: 14, margin: '0 0 20px' }}>
              Sag deinen Mitspielern wer trinken muss. Danach ist der nächste Spieler dran.
            </p>
            <button onClick={handlePass} disabled={loading}>Verteilt – weitergeben</button>
            <button className="secondary" onClick={() => setPassPopup(false)} disabled={loading}>Abbrechen</button>
          </div>
        </div>
      )}
      <div className="split-info">
      <h1><Grid3x3 size={22} strokeWidth={1.75} /> Das Fenster</h1>
      {!room.isLocal && (
        <p className="fenster-code" style={{ textAlign: 'center', fontSize: 12, opacity: 0.8, margin: '-8px 0 8px', letterSpacing: 2, fontWeight: 600 }}>
          {room.id}
        </p>
      )}

      {/* Turn + streak */}
      <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
        <h2 style={{ margin: 0 }}>
          {isMyTurn ? (isLocalMode ? `${players[currentPlayerId]?.name}, du bist dran!` : 'Du bist dran!') : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <Clock size={17} strokeWidth={2} /> {players[currentPlayerId]?.name}…
            </span>
          )}
        </h2>
        {streak > 0 && (
          <div style={{ marginTop: 6, fontSize: 14, opacity: 0.8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
            <Beer size={14} strokeWidth={2} /> {sipsLabel(streak)} zum Verteilen gesammelt
          </div>
        )}
      </div>

      {/* Last action feedback */}
      {lastAction && (
        <div key={JSON.stringify(lastAction)} className={`feedback ${lastAction.correct ? 'correct' : 'wrong'}`} style={{ marginBottom: '0.75rem' }}>
          {lastAction.correct
            ? <Check size={14} strokeWidth={2.5} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            : <X size={14} strokeWidth={2.5} style={{ verticalAlign: '-2px', marginRight: 5 }} />}
          {lastAction.playerName}: „{lastAction.guess}" – {cardLabel(lastAction.card)}
          {lastAction.compare?.length ? ` vs. ${lastAction.compare.map(cardLabel).join(' / ')}` : ''}
          {lastAction.correct ? ' – Richtig!' : ` – Falsch! ${lastAction.drinkCount}× trinken.`}
        </div>
      )}

      </div>

      {/* Grid */}
      <div className="split-board">
      <div className="fenster-grid" style={{
        transform: flipped ? 'rotate(180deg)' : undefined, transition: 'transform 0.35s',
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 5,
      }}>
        {grid.map((cell) => {
          if (cell.type === null) {
            return <div key={cell.index} className="fenster-gap" />;
          }

          if (cell.revealed) {
            const isCorner = cell.type === 'C';
            return (
              <div key={cell.index} style={{ display: 'inline-flex', lineHeight: 0 }}>
                <CardComponent card={cell.card} small slotClass={isCorner ? 'slot-corner' : undefined} />
              </div>
            );
          }

          const available = isMyTurn && !loading && !awaitingDrinkConfirm && isAvailable(cell.index, grid);
          const isSelected = selectedCell === cell.index;

          return (
            <div
              key={cell.index}
              onClick={() => available && setSelectedCell(cell.index)}
              style={{ cursor: available ? 'pointer' : 'default', display: 'inline-flex', lineHeight: 0 }}
            >
              <CardComponent
                card={null}
                faceDown
                small
                slotClass={isSelected ? 'slot-selected' : available ? 'slot-available' : 'slot-unavailable'}
              />
            </div>
          );
        })}
      </div>

      </div>

      <div className="split-actions">
      {/* Guess panel */}
      {selectedCellData && isMyTurn && !awaitingDrinkConfirm && (
        <div className="info-box" style={{ marginTop: '0.5rem' }}>
          <ComparisonDisplay cell={selectedCellData} grid={grid} />
          <div className="choices three" style={{ marginTop: '0.75rem' }}>
            {getQuadratGuessOptions(selectedCellData).map(opt => (
              <button
                key={opt}
                onClick={() => handleGuess(opt)}
                disabled={loading || impossible.includes(opt)}
                title={impossible.includes(opt) ? 'Kann hier nicht gewinnen' : undefined}
              >
                {opt}
              </button>
            ))}
          </div>
          {impossible.length > 0 && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', margin: '6px 0 0' }}>
              Ausgegraut: kann mit diesen Karten nicht richtig sein.
            </p>
          )}
          <button
            className="secondary"
            onClick={() => setSelectedCell(null)}
            disabled={loading}
            style={{ marginTop: 8 }}
          >
            Abbrechen
          </button>
        </div>
      )}

      {isMyTurn && !selectedCellData && !awaitingDrinkConfirm && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ opacity: 0.8, fontSize: 14, margin: '0 0 8px' }}>
            Tippe auf eine hervorgehobene Karte
          </p>
          {streak >= 1 && (
            <button
              className="secondary"
              onClick={() => setPassPopup(true)}
              disabled={loading}
              style={{ width: 'auto', margin: '0 auto', padding: '8px 20px' }}
            >
              Weitergeben ({sipsLabel(streak)} verteilen)
            </button>
          )}
        </div>
      )}

      {awaitingDrinkConfirm && (
        isMyTurn ? (
          <div style={{ textAlign: 'center', marginTop: '1rem' }}>
            <p style={{ fontWeight: 700, fontSize: 18, margin: '0 0 12px' }}>
              {sipsLabel(lastAction?.drinkCount ?? 0)} trinken!
            </p>
            <button onClick={handleConfirmDrink} disabled={loading}>
              <Check size={16} strokeWidth={2.5} /> Getrunken – Weiter!
            </button>
          </div>
        ) : (
          <div className="waiting-text">
            {players[currentPlayerId]?.name} trinkt {sipsLabel(lastAction?.drinkCount ?? 0)}…
          </div>
        )
      )}

      <button
        className="secondary"
        onClick={() => setFlipped(f => !f)}
        aria-pressed={flipped}
        style={{ width: 'auto', display: 'flex', margin: '10px auto 0', padding: '8px 18px', minHeight: 44, fontSize: 13 }}
      >
        <RotateCw size={14} strokeWidth={2} /> Spielfeld drehen
      </button>

      {/* Player list */}
      <div className="divider" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {playerOrder.map((id) => {
          const color = playerColor(playerOrder, id);
          const isCurrent = id === currentPlayerId;
          return (
            <div
              key={id}
              style={{
                display: 'flex', alignItems: 'center', gap: 5,
                background: 'var(--card-inner)',
                padding: '4px 10px', borderRadius: 20, fontSize: 13,
                border: isCurrent ? `2px solid ${color}` : '2px solid transparent',
                fontWeight: isCurrent ? 700 : 400,
              }}
            >
              <span className="player-dot" style={{ background: color }} />
              {players[id]?.name}
              {id === playerId && !isLocalMode && ' (Du)'}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}
