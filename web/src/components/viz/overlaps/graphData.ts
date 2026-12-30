import type { OverlapRow } from "@/lib/types";

export type GraphEdge = { a: string; b: string; w: number };
export type GraphNode = {
  id: string;
  label: string;
  isSubject: boolean;
  weight: number;
  x: number;
  y: number;
  z: number;
};

export function displayName(id: string) {
  return id.replace(/^SUBJ:/, "");
}

export function shortLabel(id: string, max = 18) {
  const raw = displayName(id);
  if (raw.length <= max) return raw;
  return raw.slice(0, max - 1) + "…";
}

function edgeKey(a: string, b: string) {
  return a < b ? `${a}||${b}` : `${b}||${a}`;
}

/** Dedup directed pairs; prefer subject–subject links, then strongest topic pairs. */
export function buildUndirectedEdges(
  rows: OverlapRow[],
  opts?: { maxSubject?: number; maxOther?: number },
): GraphEdge[] {
  const maxSubject = opts?.maxSubject ?? 24;
  const maxOther = opts?.maxOther ?? 18;
  const undirected = new Map<string, GraphEdge>();
  for (const r of rows) {
    if (r.item_a === r.item_b) continue;
    const key = edgeKey(r.item_a, r.item_b);
    const prev = undirected.get(key);
    if (!prev || r.co_occurrence > prev.w) {
      undirected.set(key, { a: r.item_a, b: r.item_b, w: r.co_occurrence });
    }
  }
  const ranked = [...undirected.values()].sort((a, b) => b.w - a.w);
  const subjectEdges = ranked.filter(
    (e) => e.a.startsWith("SUBJ:") && e.b.startsWith("SUBJ:"),
  );
  const otherEdges = ranked.filter(
    (e) => !(e.a.startsWith("SUBJ:") && e.b.startsWith("SUBJ:")),
  );
  return [...subjectEdges.slice(0, maxSubject), ...otherEdges.slice(0, maxOther)];
}

export function nodeWeights(edges: GraphEdge[]) {
  const weights = new Map<string, number>();
  for (const e of edges) {
    weights.set(e.a, (weights.get(e.a) || 0) + e.w);
    weights.set(e.b, (weights.get(e.b) || 0) + e.w);
  }
  return weights;
}

export function neighborsOf(id: string, edges: GraphEdge[]) {
  const set = new Set<string>();
  for (const e of edges) {
    if (e.a === id) set.add(e.b);
    if (e.b === id) set.add(e.a);
  }
  return set;
}

/** Subject-only co-occurrence matrix (symmetric, max of both directions). */
export function subjectMatrix(rows: OverlapRow[]) {
  const map = new Map<string, number>();
  const subjects = new Set<string>();
  for (const r of rows) {
    if (!r.item_a.startsWith("SUBJ:") || !r.item_b.startsWith("SUBJ:")) continue;
    if (r.item_a === r.item_b) continue;
    subjects.add(r.item_a);
    subjects.add(r.item_b);
    const key = edgeKey(r.item_a, r.item_b);
    map.set(key, Math.max(map.get(key) || 0, r.co_occurrence));
  }
  const list = [...subjects]
    .map((id) => displayName(id))
    .sort((a, b) => a.localeCompare(b));
  const idOf = (name: string) => `SUBJ:${name}`;
  const n = list.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const key = edgeKey(idOf(list[i]), idOf(list[j]));
      matrix[i][j] = map.get(key) || 0;
    }
  }
  return { subjects: list, matrix };
}

/**
 * Stable 3D layout: subjects on an inner ring, topics on an outer tilted ring.
 * Avoids live physics jitter for a calmer, product-grade feel.
 */
export function layoutNodes(edges: GraphEdge[]): GraphNode[] {
  const weights = nodeWeights(edges);
  const subjects = [...weights.keys()]
    .filter((id) => id.startsWith("SUBJ:"))
    .sort((a, b) => (weights.get(b) || 0) - (weights.get(a) || 0));
  const topics = [...weights.keys()]
    .filter((id) => !id.startsWith("SUBJ:"))
    .sort((a, b) => (weights.get(b) || 0) - (weights.get(a) || 0));

  const nodes: GraphNode[] = [];
  const innerR = 3.2;
  const outerR = 5.6;

  subjects.forEach((id, i) => {
    const t = subjects.length ? i / subjects.length : 0;
    const angle = -Math.PI / 2 + t * Math.PI * 2;
    nodes.push({
      id,
      label: shortLabel(id, 16),
      isSubject: true,
      weight: weights.get(id) || 1,
      x: Math.cos(angle) * innerR,
      y: Math.sin(angle) * 0.35,
      z: Math.sin(angle) * innerR,
    });
  });

  topics.forEach((id, i) => {
    const t = topics.length ? i / topics.length : 0;
    const angle = -Math.PI / 2 + Math.PI / Math.max(topics.length, 1) + t * Math.PI * 2;
    nodes.push({
      id,
      label: shortLabel(id, 16),
      isSubject: false,
      weight: weights.get(id) || 1,
      x: Math.cos(angle) * outerR,
      y: Math.sin(angle * 2) * 0.55 + 0.2,
      z: Math.sin(angle) * outerR,
    });
  });

  return nodes;
}
