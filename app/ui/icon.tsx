import { ICON_ATTRIBUTES, shapesOf } from '../../shared/icons/render';

/** `icon`: an icon of shared/icons/. Screen readers skip it: the button's text, or the label of an `IconButton`, names the action. */
export function Icon({ icon }: { icon: string }) {
	return <svg class="icon" {...ICON_ATTRIBUTES} dangerouslySetInnerHTML={{ __html: shapesOf(icon) }} />;
}
