import type { AttackPatternId } from "@/drone/formationMath";
import type { TemplateDefinition, TemplateId } from "./types";

export interface AttackPatternMeta {
  id: AttackPatternId;
  name: string;
  tag: string;
  baseTemplateId: TemplateId;
  description: string;
  swatches: readonly [string, string, string];
}

export const ATTACK_PATTERNS: ReadonlyArray<AttackPatternMeta> = [
  {
    id: "pincer_strike",
    name: "Pincer Strike",
    tag: "ATTACK",
    baseTemplateId: "terminal_breach",
    description: "Two 3D drone wings dive from opposite upper corners, cross paths, and snap onto image contours.",
    swatches: ["#0B0D0E", "#D2FF00", "#F5F7F8"],
  },
  {
    id: "orbital_breach",
    name: "Orbital Breach",
    tag: "SIEGE",
    baseTemplateId: "classic_fireworks",
    description: "Swarm spins in a tight 3D vortex around the image plane, peeling inward in staggered waves.",
    swatches: ["#050914", "#5DA8FF", "#D2FF00"],
  },
  {
    id: "barrage_convergence",
    name: "Barrage Convergence",
    tag: "VOLLEY",
    baseTemplateId: "blueprint_minimal",
    description: "Depth-plane vector volley with spring-damper braking and an impact shockwave ring.",
    swatches: ["#040812", "#FF5A1F", "#D2FF00"],
  },
  {
    id: "diwali_breach",
    name: "Diwali Breach",
    tag: "FESTIVAL",
    baseTemplateId: "diwali_lights",
    description: "Amber, gold, and white pincer wings converging into a diya/lotus or portrait frame.",
    swatches: ["#140A03", "#FFB84D", "#FF5A1F"],
  },
  {
    id: "holi_crossfire",
    name: "Holi Crossfire",
    tag: "FESTIVAL",
    baseTemplateId: "holi_rangotsav",
    description: "Multi-wave radial color bursts locking onto a crest, monogram, or group photo.",
    swatches: ["#110514", "#FF3CA6", "#22E4D2"],
  },
  {
    id: "tiranga_lockon",
    name: "Tiranga Lock-On",
    tag: "NATIONAL",
    baseTemplateId: "tiranga_pride",
    description: "Crisp saffron, white, and green geometric lock-ons anchored by a rotating Ashoka Chakra.",
    swatches: ["#050B14", "#FF9933", "#138808"],
  },
  {
    id: "birthday_strike",
    name: "Birthday Strike",
    tag: "CELEBRATION",
    baseTemplateId: "birthday_spark",
    description: "Volt & magenta confetti spirals launching from horizon to frame the celebration portrait.",
    swatches: ["#100B05", "#D2FF00", "#FF5E9C"],
  },
  {
    id: "anniversary_strike",
    name: "Anniversary Strike",
    tag: "CELEBRATION",
    baseTemplateId: "anniversary_rings",
    description: "Interlocking champagne-gold vortex rings converging smoothly around couple silhouettes.",
    swatches: ["#0F0B0D", "#F5E2B8", "#D9A962"],
  },
];

export const DRONE_TEMPLATES: ReadonlyArray<TemplateDefinition> = [
  {
    id: "terminal_breach",
    name: "Terminal Breach",
    shortLabel: "BREACH",
    category: "signature",
    description: "Cascading monochrome code stream converges into your subject one silhouette at a time.",
    swatches: ["#0B0D0E", "#F5F7F8", "#D2FF00"],
    defaultIntro: "hacked",
    tag: "SIGNATURE",
  },
  {
    id: "classic_fireworks",
    name: "Classic Skyline Fireworks",
    shortLabel: "SKYLINE",
    category: "signature",
    description: "Launch from behind a night skyline, swirl into a 3D globe, then lock into the portrait with bursts.",
    swatches: ["#050914", "#FFD5B0", "#5DA8FF"],
    defaultIntro: "instant",
    tag: "ORIGINAL",
  },
  {
    id: "diwali_lights",
    name: "Diwali Diya & Lotus",
    shortLabel: "DIWALI",
    category: "festival",
    description: "Warm golden diya flame and concentric lotus petals frame your celebration portrait.",
    swatches: ["#140A03", "#FFB84D", "#FF5A1F"],
    defaultIntro: "instant",
    tag: "FESTIVAL",
  },
  {
    id: "holi_rangotsav",
    name: "Holi Radial Burst",
    shortLabel: "HOLI",
    category: "festival",
    description: "Vivid gulal powder rings of magenta, saffron gold, teal, and emerald radiate outward.",
    swatches: ["#110514", "#FF3CA6", "#22E4D2"],
    defaultIntro: "instant",
    tag: "FESTIVAL",
  },
  {
    id: "tiranga_pride",
    name: "Republic / Independence Chakra",
    shortLabel: "TIRANGA",
    category: "festival",
    description: "Saffron, crisp white, and India green bands anchored by a rotating 24-spoke Ashoka Chakra.",
    swatches: ["#050B14", "#FF9933", "#138808"],
    defaultIntro: "instant",
    tag: "NATIONAL",
  },
  {
    id: "pongal_kite",
    name: "Pongal / Sankranti Kite",
    shortLabel: "SANKRANTI",
    category: "festival",
    description: "Soaring diamond patang kite formation with trailing ribbon nodes in sunrise amber.",
    swatches: ["#061116", "#FFD24A", "#FF5A1F"],
    defaultIntro: "instant",
    tag: "FESTIVAL",
  },
  {
    id: "eid_lantern",
    name: "Eid Crescent & Lantern",
    shortLabel: "EID",
    category: "festival",
    description: "Crisp crescent moon arc and hanging fanoos lantern geometry in emerald and warm gold.",
    swatches: ["#051014", "#F2DC8C", "#2ED8A8"],
    defaultIntro: "instant",
    tag: "FESTIVAL",
  },
  {
    id: "navratri_garba",
    name: "Navratri Garba Motif",
    shortLabel: "NAVRATRI",
    category: "festival",
    description: "Counter-rotating vermilion and marigold dance rings synchronized for festive energy.",
    swatches: ["#160508", "#FF405A", "#FFC857"],
    defaultIntro: "instant",
    tag: "FESTIVAL",
  },
  {
    id: "lohri_bonfire",
    name: "Lohri Bonfire",
    shortLabel: "LOHRI",
    category: "festival",
    description: "Rising amber ember column sweeping upward into a glowing celebratory crest.",
    swatches: ["#160903", "#FF9838", "#FF4D1A"],
    defaultIntro: "hacked",
    tag: "FESTIVAL",
  },
  {
    id: "birthday_spark",
    name: "Birthday Spark",
    shortLabel: "BIRTHDAY",
    category: "celebration",
    description: "Dynamic confetti spiral and crown sparkles framed around the guest of honor.",
    swatches: ["#100B05", "#D2FF00", "#FF5E9C"],
    defaultIntro: "instant",
    tag: "CELEBRATION",
  },
  {
    id: "anniversary_rings",
    name: "Anniversary Rings",
    shortLabel: "ANNIVERSARY",
    category: "celebration",
    description: "Interlocking champagne-gold orbital rings converging smoothly around couple portraits.",
    swatches: ["#0F0B0D", "#F5E2B8", "#D9A962"],
    defaultIntro: "instant",
    tag: "CELEBRATION",
  },
  {
    id: "blueprint_minimal",
    name: "Blueprint Minimal",
    shortLabel: "BLUEPRINT",
    category: "event",
    description: "Ultra-clean monochrome coordinate grid with Acid Volt telemetry crosshairs.",
    swatches: ["#040812", "#E8F2FF", "#D2FF00"],
    defaultIntro: "hacked",
    tag: "MINIMAL",
  },
];

export function getTemplateById(id: TemplateId): TemplateDefinition {
  return DRONE_TEMPLATES.find((t) => t.id === id) ?? DRONE_TEMPLATES[0];
}
