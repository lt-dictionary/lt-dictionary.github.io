/** What the learner chose to see on every card of every deck, kept in local storage. */
import { withoutStress } from '../../shared/spelling';
import { AS_STORED, type Display } from '../practice/task';

export const SETTINGS_KEY = 'practice-settings';

/** `stressMarks` is apart from the dictionary's own switch (shared/stress.ts), which starts off. */
export type Settings = { stressMarks: boolean; caseQuestion: boolean; letterKeys: boolean };

const DEFAULTS: Settings = { stressMarks: true, caseQuestion: true, letterKeys: true };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Storage that is refused or holds something else reads as the defaults; a choice then holds for the open page only. */
export function settingsStore(storage: () => Store | null) {
	return {
		load(): Settings {
			let kept: Partial<Record<keyof Settings, unknown>> | null = null;
			try {
				kept = JSON.parse(storage()?.getItem(SETTINGS_KEY) ?? 'null');
			} catch {
				// Read as nothing kept.
			}
			const read = (name: keyof Settings) => (typeof kept?.[name] === 'boolean' ? (kept[name] as boolean) : DEFAULTS[name]);
			return { stressMarks: read('stressMarks'), caseQuestion: read('caseQuestion'), letterKeys: read('letterKeys') };
		},
		save(settings: Settings): void {
			try {
				storage()?.setItem(SETTINGS_KEY, JSON.stringify(settings));
			} catch {
				// The choice holds for the open page only.
			}
		}
	};
}

export const displayOf = ({ stressMarks, caseQuestion }: Pick<Settings, 'stressMarks' | 'caseQuestion'>): Display => ({ spell: stressMarks ? AS_STORED.spell : withoutStress, questions: caseQuestion });
