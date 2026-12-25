import type { ComponentProps, Ref } from 'preact';

import { type ButtonKind, buttonClass } from '../../shared/controls';
import { Icon } from './icon';

type ButtonProps = Omit<ComponentProps<'button'>, 'class' | 'className' | 'icon' | 'ref'> & { kind: ButtonKind; icon?: string; class?: string; innerRef?: Ref<HTMLButtonElement> };

export function Button({ kind, icon, class: extra, innerRef, children, type = 'button', ...rest }: ButtonProps) {
	return (
		<button {...rest} type={type} ref={innerRef} class={extra ? `${buttonClass(kind)} ${extra}` : buttonClass(kind)}>
			{icon ? <Icon path={icon} /> : null}
			{children}
		</button>
	);
}
