import type { Card } from '../types';
import { isRed } from '../gameLogic';

interface Props {
  card: Card | null;
  faceDown?: boolean;
  small?: boolean;
  slotClass?: string;
}

export default function CardComponent({ card, faceDown = false, small = false, slotClass }: Props) {
  const size = small
    ? { width: 40, height: 55, fontSize: 15 }
    : { width: 52, height: 72, fontSize: 20 };

  if (faceDown || !card) {
    return (
      <div
        className={slotClass ? `card-back ${slotClass}` : 'card-back'}
        style={{ width: size.width, height: size.height }}
      />
    );
  }

  return (
    <div
      className={`card-style ${isRed(card) ? 'red' : 'black'}${slotClass ? ` ${slotClass}` : ''}`}
      style={{ width: size.width, height: size.height, fontSize: size.fontSize }}
    >
      <span style={{ fontSize: size.fontSize * 0.9 }}>{card.suit}</span>
      <span>{card.value}</span>
    </div>
  );
}
