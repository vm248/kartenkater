/** In-memory stand-in for Firestore. Like the real one, it rejects `undefined` anywhere in a write. */
const DELETE = Symbol('deleteField');
const docs = new Map<string, any>();
interface Ref { key: string; id: string }

function assertWritable(value: unknown, path: string): void {
  if (value === undefined) throw new Error(`undefined written to ${path}`);
  if (value === DELETE || value === null || typeof value !== 'object' || value instanceof Timestamp) return;
  for (const [k, v] of Object.entries(value)) assertWritable(v, `${path}.${k}`);
}

export class Timestamp {
  constructor(private ms: number) {}
  static fromMillis(ms: number) { return new Timestamp(ms); }
  static now() { return new Timestamp(Date.now()); }
  toMillis() { return this.ms; }
}
export class FieldPath {
  parts: string[];
  constructor(...parts: string[]) { this.parts = parts; }
}

export const read = (col: string, id: string): any => structuredCloneDoc(docs.get(`${col}/${id}`));
export const reset = () => docs.clear();
function structuredCloneDoc(d: any) { return d === undefined ? undefined : JSON.parse(JSON.stringify(d)); }

function apply(key: string, entries: [string[], unknown][]): void {
  const target = docs.get(key);
  if (!target) throw new Error(`No document to update: ${key}`);
  for (const [path, value] of entries) {
    assertWritable(value, path.join('.'));
    let node = target;
    for (const part of path.slice(0, -1)) node = node[part] ??= {};
    const last = path[path.length - 1];
    if (value === DELETE) delete node[last];
    else node[last] = structuredCloneDoc(value);
  }
}
const fields = (data: Record<string, unknown>) =>
  Object.entries(data).map(([k, v]) => [k.split('.'), v] as [string[], unknown]);

export const initializeApp = () => ({});
export const getFirestore = () => ({});
export const deleteField = () => DELETE;
export const doc = (_db: unknown, col: string, id: string): Ref => ({ key: `${col}/${id}`, id });
export const collection = () => ({});
export const query = () => ({});
export const where = () => ({});
export const getDocs = async () => ({ docs: [] });
export const deleteDoc = async (ref: Ref) => { docs.delete(ref.key); };
export const updateDoc = async (ref: Ref, data: any, value?: unknown) =>
  apply(ref.key, data instanceof FieldPath ? [[data.parts, value]] : fields(data));

export async function runTransaction<T>(_db: unknown, fn: (tx: any) => Promise<T>): Promise<T> {
  const writes: (() => void)[] = [];
  const result = await fn({
    get: async (ref: Ref) => {
      const data = structuredCloneDoc(docs.get(ref.key));
      return { exists: () => data !== undefined, data: () => data };
    },
    set: (ref: Ref, data: any) => writes.push(() => { assertWritable(data, ref.key); docs.set(ref.key, structuredCloneDoc(data)); }),
    update: (ref: Ref, data: any) => writes.push(() => apply(ref.key, fields(data))),
    delete: (ref: Ref) => writes.push(() => { docs.delete(ref.key); }),
  });
  writes.forEach(w => w());
  return result;
}
