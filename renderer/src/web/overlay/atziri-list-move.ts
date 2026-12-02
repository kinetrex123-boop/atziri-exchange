// Atziri Exchange: drag and drop in a list of items with an id (trade links of
// Craft > Méthodes): the dragged item takes the place of the one dropped on.
export function moveById<T extends { id: number }>(list: T[], fromId: number, toId: number): T[] {
  const from = list.findIndex((x) => x.id === fromId);
  const to = list.findIndex((x) => x.id === toId);
  if (from === -1 || to === -1 || from === to) return list;
  const out = [...list];
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}
