/** A number with its sign, such as +12. */
export const signed = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/** For languages with one form for 1 and another for everything else. */
export const count = (n: number, one: string, many: string): string =>
  `${n} ${n === 1 ? one : many}`;
