/**
 * One scale rule, shared by the people view and the map.
 *
 * Both pictures draw a crowd and light the part that matches. Two things decide the unit, and
 * they pull against each other.
 *
 * The unit starts coarse enough to fit the whole pool in the frame, so with no filters on, the
 * picture is the whole population and every mark is lit. Filtering from there dims marks
 * without rescaling anything, which is what makes the lit share a share you can read: a search
 * matching 0.06% of Muslims in America lights 0.06% of the picture.
 *
 * But a result smaller than one unit rounds to a single mark, and from there narrowing further
 * changes nothing at all: $100k and $500k draw the same lone figure. So once the lit marks fall
 * below MIN_LIT the unit steps down a power of ten, the way a map zooms in. The result is that
 * the picture keeps responding the whole way down.
 *
 * A step is a real break in the scale, and it makes the crowd jump from thinning to suddenly
 * fuller. That is why the legend announces it rather than quietly relabelling itself: without
 * the announcement, more marks after a tighter filter reads as "more people matched", which is
 * the exact opposite of what happened.
 */
export interface Scale {
  /** People per figure or dot: 1, 10, 100, ... */
  unit: number
  /** Marks drawn for the crowd. */
  total: number
  /** Marks lit for the current search. */
  lit: number
  /** The unit the whole pool fits in, which is where a search with no filters sits. */
  poolUnit: number
}

/**
 * Fewest lit marks worth looking at before the picture stops saying anything. Low enough that
 * a search stays legibly rare at the bottom of a decade, high enough that you can still see it
 * thin as you narrow within one.
 */
export const MIN_LIT = 12

export function scaleFor(count: number, population: number, capacity: number): Scale {
  // Coarsest unit that fits the whole pool into the frame.
  let poolUnit = 1
  while (population / poolUnit > capacity) poolUnit *= 10

  // Then step finer, but only while there is too little lit to read.
  let unit = poolUnit
  while (unit > 1 && count / unit < MIN_LIT) unit /= 10

  const total = population === 0 ? 0 : Math.max(1, Math.min(capacity, Math.round(population / unit)))
  // A search with people in it always lights something: rounding 400 people down to nothing
  // would read as "nobody", which is a different and wrong answer.
  const lit = count === 0 ? 0 : Math.max(1, Math.min(total, Math.round(count / unit)))
  return { unit, total, lit, poolUnit }
}
