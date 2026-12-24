export function shuffled<T>(items: readonly T[], random: (below: number) => number): T[] {
	const result = items.slice();
	for (let i = result.length - 1; i > 0; i--) {
		const j = random(i + 1);
		const swap = result[i];
		result[i] = result[j];
		result[j] = swap;
	}
	return result;
}
