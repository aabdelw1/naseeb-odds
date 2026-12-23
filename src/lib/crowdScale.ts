/**
 * One scale rule, shared by the people view and the map.
 *
 * Both pictures draw the whole pool and light the part that matches. The unit is chosen from
 * the POOL, not from the result, which is the point: it does not move while you filter, so the
 * lit share is a share you can actually read. Narrowing a search dims figures instead of
 * rescaling the picture under you.
 *
 * The old rule picked the unit from the result instead, and it flattered every search. A search
 * matching 2,584 people out of 4.45M stepped the unit down to 1 and lit 2,584 of the map's
 * 5,500 dots: nearly half the country alight for six hundredths of one percent of it. Labelled
 * honestly and still read as common at a glance, which is the opposite of what this site is for.
 *
 * The cost is real and worth naming: once a result is smaller than one unit it lights a single
 * mark, and narrowing further changes nothing in the picture. Below that the headline count and
 * the "1 in N" line carry it, and a single lit figure in a field of hundreds is the honest
 * shape of that answer anyway.
 */
export interface Scale {
  /** People per figure or dot: 1, 10, 100, ... */
  unit: number
  /** Marks drawn for the whole pool. */
  total: number
  /** Marks lit for the current search. */
  lit: number
}

export function scaleFor(count: number, population: number, capacity: number): Scale {
  // Smallest power of ten that fits the whole pool into the picture.
  let unit = 1
  while (population / unit > capacity) unit *= 10

  const total = population === 0 ? 0 : Math.max(1, Math.min(capacity, Math.round(population / unit)))
  // A search with people in it always lights something: rounding 400 people at 10,000 per
  // figure down to nothing would read as "nobody", which is a different and wrong answer.
  const lit = count === 0 ? 0 : Math.max(1, Math.min(total, Math.round(count / unit)))
  return { unit, total, lit }
}
