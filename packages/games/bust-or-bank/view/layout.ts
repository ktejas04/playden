/**
 * Where each seat sits on the round table, in percent of the table's box (F15). The viewer sits
 * at the bottom; everyone else follows clockwise in seat order. Spectators see seat 1 there.
 */
export interface Placement {
  id: string;
  /** The token's centre. */
  x: number;
  y: number;
  /** The seat's card stack, between the token and the middle. */
  stackX: number;
  stackY: number;
}

/**
 * The table in percent of its square box (F15): the rail is a ring between FELT_RADIUS and
 * RAIL_OUTER, and every avatar is centred on RAIL_RADIUS, the middle of that ring.
 */
export const RAIL_OUTER = 44;
export const FELT_RADIUS = 33;
export const RAIL_RADIUS = 38.5;
/** Where each seat's cards sit, on an inner ring. */
const STACK_RADIUS = 22.5;
/**
 * Name plates hang below the avatar, so for seats in the top half they point into the table:
 * their cards come this much further in at the very top, less toward the sides.
 */
const PLATE_CLEARANCE = 4.5;
/** Seats in the bottom half have no plate in the way, so their cards sit a little further out. */
const BOTTOM_OUTSET = 2.5;
/** The widest a seat's fan of cards gets, in px. */
const STACK_MAX_PX = 112;

const round = (value: number) => Math.round(value * 100) / 100;

export function placeSeats(seatIds: readonly string[], me: string): Placement[] {
  const count = seatIds.length;
  const mine = seatIds.indexOf(me);
  const first = mine === -1 ? 0 : mine;
  return seatIds.map((id, index) => {
    const offset = (index - first + count) % count;
    // Screen angles grow clockwise (y points down); 90° is the bottom.
    const angle = ((90 + (offset * 360) / count) * Math.PI) / 180;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    return {
      id,
      x: round(50 + RAIL_RADIUS * dx),
      y: round(50 + RAIL_RADIUS * dy),
      stackX: round(50 + stackRadius(dy) * dx),
      stackY: round(50 + stackRadius(dy) * dy),
    };
  });
}

/** Token size from each seat's share of the rail in px, so crowded or small tables step down. */
export function seatSize(side: number, count: number): "lg" | "md" | "sm" {
  const arc = (2 * Math.PI * side * (RAIL_RADIUS / 100)) / count;
  if (arc >= 150) return "lg";
  if (arc >= 100) return "md";
  return "sm";
}

/** The piles in the middle; card flights start and land exactly here. */
export interface Piles {
  draw: { x: number; y: number };
  discard: { x: number; y: number };
}

/** Where the piles sit. A small (phone) table draws no piles; cards fly from and to the middle. */
export function pilePoints(compact: boolean): Piles {
  return compact
    ? { draw: { x: 50, y: 46 }, discard: { x: 50, y: 46 } }
    : { draw: { x: 43.5, y: 41 }, discard: { x: 56.5, y: 41 } };
}

function stackRadius(dy: number): number {
  return STACK_RADIUS - PLATE_CLEARANCE * Math.max(0, -dy) + BOTTOM_OUTSET * Math.max(0, dy);
}

/** How wide a seat's fan of cards may be, in px: its share of the inner ring, less a gap. */
export function stackWidth(side: number, count: number): number {
  const ring = 2 * Math.PI * side * (STACK_RADIUS / 100);
  return Math.min(STACK_MAX_PX, Math.floor((ring / count) * 0.8));
}

/** Cards are 5 wide by 7 tall. */
const CARD_RATIO = 1.4;

/**
 * Columns for the hand rail (F16): 4 (larger cards) when their rows fit `height`, otherwise 7
 * in one row. Numbers and the other cards each start their own rows, `gap` px apart.
 */
export function handColumns(
  width: number,
  height: number,
  numbers: number,
  others: number,
  gap: number,
): number {
  // Four a row (two neat rows of numbers) or all seven in one; never a lone wrapped card.
  const cols = 4;
  const card = (width - gap * (cols - 1)) / cols;
  const rows = Math.ceil(numbers / cols) + Math.ceil(others / cols);
  return rows * card * CARD_RATIO + (rows - 1) * gap <= height ? cols : 7;
}

/** A seat's footprint in px, from its avatar's centre: the avatar and the plate below it. */
export interface SeatBox {
  avatar: number;
  /** How far the plate's bottom edge is below the avatar's centre. */
  plateBottom: number;
  plateWidth: number;
}

/**
 * Where a seat's fan of cards goes, in percent: straight toward the middle, just far enough
 * that the fan (`fanWidth` by `cardHeight` px) clears the seat's own avatar and plate.
 */
export function stackPoint(
  place: Pick<Placement, "x" | "y">,
  side: number,
  seat: SeatBox,
  fanWidth: number,
  cardHeight: number,
): { x: number; y: number } {
  const gap = 6;
  const dx = 50 - place.x;
  const dy = 50 - place.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const halfW = fanWidth / 2;
  const halfH = cardHeight / 2;
  const clear: number[] = [];
  if (Math.abs(ux) > 0.01) clear.push((seat.plateWidth / 2 + halfW + gap) / Math.abs(ux));
  if (uy > 0.01) clear.push((seat.plateBottom + halfH + gap) / uy);
  if (uy < -0.01) clear.push((seat.avatar / 2 + halfH + gap) / -uy);
  const distance = Math.min(...clear);
  return {
    x: round(place.x + ((ux * distance) / side) * 100),
    y: round(place.y + ((uy * distance) / side) * 100),
  };
}
