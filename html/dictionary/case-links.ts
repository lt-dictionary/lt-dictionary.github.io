import type { CaseName } from './data';

/** The case page at the website's root, and the script that adds a tooltip to every case link. */
export const CASES_PAGE = 'cases.html';
export const CASES_SCRIPT = 'cases.js';

export const CASE_NAMES: CaseName[] = ['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative'];
export const isCase = (key: string): key is CaseName => (CASE_NAMES as string[]).includes(key);

/** What the tooltip of a case link shows: the case's name, its questions and its description. */
export type CaseNote = { name: string; questions: string; description: string };
