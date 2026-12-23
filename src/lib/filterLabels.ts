import type { Nativity } from '../data/background'
import type { Ethnicity } from '../data/population'
import type { Sect } from '../data/religion'
import type {
  ConvertFilter,
  MaritalStatus,
  MinEducation,
  Region,
  SexFilter,
} from './filterOptions'

/**
 * What each filter value is called, in one place.
 *
 * These were inside FilterPanel, which was fine while the panel was the only thing that named
 * them. The funnel names them too, and two tables drifting apart would mean the bar chart
 * calling something "Grad degree" while the control beside it says something else.
 */
export const REGION_LABELS: Record<Region, string> = {
  us: 'All of the US',
  bayArea: 'Bay Area',
}

export const SEX_LABELS: Record<SexFilter, string> = {
  any: 'Anyone',
  male: 'Brothers',
  female: 'Sisters',
}

export const ETHNICITY_LABELS: Record<Ethnicity, string> = {
  arab: 'Arab',
  black: 'Black',
  desi: 'Desi',
  white: 'White',
  other: 'Other',
}

export const MARITAL_LABELS: Record<MaritalStatus, string> = {
  neverMarried: 'Never married',
  divorcedNoKids: 'Divorced, no kids',
  divorcedWithKids: 'Divorced with kids',
  widowed: 'Widowed',
  married: 'Married',
}

export const SECT_LABELS: Record<Sect, string> = {
  sunni: 'Sunni',
  shia: 'Shia',
  justMuslim: 'Just Muslim',
  other: 'Other',
}

export const NATIVITY_LABELS: Record<Nativity, string> = {
  immigrant: 'Immigrant',
  secondGen: '2nd gen',
  thirdGen: '3rd gen+',
}

export const CONVERT_LABELS: Record<ConvertFilter, string> = {
  any: 'Any',
  bornMuslim: 'Born Muslim',
  convert: 'Convert',
}

export const EDUCATION_LABELS: Record<MinEducation, string> = {
  any: 'Any',
  highSchool: 'High school+',
  someCollege: 'Some college+',
  bachelors: "Bachelor's+",
  graduate: 'Grad degree',
}
