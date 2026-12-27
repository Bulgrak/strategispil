// Everything the game leaves to chance. Tests replace Math.random to get the same game every time.

// A whole number from 0 up to, but not including, count.
export function below(count) { return Math.floor(Math.random() * count); }

export function oneOf(list) { return list[below(list.length)]; }

// One of a list, where weightOf(item) says how likely each is.
export function byWeight(list, weightOf) {
  let left = Math.random() * list.reduce((sum, item) => sum + weightOf(item), 0);
  return list.find((item) => (left -= weightOf(item)) < 0) || list[list.length - 1];
}

export function shuffled(list) {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const k = below(i + 1);
    [all[i], all[k]] = [all[k], all[i]];
  }
  return all;
}
