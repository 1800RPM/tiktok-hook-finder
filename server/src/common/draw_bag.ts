// A shuffled bag instead of a plain random draw: every entry is used once before any repeats.
// Plain draws gave a batch "school and work" in three of its first four BFRB memes and two Endo
// slideshows with the same hook; a model asked to rotate on its own falls back to its favourite.
// The bag lives as long as the server process, so single posts and batches share one rotation.
//
// `allowed` limits a draw to some entries (a promise that only fits some territories) without
// emptying the bag: the next allowed entry is taken, the rest stay for later draws. When none of
// the leftovers fit, a fresh round is added behind them, so a leftover still comes up next.
export function drawBag<T>(items: readonly T[]) {
    let bag: number[] = [];
    return (allowed?: readonly number[]): T => {
        const fits = (i: number) => !allowed || allowed.includes(i);
        if (!bag.some(fits)) bag = [...bag, ...items.map((_, i) => i).sort(() => Math.random() - 0.5)];
        const at = bag.findIndex(fits);
        return items[bag.splice(at, 1)[0]!]!;
    };
}
