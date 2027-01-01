/** Every building, in the order they are shown. `most` is how many apps have a window; the rest are listed at the end of the page. `bird` and `windows` are what it comes with; without them there is nothing to choose. */
export const DESIGNS = [
  { id: "giant", name: "Skyscraper", text: "A lit tower over a night city, with a big screen for every app", kind: "Flight", most: 12, bird: "stork", windows: "glass", wall: true },
  { id: "tower", name: "Glass boxes", text: "Black glass that clears when the bird arrives", kind: "Flight", most: 11, bird: "stork", windows: "glass", wall: true },
  { id: "gothic", name: "Gothic canal", text: "Pointed black windows along a canal", kind: "Flight", most: 24, bird: "stork", windows: "glass", wall: true },
  { id: "casement", name: "Brick street", text: "Leaded windows that swing open", kind: "Flight", most: 24, bird: "stork", windows: "leaded", wall: true },
  { id: "street", name: "Little bird", text: "Sliding screens and a small bird in a brick street", kind: "Flight", most: 24, bird: "swallow", windows: "screens", wall: true },
  { id: "brick", name: "One per floor", text: "A brick house that grows with your list", kind: "Page", most: 99, windows: "screens" },
  { id: "shutters", name: "Green shutters", text: "Two flats on every floor, with shutters to open", kind: "Page", most: 99, windows: "shutters" },
  { id: "flat", name: "Line drawing", text: "A black and white house, drawn with lines", kind: "Page", most: 99 },
  { id: "list", name: "Plain list", text: "Rows and links, the lightest page", kind: "Page", most: 99 },
];
export const BIRDS = [["stork", "Stork"], ["swallow", "Swallow"], ["robin", "Robin"], ["parrot", "Parrot"], ["owl", "Owl"], ["gull", "Gull"]];
export const WINDOWS = [["glass", "Black glass"], ["leaded", "Leaded glass"], ["shutters", "Shutters"], ["screens", "Paper screens"], ["blinds", "Blinds"], ["curtains", "Curtains"]];
/** A choice is a name, or an object with the name and colours. */
export const spell = (v, rest = {}) => (typeof v === "string" ? { kind: v, ...rest } : { ...v, ...rest });
