/**
 * One scale rule, shared by the people view and the map.
 *
 * Both pictures draw the pool and light the part that matches, so the lit share has to be the
 * real share. The unit is therefore read from the POOL, not from the result: it is the
 * coarsest unit that fits the whole population in the frame, and it does not move while you
 * filter. An earlier version took it from the result and flattered every search - 2,584 people
 * lit 2,584 of the map's 5,500 dots, so six hundredths of one percent of the country lit
 * nearly half of it.
 *
 * WHY THERE IS NO LONGER A STEP. The version after that one stepped the unit down a power of
 * ten whenever too little was lit, which kept the picture moving but brought the same lie back
 * in a quieter form: the drawn crowd is capped at the frame's capacity, so once the unit went
 * below the pool's, the marks on screen stopped being the pool. With a pool of 300,000 and 19
 * matches it drew 19 lit of 760 - 2.5% of the picture for 0.006% of the people, overstating by
 * 395 times. Capacity is a property of the screen, and the moment it becomes the denominator
 * the picture is answering a question nobody asked.
 *
 * So the unit holds still, and when a result is smaller than a single mark the picture ZOOMS
 * instead: the pool stays on screen at pool scale with one mark called out, and that one mark
 * is opened up beside it at one dot per person. All the matches really do fit inside one mark,
 * which is what makes the pair honest - the rarity is in the composition of the two panels,
 * and each panel is true on its own.
 */
export interface Scale {
  /** People per mark: the pool's own unit, and never anything else. */
  unit: number
  /** Marks drawn for the whole pool. */
  total: number
  /** Marks lit for the current search. */
  lit: number
  /**
   * Set when the result is smaller than one mark, so the pool picture alone cannot show it.
   * Null when the crowd can carry the answer by itself.
   */
  zoom: Zoom | null
}

export interface Zoom {
  /** People inside the one mark being opened up. Equal to the scale's unit. */
  inside: number
  /** Every one of them, drawn at one dot per person. */
  dots: number
  /** The matches, all of which fit inside that one mark. */
  lit: number
}

/**
 * Fewest lit marks worth looking at before the pool picture stops saying anything on its own.
 * Above this the crowd carries the result; at or below it the zoom panel opens.
 */
export const MIN_LIT = 12

export function scaleFor(count: number, population: number, capacity: number): Scale {
  // The coarsest unit that fits the whole pool into the frame. This is the only unit there is.
  let unit = 1
  while (population / unit > capacity) unit *= 10

  const total = population === 0 ? 0 : Math.max(1, Math.min(capacity, Math.round(population / unit)))
  const lit = count === 0 ? 0 : Math.min(total, Math.round(count / unit))

  // Below one mark the crowd would round to a single figure and stop responding: $100k and
  // $500k drew the same lone figure. That is the case the zoom exists for, and the condition
  // is exactly the claim the caption makes - every match fits inside one mark.
  const zoom =
    count > 0 && count < unit ? { inside: unit, dots: unit, lit: count } : null

  return { unit, total, lit: zoom ? 0 : lit, zoom }
}
