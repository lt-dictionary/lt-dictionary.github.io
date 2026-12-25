import { useEffect, useRef, useState } from 'preact/hooks';

import { MORE } from '../../shared/icons';
import { Icon } from './icon';

export type Action = { text: string; icon: string; onChoose: () => void };

/**
 * A button with three dots that opens a list of actions over the page, as the menu bar's lists do.
 * Escape, a click outside and moving the focus out close it.
 */
export function ActionMenu({ label, actions }: { label: string; actions: Action[] }) {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const toggle = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!open) return;
		const onClick = (event: MouseEvent) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false);
		};
		document.addEventListener('click', onClick);
		return () => document.removeEventListener('click', onClick);
	}, [open]);

	return (
		<div
			class="action-menu"
			ref={root}
			onKeyDown={(event) => {
				if (event.key !== 'Escape' || !open) return;
				setOpen(false);
				toggle.current?.focus();
			}}
			onFocusOut={(event) => {
				// Safari focuses no button on a click, and then names no next element.
				const next = event.relatedTarget as Node | null;
				if (next && !root.current?.contains(next)) setOpen(false);
			}}
		>
			<button type="button" class="btn icon-button" aria-label={label} title={label} aria-expanded={open} ref={toggle} onClick={() => setOpen(!open)}>
				<Icon path={MORE} />
			</button>
			{open ? (
				<ul class="action-list">
					{actions.map(({ text, icon, onChoose }) => (
						<li key={text}>
							<button
								type="button"
								class="action"
								onClick={() => {
									setOpen(false);
									// Before the action, which may move the focus on: this button is about to go.
									toggle.current?.focus();
									onChoose();
								}}
							>
								<Icon path={icon} />
								{text}
							</button>
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}
