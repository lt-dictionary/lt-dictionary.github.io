/**
 * The one module every page of the site loads, built to menu.js at the site's root: the menu's behaviour
 * and the count of the visit. The menu's lists open and close without it; it adds the colour scheme choice,
 * and closes lists the reader left.
 */
import { THEME_KEY, themeChoice, type Theme } from './menu';
import { countVisit } from './visit-count';

const root = document.documentElement;
const bar = document.querySelector('.menu-bar');

/** The choice the head's script applied, or the system's. */
function appliedTheme(): Theme {
	const theme = root.getAttribute('data-theme');
	return theme === 'light' || theme === 'dark' ? theme : 'auto';
}

/** Where local storage is refused, the choice holds for the open page only. */
function save(theme: Theme): void {
	try {
		if (theme === 'auto') localStorage.removeItem(THEME_KEY);
		else localStorage.setItem(THEME_KEY, theme);
	} catch {
		// Refused storage: nothing to keep.
	}
}

function choose(theme: Theme, choice: HTMLDetailsElement): void {
	if (theme === 'auto') root.removeAttribute('data-theme');
	else root.setAttribute('data-theme', theme);
	save(theme);
	choice.insertAdjacentHTML('afterend', themeChoice(theme));
	const next = choice.nextElementSibling as HTMLDetailsElement;
	choice.remove();
	(next.querySelector('summary') as HTMLElement).focus();
}

const openLists = () => Array.from(document.querySelectorAll<HTMLDetailsElement>('.menu details[open]'));

function closeAll(): void {
	for (const list of openLists()) list.open = false;
}

if (bar) {
	const placeholder = bar.querySelector('.menu-theme');
	if (placeholder) placeholder.outerHTML = themeChoice(appliedTheme());
	else bar.insertAdjacentHTML('beforeend', themeChoice(appliedTheme()));

	bar.addEventListener('click', (event) => {
		const target = event.target as Element;
		const button = target.closest<HTMLElement>('[data-theme-choice]');
		if (button) choose(button.getAttribute('data-theme-choice') as Theme, button.closest('details') as HTMLDetailsElement);
		else if (target.closest('a')) closeAll();
	});

	// A list opening closes the others. The Meniu panel stays, since the lists open inside it.
	document.addEventListener(
		'toggle',
		(event) => {
			const opened = event.target as HTMLDetailsElement;
			if (!opened.open || !opened.closest('.menu') || opened.classList.contains('menu-toggle')) return;
			for (const list of openLists()) if (list !== opened && !list.classList.contains('menu-toggle')) list.open = false;
		},
		true
	);

	document.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape') return;
		const lists = openLists();
		if (!lists.length) return;
		// Focus goes to the panel rather than to a list inside it, which is hidden once all are closed.
		const outermost = lists.find((list) => list.contains(document.activeElement));
		closeAll();
		if (outermost) (outermost.querySelector('summary') as HTMLElement).focus();
	});

	document.addEventListener('click', (event) => {
		if (!(event.target as Element).closest('.menu')) closeAll();
	});
}

// Last, so that a browser that cannot send the request still gets the whole menu.
countVisit();
