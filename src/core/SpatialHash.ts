/**
 * A small, allocation-aware 2D spatial hash. It is used for broad-phase collision
 * against the district's hundreds of static colliders and for fast minimap queries.
 */
export class SpatialHash<T> {
  private readonly cellSize: number;
  private readonly cells = new Map<number, T[]>();
  private readonly seen = new Set<T>();
  private readonly results: T[] = [];

  constructor(cellSize = 8) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cz: number): number {
    return (cx + 2048) * 4096 + (cz + 2048);
  }

  insert(item: T, minX: number, minZ: number, maxX: number, maxZ: number): void {
    const x0 = Math.floor(minX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = this.key(x, z);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  }

  queryRect(minX: number, minZ: number, maxX: number, maxZ: number): T[] {
    this.results.length = 0;
    this.seen.clear();
    const x0 = Math.floor(minX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const bucket = this.cells.get(this.key(x, z));
        if (!bucket) continue;
        for (const item of bucket) {
          if (!this.seen.has(item)) {
            this.seen.add(item);
            this.results.push(item);
          }
        }
      }
    }
    return this.results;
  }

  queryRadius(x: number, z: number, radius: number): T[] {
    return this.queryRect(x - radius, z - radius, x + radius, z + radius);
  }

  clear(): void {
    this.cells.clear();
    this.seen.clear();
    this.results.length = 0;
  }

  get size(): number {
    return this.cells.size;
  }
}
