import { Choice } from './choice';
import { Icon } from './icon';

type RadiosProps<T extends string> = { name: string; legend: string; options: Record<T, string>; icons?: Record<T, string>; chosen: T; onChoose: (value: T) => void };

/** A group of radio buttons, one for each of `options`, in their order. */
export function Radios<T extends string>({ name, legend, options, icons, chosen, onChoose }: RadiosProps<T>) {
	return (
		<fieldset>
			<legend>{legend}</legend>
			{(Object.keys(options) as T[]).map((value) => (
				<Choice key={value} type="radio" name={name} value={value} checked={value === chosen} onChange={() => onChoose(value)}>
					{icons ? <Icon icon={icons[value]} /> : null}
					{options[value]}
				</Choice>
			))}
		</fieldset>
	);
}
