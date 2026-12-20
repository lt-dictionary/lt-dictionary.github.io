/** Where a box stands: `table` is the index of its table among the list's tables, -1 outside a table. */
export type Position = { table: number; row: number; column: number };

/**
 * The indexes of the boxes a range from `from` to `to` covers. Inside one table it is the rectangle of rows and
 * columns between the two, so one column of a declension can be taken alone; otherwise it is the list's order.
 */
export function rangeBetween(positions: Position[], from: number, to: number): number[] {
	const a = positions[from];
	const b = positions[to];
	const out: number[] = [];
	if (a.table >= 0 && a.table === b.table) {
		const [top, bottom] = [Math.min(a.row, b.row), Math.max(a.row, b.row)];
		const [left, right] = [Math.min(a.column, b.column), Math.max(a.column, b.column)];
		positions.forEach((p, i) => {
			if (p.table === a.table && p.row >= top && p.row <= bottom && p.column >= left && p.column <= right) out.push(i);
		});
		return out;
	}
	for (let i = Math.min(from, to); i <= Math.max(from, to); i++) out.push(i);
	return out;
}

function positionsOf(boxes: HTMLInputElement[]): Position[] {
	const tables: Element[] = [];
	return boxes.map((box) => {
		const cell = box.closest('td, th') as HTMLTableCellElement | null;
		const table = cell ? cell.closest('table') : null;
		if (!cell || !table) return { table: -1, row: 0, column: 0 };
		if (tables.indexOf(table) < 0) tables.push(table);
		return { table: tables.indexOf(table), row: (cell.parentElement as HTMLTableRowElement).rowIndex, column: cell.cellIndex };
	});
}

/**
 * Lets a click with Shift on one of `boxes()` set every box from the last box changed to this one, as this one
 * was set. `boxes()` is read at each click, in page order; a last box no longer among them counts as none, so a
 * list built anew forgets it. Each box set gets a bubbling `change`, as if the learner had clicked it.
 */
export function rangeSelect(group: Element, boxes: () => HTMLInputElement[]): void {
	let anchor: HTMLInputElement | null = null;
	// Shift+Space makes a click whose shiftKey not every browser sets, so the key press is remembered.
	let spaceWithShift = false;
	let shiftClick = false;
	let setting = false;
	group.addEventListener('keydown', (event) => {
		const key = event as KeyboardEvent;
		if (key.key === ' ') spaceWithShift = key.shiftKey;
	});
	// Without this, Shift-clicking a label selects the page's text between the two clicks.
	group.addEventListener('mousedown', (event) => {
		const target = event.target as Element;
		if ((event as MouseEvent).shiftKey && target.closest('label, input[type="checkbox"]')) event.preventDefault();
	});
	group.addEventListener('click', (event) => {
		const box = event.target as HTMLInputElement;
		if (boxes().indexOf(box) < 0) return;
		shiftClick = (event as MouseEvent).shiftKey || spaceWithShift;
		spaceWithShift = false;
		box.focus();
	});
	// The range is set on the clicked box's change, not its click: a view such as Preact may draw the list again
	// between the two and would put back the clicked box's old state.
	group.addEventListener('change', (event) => {
		if (setting) return;
		const box = event.target as HTMLInputElement;
		const list = boxes();
		const at = list.indexOf(box);
		if (at < 0) return;
		const shift = shiftClick;
		shiftClick = false;
		const from = anchor ? list.indexOf(anchor) : -1;
		anchor = box;
		if (!shift || from < 0 || from === at) return;
		setting = true;
		for (const i of rangeBetween(positionsOf(list), from, at)) {
			const other = list[i];
			if (other === box || other.disabled || other.checked === box.checked) continue;
			other.checked = box.checked;
			other.dispatchEvent(new Event('change', { bubbles: true }));
		}
		setting = false;
	});
}
