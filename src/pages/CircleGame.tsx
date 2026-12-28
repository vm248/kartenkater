import { useState, useRef, useEffect } from 'react';
import { Circle, Crown, ThumbsUp, ChevronDown, ChevronUp } from 'lucide-react';
import type { CircleRoom } from '../circleTypes';
import {
  drawCard, confirmAction, useDaumen, restartCircleGame, customRuleFor,
} from '../circleActions';
import { haptic } from '../haptic';
import { isScreenFlipped } from '../useFlip';
import { useAction } from '../useAction';
import { cardAngle, polar } from '../circleLogic';
import { playerColor } from '../playerColors';

interface Props {
  room: CircleRoom;
  playerId: string;
  isLocalMode?: boolean;
}

const CARD_W = 22;
const CARD_H = 36;
const SIZE = 280;
const R = 88; // smaller radius → more natural card overlap
const CENTER = SIZE / 2;
// After this long the host may confirm for a player who doesn't react
const HOST_CONFIRM_AFTER_MS = 20000;
const CARD_NAMES: Record<string, string> = { B: 'Bube', D: 'Dame', K: 'König', A: 'Ass' };

function suitColor(suit: string): string {
  return suit === '♥' || suit === '♦' ? 'var(--red)' : 'var(--text)';
}

export default function CircleGame({ room, playerId, isLocalMode }: Props) {
  const isMyTurn = room.playerOrder[room.currentPlayerIndex] === playerId;
  const currentPlayerName = room.players[room.playerOrder[room.currentPlayerIndex]]?.name ?? '';
  const isDaumenKing = room.daumenKingId === playerId;
  // In local mode everyone shares one device, so any player can press the DK button
  const canUseDaumen = isLocalMode
    ? !!room.daumenKingId && room.daumenKingUses > 0
    : isDaumenKing && room.daumenKingUses > 0;

  const isHost = isLocalMode || room.hostId === playerId;
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const { busy, run } = useAction();
  const [waitedLong, setWaitedLong] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const pendingKey = room.pendingAction ? `${room.pendingAction.cardIndex}` : null;
  useEffect(() => { setSelectedIdx(null); }, [room.currentPlayerIndex, pendingKey]);

  // While waiting on someone else's card, offer the host fallback button after a while.
  // Measured on this device only: clocks of different phones may be minutes apart.
  const waitingOnOther = !!room.pendingAction && room.pendingAction.playerId !== playerId && isHost;
  useEffect(() => {
    setWaitedLong(false);
    if (!waitingOnOther) return;
    const t = setTimeout(() => setWaitedLong(true), HOST_CONFIRM_AFTER_MS);
    return () => clearTimeout(t);
  }, [waitingOnOther, pendingKey]);

  const customRuleEntries = Object.entries(room.cardRules ?? {}).filter(([, r]) => r.trim());

  function handleSvgClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!isMyTurn || room.pendingAction) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = SIZE / rect.width;
    const scaleY = SIZE / rect.height;
    // Screen turned upside down: tap coordinates are mirrored relative to the board
    const dir = isScreenFlipped() ? -1 : 1;
    const mx = dir * ((e.clientX - rect.left) * scaleX - CENTER);
    const my = dir * ((e.clientY - rect.top) * scaleY - CENTER);
    const dist = Math.sqrt(mx * mx + my * my);
    if (dist < 40 || dist > R + CARD_H / 2 + 8) return;

    let angle = Math.atan2(mx, -my) * (180 / Math.PI);
    if (angle < 0) angle += 360;

    let best = -1;
    let bestDiff = 360;
    for (let i = 0; i < room.cards.length; i++) {
      if (room.cards[i].drawn) continue;
      const a = ((cardAngle(i, room.cardAngles) % 360) + 360) % 360;
      let diff = Math.abs(a - angle);
      if (diff > 180) diff = 360 - diff;
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    if (best !== -1 && bestDiff < 12) {
      setSelectedIdx(prev => prev === best ? null : best);
    }
  }

  async function handleDraw() {
    if (selectedIdx === null) return;
    const idx = selectedIdx;
    haptic('light');
    await run(() => drawCard(room, idx, playerId));
  }

  // ---- Pending action overlay ----
  if (room.pendingAction) {
    const pa = room.pendingAction;
    const isActor = pa.playerId === playerId;
    const card = pa.card;
    const customRule = customRuleFor(room, card.value);
    const hostMayConfirm = !isActor && isHost && waitedLong;

    return (
      <div className="game-area circle-pending split-play card">
        <div className="circle-stack split-info">
        {/* Active Daumenking / queen rule stay visible – they still apply during this card */}
        {room.daumenKingId && (
          <DaumenBar room={room} canUseDaumen={canUseDaumen} />
        )}
        {room.lastQueenName && (
          <RuleBar queenName={room.lastQueenName} />
        )}

        </div>

        {/* Card display – flies up on mount */}
        <div className="circle-stack split-board">
        <div style={{
          width: 90, height: 130, borderRadius: 14,
          background: 'var(--card)', border: '2.5px solid var(--border)',
          boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 2,
          animation: 'cardFlyUp 0.42s cubic-bezier(0.34,1.56,0.64,1) both',
        }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: suitColor(card.suit), lineHeight: 1 }}>
            {String(card.value)}
          </div>
          <div style={{ fontSize: 22, color: suitColor(card.suit) }}>{card.suit}</div>
        </div>

        <p style={{ fontWeight: 700, fontSize: 16, margin: '4px 0 0', color: 'var(--text-muted)' }}>
          {pa.playerName} hat gezogen
        </p>
        </div>

        <div className="circle-stack split-actions">

        {/* Gap notice – just shown, no pre-warning */}
        {pa.createdGap && (
          <div style={{
            background: '#C01818', color: '#fff', borderRadius: 12,
            padding: '8px 18px', fontWeight: 800, fontSize: 15, textAlign: 'center',
          }}>
            Lücke gerissen – {pa.playerName} muss exen!
            <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.9, marginTop: 2 }}>Zusätzlich gilt die Karte:</div>
          </div>
        )}

        {/* Effect */}
        <div style={{
          background: 'var(--card-inner)', borderRadius: 14,
          padding: '14px 20px', textAlign: 'center', maxWidth: 300, width: '100%',
        }}>
          {customRule ? (
            <>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Eigene Regel!</p>
              <p style={{ margin: '8px 0 0', fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                {customRule}
              </p>
            </>
          ) : (
            <>
              {pa.type === 'number' && !pa.distribute && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Trink {pa.sips} {pa.sips === 1 ? 'Schluck' : 'Schlücke'}!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>Schwarze Karte – selbst trinken</p>
                </>
              )}
              {pa.type === 'number' && pa.distribute && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{pa.sips} Schlücke verteilen!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>Rote Karte – gib {pa.sips} Schlücke an andere</p>
                </>
              )}
              {pa.type === 'jack' && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Daumenking!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    {pa.playerName} ist jetzt Daumenking (3×)
                  </p>
                </>
              )}
              {pa.type === 'queen' && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Regelkarte!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    {pa.playerName} denkt sich eine Regel aus – gilt bis zur nächsten Dame.
                  </p>
                </>
              )}
              {pa.type === 'king' && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Kategorie!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    {pa.playerName} wählt eine Kategorie – reihum antworten, wer nicht kann trinkt.
                  </p>
                </>
              )}
              {pa.type === 'ace_normal' && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Ass #{room.acesDrawn}</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    Noch {4 - room.acesDrawn} Ass{4 - room.acesDrawn !== 1 ? 'e' : ''} bis zum Exen
                  </p>
                </>
              )}
              {pa.type === 'ace_ex' && (
                <>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>4. Ass – Exen!</p>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    {pa.playerName} muss das Glas leeren!
                  </p>
                </>
              )}
            </>
          )}
        </div>

        {(isActor || isLocalMode) && (
          <button style={{ maxWidth: 280 }} disabled={busy} onClick={() => { haptic(pa.createdGap ? 'error' : 'success'); run(() => confirmAction(room)); }}>
            {pa.type === 'number' && pa.distribute && !customRule ? 'Alles verteilt – weiter' : 'Verstanden – weiter'}
          </button>
        )}
        {!isActor && !isLocalMode && (
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
            Warte auf {pa.playerName}…
          </p>
        )}
        {hostMayConfirm && !isLocalMode && (
          <button className="secondary" style={{ maxWidth: 280 }} disabled={busy} onClick={() => run(() => confirmAction(room))}>
            Für {pa.playerName} weiter
          </button>
        )}
        </div>
      </div>
    );
  }

  // ---- Finished ----
  if (room.status === 'finished') {
    return (
      <div className="game-area split-play half" style={{ textAlign: 'center' }}>
        <div className="split-board" style={{ textAlign: 'center' }}>
        <Circle size={32} strokeWidth={1.5} style={{ color: 'var(--primary)', margin: '0 auto 8px', display: 'block', flexShrink: 0 }} />
        <h2 style={{ margin: '0 0 8px' }}>Alle Karten gezogen!</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '0 0 24px' }}>Das Spiel ist vorbei.</p>
        </div>
        <div className="split-actions">
        {isHost ? (
          <button disabled={busy} onClick={() => run(() => restartCircleGame(room))}>Neue Runde</button>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Warte auf den Host…</p>
        )}
        </div>
      </div>
    );
  }

  // ---- Main game board ----
  const drawnCount = room.cards.filter(c => c.drawn).length;
  const remaining = room.cards.length - drawnCount;

  return (
    <div className="game-area split-play circle">
      <div className="circle-stack split-info">

      {/* Persistent Daumenking button – always visible when active */}
      {room.daumenKingId && (
        <DaumenBar room={room} canUseDaumen={canUseDaumen} />
      )}

      {/* Status bar */}
      <div style={{
        width: '100%', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: 8, fontSize: 13,
      }}>
        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{remaining} Karten übrig</span>
        {!customRuleFor(room, 'A') && (
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{room.acesDrawn}/4 Asse</span>
        )}
      </div>

      {/* Persistent rule bar */}
      {room.lastQueenName && (
        <RuleBar queenName={room.lastQueenName} />
      )}

      {customRuleEntries.length > 0 && (
        <div style={{ width: '100%', marginBottom: 10 }}>
          <button
            className="secondary"
            onClick={() => setShowRules(r => !r)}
            style={{ width: '100%', margin: 0, padding: '8px 14px', minHeight: 0, fontSize: 13 }}
          >
            Eigene Regeln ({customRuleEntries.length}) {showRules ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {showRules && (
            <ul className="player-list" style={{ margin: '6px 0 0' }}>
              {customRuleEntries.map(([cv, rule]) => (
                <li key={cv} style={{ fontSize: 13 }}>
                  <strong style={{ minWidth: 48 }}>{CARD_NAMES[cv] ?? cv}</strong>
                  <span style={{ flex: 1, textAlign: 'right' }}>{rule}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Turn indicator */}
      {isMyTurn ? (
        <div className="turn-banner" style={{ width: '100%', padding: '10px 14px' }}>
          <p className="turn-banner-title" style={{ fontSize: 17 }}>
            {isLocalMode ? `${currentPlayerName}, du bist dran!` : 'Du bist dran!'}
          </p>
          <p className="turn-banner-hint" style={{ margin: 0 }}>Tippe eine Karte im Kreis an und dann auf „Karte ziehen".</p>
        </div>
      ) : (
        <div style={{ marginBottom: 8, fontWeight: 700, fontSize: 14, color: 'var(--primary)' }}>
          {currentPlayerName} ist dran
        </div>
      )}

      </div>

      {/* Circle SVG */}
      <div className="circle-stack split-board">
      <div style={{
        width: '100%', maxWidth: 360, aspectRatio: '1',
        overflow: 'hidden', borderRadius: 20,
        background: 'var(--card-inner)', border: '1.5px solid var(--border)',
        cursor: isMyTurn && !room.pendingAction ? 'pointer' : 'default',
      }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          width="100%"
          height="100%"
          onClick={handleSvgClick}
          style={{ display: 'block' }}
        >
          {/* Center */}
          <circle cx={CENTER} cy={CENTER} r={38} fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
          <text x={CENTER} y={CENTER + 5} textAnchor="middle" fontSize="11" fontWeight="700"
            fill="var(--text-muted)" fontFamily="inherit">
            Circle
          </text>

          {/* Cards – the selected card is rendered last so it lies on top */}
          {[...room.cards.keys()]
            .sort((a, b) => (a === selectedIdx ? 1 : 0) - (b === selectedIdx ? 1 : 0))
            .map(i => {
            const card = room.cards[i];
            if (!room.cardAngles?.length) return null;
            const angle = cardAngle(i, room.cardAngles);
            const pos = polar(angle, selectedIdx === i ? R + 6 : R);
            const cx = CENTER + pos.x;
            const cy = CENTER + pos.y;
            const isDrawn = card.drawn;
            const isSelected = selectedIdx === i;

            return (
              <g
                key={i}
                transform={`translate(${cx},${cy}) rotate(${angle})`}
                style={{ cursor: isMyTurn && !isDrawn ? 'pointer' : 'default', pointerEvents: isDrawn ? 'none' : undefined }}
                onClick={(e) => {
                  if (isDrawn || !isMyTurn || room.pendingAction) return;
                  e.stopPropagation();
                  setSelectedIdx(prev => prev === i ? null : i);
                }}
              >
                {isDrawn ? (
                  <rect
                    x={-CARD_W / 2} y={-CARD_H / 2}
                    width={CARD_W} height={CARD_H} rx={3}
                    fill="none" stroke="var(--border)"
                    strokeWidth="0.8" strokeDasharray="3,3" opacity={0.3}
                  />
                ) : (
                  <>
                    <rect
                      x={-CARD_W / 2} y={-CARD_H / 2}
                      width={CARD_W} height={CARD_H} rx={3}
                      fill={isSelected ? 'var(--primary)' : 'var(--card)'}
                      stroke={isSelected ? 'var(--primary)' : 'var(--text-muted)'}
                      strokeWidth={isSelected ? 1.5 : 0.8}
                    />
                    {!isSelected && (
                      <circle cx={0} cy={0} r={2.5} fill="var(--border)" opacity={0.5} />
                    )}
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      </div>

      <div className="circle-stack split-actions">

      {/* Selected card confirm */}
      {isMyTurn && selectedIdx !== null && !room.pendingAction && (
        <div className="circle-draw">
          <button onClick={handleDraw} disabled={busy}>Karte ziehen</button>
          <button className="secondary"
            onClick={() => setSelectedIdx(null)}>
            Abbrechen
          </button>
        </div>
      )}

      {!isMyTurn && !room.pendingAction && (
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 12, textAlign: 'center' }}>
          Warte auf {currentPlayerName}…
        </p>
      )}

      {/* Player list */}
      <div style={{ marginTop: 16, width: '100%' }}>
        <ul className="player-list" style={{ margin: 0 }}>
          {room.playerOrder.map((id, idx) => {
            const color = playerColor(room.playerOrder, id);
            const isActive = idx === room.currentPlayerIndex;
            return (
              <li key={id} style={{ opacity: isActive ? 1 : 0.85 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="player-dot" style={{ background: color }} />
                  <span style={{ fontWeight: isActive ? 700 : 500 }}>{room.players[id]?.name}</span>
                  {isActive && <span style={{ fontSize: 14 }}>←</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      </div>
    </div>
  );
}

// Persistent queen-rule bar
function RuleBar({ queenName }: { queenName: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      width: '100%', background: 'var(--card-inner)', borderRadius: 12,
      padding: '8px 14px', marginBottom: 10, border: '1.5px solid var(--border)',
      gap: 8,
    }}>
      <Crown size={14} strokeWidth={2} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
        Aktuelle Regel: von <strong style={{ color: 'var(--text)' }}>{queenName}</strong>
      </span>
    </div>
  );
}

// Daumenking bar – persistent, shown in all game states
function DaumenBar({ room, canUseDaumen }: {
  room: CircleRoom;
  canUseDaumen: boolean;
}) {
  const { busy, run } = useAction();
  const kingId = room.daumenKingId ?? '';
  const kingName = room.players[kingId]?.name ?? '';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      width: '100%', background: 'var(--card-inner)', borderRadius: 12,
      padding: '8px 14px', marginBottom: 10, border: '1.5px solid var(--border)',
      gap: 10,
    }}>
      <ThumbsUp size={14} strokeWidth={2} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
        Daumenking: <strong style={{ color: 'var(--text)' }}>{kingName}</strong>
        <span style={{ marginLeft: 6 }}>({room.daumenKingUses}×)</span>
      </span>
      <button
        onClick={() => run(() => useDaumen(room, kingId))}
        disabled={!canUseDaumen || busy}
        style={{ flex: 1, margin: 0, fontSize: 13 }}
      >
        Daumen benutzt
      </button>
    </div>
  );
}
