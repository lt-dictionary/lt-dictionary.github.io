import type { ComponentProps } from 'preact';

import { CHECK } from '../../shared/controls';

type ChoiceProps = Omit<ComponentProps<'input'>, 'class' | 'className' | 'type'> & { type: 'checkbox' | 'radio' };

/** A checkbox or a radio button in its label. */
export function Choice({ children, ...input }: ChoiceProps) {
	return (
		<label class="choice">
			<input {...input} class={CHECK} /> {children}
		</label>
	);
}
