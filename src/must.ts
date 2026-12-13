/** A value that has to be there, such as an item at an index known to be in the list. Throws if it is not. */
export function must<T>(value: T): NonNullable<T> {
  if (value === undefined || value === null) {
    throw new Error('Something that has to be there is missing.');
  }
  return value;
}

/** An element the page must have. */
export function find<T extends HTMLElement = HTMLElement>(id: string): T {
  return must(document.querySelector<T>(`#${id}`));
}
