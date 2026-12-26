import { CHECK } from '../../../shared/controls';
import { withoutStress } from '../../../shared/spelling';
import { PLAIN, STRESS_ATTRIBUTE, STRESS_KEY, STRESSED } from '../../../shared/stress';

const root = document.documentElement;

export const stressShown = () => root.getAttribute(STRESS_ATTRIBUTE) === 'on';

/** A text in the spelling the page shows now, for a place that cannot hold both, such as an option. */
export const shownSpelling = (text: string) => (stressShown() ? text : withoutStress(text));

/** A text in both spellings, as the page's build writes it (`../spelled.ts`), so that it follows the switch. */
export function spelledNodes(text: string): Node[] {
	const plain = withoutStress(text);
	if (plain === text) return [document.createTextNode(text)];
	return [
		[STRESSED, text],
		[PLAIN, ` ${plain}`]
	].map(([name, content]) => {
		const span = document.createElement('span');
		span.className = name;
		span.textContent = content;
		return span;
	});
}

/** Whether the reader wants stress marks, or null where the browser refuses its storage. */
function saved(): boolean | null {
	try {
		return localStorage.getItem(STRESS_KEY) === 'on';
	} catch {
		return null;
	}
}

function save(on: boolean): void {
	try {
		if (on) localStorage.setItem(STRESS_KEY, 'on');
		else localStorage.removeItem(STRESS_KEY);
	} catch {
		// Refused storage: the choice holds for the open page only.
	}
}

export function stressSwitch(text: string, onChange: () => void): HTMLLabelElement {
	const box = document.createElement('input');
	box.type = 'checkbox';
	box.className = CHECK;
	box.setAttribute('autocomplete', 'off');
	const apply = (on: boolean) => {
		root.setAttribute(STRESS_ATTRIBUTE, on ? 'on' : 'off');
		box.checked = on;
		onChange();
	};
	box.checked = stressShown();
	box.addEventListener('change', () => {
		apply(box.checked);
		save(box.checked);
	});
	// A page the browser kept whole does not run the head's script again.
	window.addEventListener('pageshow', (event) => {
		const on = event.persisted ? saved() : null;
		if (on !== null) apply(on);
	});

	const label = document.createElement('label');
	label.className = 'choice';
	label.append(box, ' ', text);
	return label;
}
