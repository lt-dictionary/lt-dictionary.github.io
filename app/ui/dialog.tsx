import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

const CONTROLS = 'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]';

type DialogProps = {
	title: string;
	/** The id of the element that takes the focus when the window closes. */
	opener: string;
	/** What Escape and a press outside the window do. */
	onCancel: () => void;
	buttons: ComponentChildren;
	children: ComponentChildren;
};

/** A window that must be answered before the page can be used again. Not a `<dialog>`, which Safari before 15.4 and Firefox before 98 lack. */
export function Dialog({ title, opener, onCancel, buttons, children }: DialogProps) {
	const root = useRef<HTMLDivElement>(null);
	const content = useRef<HTMLDivElement>(null);
	const cancel = useRef(onCancel);
	cancel.current = onCancel;
	const [scrolls, setScrolls] = useState(false);

	useLayoutEffect(() => {
		const dialog = root.current!;
		const page = document.documentElement;
		// The page would move by the width of the scroll bar it loses.
		const scrollBar = window.innerWidth - page.clientWidth;
		page.style.overflow = 'hidden';
		if (scrollBar) page.style.paddingRight = `${scrollBar}px`;
		dialog.focus();

		const measure = () => setScrolls(content.current!.scrollHeight > content.current!.clientHeight);
		measure();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') return cancel.current();
			if (event.key !== 'Tab') return;
			const controls = Array.from(dialog.querySelectorAll<HTMLElement>(CONTROLS));
			const [first, last] = [controls[0], controls[controls.length - 1]];
			const from = document.activeElement;
			const leaves = event.shiftKey ? from === first || from === dialog : from === last;
			if (!leaves) return;
			event.preventDefault();
			(event.shiftKey ? last : first).focus();
		};
		// From the browser's own bars the focus could come back to the page under the window.
		const onFocusIn = (event: FocusEvent) => {
			if (!dialog.contains(event.target as Node)) dialog.focus();
		};
		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('focusin', onFocusIn);
		window.addEventListener('resize', measure);
		return () => {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('focusin', onFocusIn);
			window.removeEventListener('resize', measure);
			page.style.overflow = page.style.paddingRight = '';
			document.getElementById(opener)?.focus();
		};
	}, []);

	return (
		<div class="dialog-layer" onClick={(event) => event.target === event.currentTarget && onCancel()}>
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={root}>
				<h2 id="dialog-title">{title}</h2>
				<div class="dialog-content" ref={content} {...(scrolls && { tabIndex: 0, role: 'group', 'aria-labelledby': 'dialog-title' })}>
					{children}
				</div>
				<div class="button-row">{buttons}</div>
			</div>
		</div>
	);
}
