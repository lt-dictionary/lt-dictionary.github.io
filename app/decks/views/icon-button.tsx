import { Icon, type IconName } from './icon';

type IconButtonProps = { icon: IconName; label: string; onClick: () => void; id?: string; class?: string };

/**
 * `title` repeats `aria-label` word for word: when the two are equal, screen readers announce the
 * name once instead of reading the title again as a description.
 */
export function IconButton({ icon, label, onClick, id, class: className }: IconButtonProps) {
	return (
		<button type="button" id={id} class={className ? `icon-button ${className}` : 'icon-button'} aria-label={label} title={label} onClick={onClick}>
			<Icon name={icon} />
		</button>
	);
}
