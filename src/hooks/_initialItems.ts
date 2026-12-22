const consumed = new WeakMap<object, unknown[]>();

/**
 * Makes the initial items of a collection readable more than once: an iterator
 * is empty after its first use, and both `reset` and Strict Mode read it again.
 *
 * @internal
 */
export function initialItems<T>(
  items: Iterable<T> | null | undefined,
): Iterable<T> {
  if (!items) {
    return [];
  }
  // An iterator is its own iterator, an array or a Map makes a new one each time
  if ((items[Symbol.iterator]() as unknown) !== items) {
    return items;
  }
  let copy = consumed.get(items) as T[] | undefined;
  if (!copy) {
    copy = Array.from(items);
    consumed.set(items, copy);
  }
  return copy;
}
