/**
 * Pure 3D Drone Show Template Library (12 self-contained choreographies).
 * No image uploads or backend processing required.
 */

export type GalleryCategory = "all" | "signature" | "tactical" | "festival" | "celebration";

export type LedPaletteMode = "default" | "mono" | "volt";

export type ManeuverType =
  | "ds_scatter"
  | "pincer"
  | "orbital"
  | "volley"
  | "mandala"
  | "radial"
  | "wheel"
  | "lantern"
  | "kite"
  | "cake"
  | "heart_rings"
  | "starburst";

export interface DroneTemplate3D {
  id: ManeuverType;
  name: string;
  shortCode: string;
  category: Exclude<GalleryCategory, "all">;
  description: string;
  tag: string;
  accentHex: string;
  secondaryHex: string;
  swatches: readonly [string, string, string];
  defaultSpeed: number;
  defaultSpread: number;
}

export const DRONE_TEMPLATE_CATALOG: ReadonlyArray<DroneTemplate3D> = [
  {
    id: "ds_scatter",
    name: "DS Aerospace Monogram",
    shortCode: "DS-01",
    category: "signature",
    description: "Sculpted chamfered 'DS' monogram that fractures along distinct multi-directional 3D escape vectors.",
    tag: "SIGNATURE",
    accentHex: "#D2FF00",
    secondaryHex: "#F5F7F8",
    swatches: ["#0B0D0E", "#F5F7F8", "#D2FF00"],
    defaultSpeed: 1.0,
    defaultSpread: 1.0,
  },
  {
    id: "pincer",
    name: "Pincer Strike",
    shortCode: "TAC-01",
    category: "tactical",
    description: "Two high-speed quadcopter wings dive from opposite upper corners and lock into a central diamond emblem.",
    tag: "TACTICAL",
    accentHex: "#D2FF00",
    secondaryHex: "#FF5A1F",
    swatches: ["#0B0D0E", "#D2FF00", "#FF5A1F"],
    defaultSpeed: 1.25,
    defaultSpread: 1.15,
  },
  {
    id: "orbital",
    name: "Orbital Vortex",
    shortCode: "TAC-02",
    category: "tactical",
    description: "Drones spiral tightly inside a 3D ring vortex before fanning outward into a geodesic shell.",
    tag: "TACTICAL",
    accentHex: "#6EA8FF",
    secondaryHex: "#D2FF00",
    swatches: ["#050914", "#6EA8FF", "#D2FF00"],
    defaultSpeed: 1.05,
    defaultSpread: 1.0,
  },
  {
    id: "volley",
    name: "Vector Volley",
    shortCode: "TAC-03",
    category: "tactical",
    description: "Staggered horizon-to-center launch with spring-damper braking into a layered shield grid.",
    tag: "TACTICAL",
    accentHex: "#F5F7F8",
    secondaryHex: "#FF5A1F",
    swatches: ["#070A0E", "#F5F7F8", "#FF5A1F"],
    defaultSpeed: 1.35,
    defaultSpread: 1.2,
  },
  {
    id: "mandala",
    name: "Diwali Diya & Lotus",
    shortCode: "IND-01",
    category: "festival",
    description: "3D sculpted diya lamp and flame encircled by a rotating golden lotus mandala.",
    tag: "FESTIVAL",
    accentHex: "#FFB84D",
    secondaryHex: "#F5F7F8",
    swatches: ["#140A03", "#FFB84D", "#FF5A1F"],
    defaultSpeed: 0.9,
    defaultSpread: 1.0,
  },
  {
    id: "radial",
    name: "Holi Color Burst",
    shortCode: "IND-02",
    category: "festival",
    description: "Concentric radial 3D burst rings cycling through vivid gulal magenta, gold, teal, and emerald LEDs.",
    tag: "FESTIVAL",
    accentHex: "#FF3CA6",
    secondaryHex: "#22E4D2",
    swatches: ["#110514", "#FF3CA6", "#22E4D2"],
    defaultSpeed: 1.15,
    defaultSpread: 1.1,
  },
  {
    id: "wheel",
    name: "Republic / Independence Chakra",
    shortCode: "IND-03",
    category: "festival",
    description: "Spinning 24-spoke 3D Ashoka Chakra wheel framed by crisp saffron, white, and India green arcs.",
    tag: "NATIONAL",
    accentHex: "#FF9933",
    secondaryHex: "#138808",
    swatches: ["#050B14", "#FF9933", "#138808"],
    defaultSpeed: 0.95,
    defaultSpread: 1.0,
  },
  {
    id: "lantern",
    name: "Eid Crescent & Lantern",
    shortCode: "IND-04",
    category: "festival",
    description: "Sculpted 3D crescent moon silhouette paired with a suspended glowing geometric fanoos lantern.",
    tag: "FESTIVAL",
    accentHex: "#F2DC8C",
    secondaryHex: "#2ED8A8",
    swatches: ["#040F12", "#F2DC8C", "#2ED8A8"],
    defaultSpeed: 0.85,
    defaultSpread: 1.0,
  },
  {
    id: "kite",
    name: "Makar Sankranti / Pongal Kite",
    shortCode: "IND-05",
    category: "festival",
    description: "Tilting 3D diamond patang kite soaring smoothly with an undulating ribbon tail wave.",
    tag: "FESTIVAL",
    accentHex: "#FFD24A",
    secondaryHex: "#FF5A1F",
    swatches: ["#061116", "#FFD24A", "#FF5A1F"],
    defaultSpeed: 1.0,
    defaultSpread: 1.05,
  },
  {
    id: "cake",
    name: "Birthday Cake & Balloons",
    shortCode: "CEL-01",
    category: "celebration",
    description: "3D two-tier birthday cake with flickering candle flames surrounded by a floating balloon cluster.",
    tag: "CELEBRATION",
    accentHex: "#FF5E9C",
    secondaryHex: "#D2FF00",
    swatches: ["#100B0D", "#FF5E9C", "#D2FF00"],
    defaultSpeed: 0.95,
    defaultSpread: 1.0,
  },
  {
    id: "heart_rings",
    name: "Anniversary Rings & Heart",
    shortCode: "CEL-02",
    category: "celebration",
    description: "Interlocking 3D champagne-gold rings embracing a luminous geometric heart formation.",
    tag: "CELEBRATION",
    accentHex: "#F5E2B8",
    secondaryHex: "#FF5E7E",
    swatches: ["#100A0C", "#F5E2B8", "#FF5E7E"],
    defaultSpeed: 0.9,
    defaultSpread: 1.0,
  },
  {
    id: "starburst",
    name: "New Year Starburst",
    shortCode: "CEL-03",
    category: "celebration",
    description: "Sweeping 3D countdown arc launching into an expanding Fibonacci starburst sphere.",
    tag: "CELEBRATION",
    accentHex: "#D2FF00",
    secondaryHex: "#FFD24A",
    swatches: ["#06070B", "#D2FF00", "#FFD24A"],
    defaultSpeed: 1.2,
    defaultSpread: 1.15,
  },
];

export const GALLERY_CATEGORIES: ReadonlyArray<{ id: GalleryCategory; label: string }> = [
  { id: "all", label: "All (12)" },
  { id: "signature", label: "Signature" },
  { id: "tactical", label: "Tactical" },
  { id: "festival", label: "Indian Festivals" },
  { id: "celebration", label: "Celebrations" },
];
