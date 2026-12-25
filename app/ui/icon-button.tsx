import { Icon } from './icon';

type IconButtonProps = { icon: string; label: string; onClick: () => void; id?: string };

/**
 * `title` repeats `aria-label` word for word: when the two are equal, screen readers announce the
 * name once instead of reading the title again as a description.
 */
export function IconButton({ icon, label, onClick, id }: IconButtonProps) {
	return (
		<button type="button" id={id} class="btn icon-button" aria-label={label} title={label} onClick={onClick}>
			<Icon path={icon} />
		</button>
	);
}
