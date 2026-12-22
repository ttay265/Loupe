// Xếp các hạt lên thước giá sao cho không hạt nào đè hạt nào: chồng lên cao
// trước, hết chỗ thì dạt sang hai bên.
export interface Spot {
  x: number;
  row: number;
}

export function swarm(xs: number[], size: number, rows: number): Spot[] {
  const placed: Spot[] = [];
  for (const x of xs) {
    let found: Spot | undefined;
    for (let step = 0; !found; step++) {
      const shift = Math.ceil(step / 2) * (step % 2 ? 1 : -1) * size;
      for (let row = 0; row < rows && !found; row++) {
        const at = x + shift;
        if (placed.every((p) => p.row !== row || Math.abs(p.x - at) >= size - 0.01))
          found = { x: at, row };
      }
    }
    placed.push(found);
  }
  return placed;
}
