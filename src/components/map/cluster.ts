// Pure clustering logic of the map: which pins merge into a bubble, what a bubble holds,
// and where pins travel from and to when bubbles split or merge. No DOM, no MapLibre:
// the engine (`map-view.tsx`) projects the coordinates and draws the result.

/** Pins closer than this on screen (a thumb's width) merge. */
export const CLUSTER_RADIUS_PX = 46;

/** One pin, already projected to screen pixels. */
export type ClusterPoint<T> = {
  item: T;
  x: number;
  y: number;
  /** Only pins of the same family merge: people with people, partners with partners, the rest together. */
  family: string;
  /** Always drawn on its own (the selected pin, or a kind the caller keeps apart). */
  alone?: boolean;
};

/**
 * Greedy screen-space clustering. Each pin not yet taken becomes an anchor and collects
 * the pins of its family that sit within `radius` of it. Order is kept, so the same input
 * always gives the same bubbles (no flicker between two layouts of the same view).
 */
export function clusterPoints<T>(points: readonly ClusterPoint<T>[], radius = CLUSTER_RADIUS_PX): T[][] {
  const groups: T[][] = [];
  const taken = new Set<number>();
  const reach = radius * radius;
  points.forEach((anchor, i) => {
    if (taken.has(i)) return;
    taken.add(i);
    const items = [anchor.item];
    if (!anchor.alone) {
      for (let j = i + 1; j < points.length; j++) {
        const other = points[j]!;
        if (taken.has(j) || other.alone || other.family !== anchor.family) continue;
        const dx = anchor.x - other.x;
        const dy = anchor.y - other.y;
        if (dx * dx + dy * dy < reach) {
          items.push(other.item);
          taken.add(j);
        }
      }
    }
    groups.push(items);
  });
  return groups;
}

/** Stable id of what is drawn at one spot: the pin's own id, or one derived from the bubble's members. */
export function nodeId(memberIds: readonly string[]): string {
  return memberIds.length === 1 ? memberIds[0]! : `cluster:${[...memberIds].sort().join("|")}`;
}

/** Mean position of a bubble's members. */
export function centroid(items: readonly { lat: number; lng: number }[]): { lat: number; lng: number } {
  const n = Math.max(1, items.length);
  return { lat: items.reduce((sum, item) => sum + item.lat, 0) / n, lng: items.reduce((sum, item) => sum + item.lng, 0) / n };
}

export type Slice<K extends string> = { kind: K; count: number; from: number; to: number };

/**
 * What a bubble holds, as slices of a ring: one per kind present, in the given order,
 * `from` and `to` in percent of the circle.
 */
export function composition<K extends string>(kinds: readonly K[], order: readonly K[]): Slice<K>[] {
  const total = kinds.length;
  if (total === 0) return [];
  const slices: Slice<K>[] = [];
  let from = 0;
  for (const kind of order) {
    const count = kinds.filter((value) => value === kind).length;
    if (count === 0) continue;
    const to = from + (count / total) * 100;
    slices.push({ kind, count, from, to });
    from = to;
  }
  return slices;
}

export type NodeRef = { id: string; members: readonly string[] };

/**
 * Between two layouts of the same pins, says how each change should be animated:
 * - `enterFrom[id]`: a new pin or bubble comes out of that previous, larger bubble (a split);
 * - `leaveTo[id]`: a pin or bubble that disappears travels into that new, larger bubble (a merge).
 * A new bubble made of smaller ones simply appears in place, and a bubble that splits
 * simply dissolves: it is their members that travel.
 */
export function planTransitions(previous: readonly NodeRef[], next: readonly NodeRef[]): { enterFrom: Record<string, string>; leaveTo: Record<string, string> } {
  const previousIds = new Set(previous.map((node) => node.id));
  const nextIds = new Set(next.map((node) => node.id));
  const holder = (nodes: readonly NodeRef[]) => {
    const index = new Map<string, NodeRef>();
    for (const node of nodes) for (const member of node.members) index.set(member, node);
    return index;
  };
  const wasIn = holder(previous);
  const isIn = holder(next);

  const enterFrom: Record<string, string> = {};
  for (const node of next) {
    if (previousIds.has(node.id)) continue;
    const origin = node.members.map((member) => wasIn.get(member)).find((candidate) => candidate && candidate.members.length > node.members.length);
    if (origin) enterFrom[node.id] = origin.id;
  }
  const leaveTo: Record<string, string> = {};
  for (const node of previous) {
    if (nextIds.has(node.id)) continue;
    const target = node.members.map((member) => isIn.get(member)).find((candidate) => candidate && candidate.members.length > node.members.length);
    if (target) leaveTo[node.id] = target.id;
  }
  return { enterFrom, leaveTo };
}

export type SpreadPoint = {
  x: number;
  y: number;
  /** Half the room the pin needs on screen. */
  radius: number;
  /** Never moved (the selected pin stays exactly on its spot: the others make room). */
  fixed?: boolean;
};

/**
 * Pins of different families do not merge, so in a dense spot a portrait, a partner and
 * a bubble of places can land on top of each other. This nudges overlapping pins apart
 * on screen, by a few pixels at most, so each stays readable and tappable. Returns the
 * shift of each pin, in pixels, in the order given.
 */
export function spread(points: readonly SpreadPoint[], maxShift = 22, iterations = 6): { dx: number; dy: number }[] {
  const moved = points.map((point) => ({ x: point.x, y: point.y }));
  for (let round = 0; round < iterations; round++) {
    let touching = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = moved[i]!;
        const b = moved[j]!;
        const room = points[i]!.radius + points[j]!.radius;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        if (distance >= room) continue;
        const aFixed = Boolean(points[i]!.fixed);
        const bFixed = Boolean(points[j]!.fixed);
        if (aFixed && bFixed) continue;
        touching = true;
        if (distance < 0.01) {
          // exactly on top of each other: pick a direction from their order, so the result is stable
          const angle = ((i * 7 + j * 13) % 12) * (Math.PI / 6);
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          distance = 1;
        }
        const push = (room - distance) / (aFixed || bFixed ? 1 : 2);
        const ux = dx / distance;
        const uy = dy / distance;
        if (!aFixed) {
          a.x -= ux * push;
          a.y -= uy * push;
        }
        if (!bFixed) {
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }
    // nobody strays far from where it really is
    moved.forEach((point, index) => {
      const origin = points[index]!;
      const dx = point.x - origin.x;
      const dy = point.y - origin.y;
      const shift = Math.hypot(dx, dy);
      if (shift > maxShift) {
        point.x = origin.x + (dx / shift) * maxShift;
        point.y = origin.y + (dy / shift) * maxShift;
      }
    });
    if (!touching) break;
  }
  return moved.map((point, index) => ({ dx: point.x - points[index]!.x, dy: point.y - points[index]!.y }));
}
