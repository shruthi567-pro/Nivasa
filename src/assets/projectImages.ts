import duplexContemporary3D from './images/duplex_contemporary_3d_1793551673879.jpg';
import modernHousePlan3D from './images/modern_house_plan_3d_1793552814985.jpg';
import urbanCompact3D from './images/urban_compact_3d_1793551674510.jpg';
import vastuLoginHero from './images/vastu_login_hero_1793551672907.jpg';
import villaModern3D from './images/villa_modern_3d_1793551672915.jpg';
import welcomeArchitectBg from './images/welcome_architect_bg_1793552815304.jpg';
import loginVillaHeroImg from './images/nivasa_login_villa_1793566660176.jpg';
import upperFloorCutawayImg from './images/upper_floor_cutaway_1793566660345.jpg';

export const APP_IMAGES = {
  villaModern: villaModern3D,
  duplexContemporary: duplexContemporary3D,
  urbanCompact: urbanCompact3D,
  modernHousePlan: modernHousePlan3D,
  welcomeArchitectBg: welcomeArchitectBg,
  vastuLoginHero: vastuLoginHero,
  loginVillaHero: loginVillaHeroImg,
  upperFloorCutaway: upperFloorCutawayImg,
} as const;

/**
 * Resolves any legacy /src/assets/images/... or stale cached localStorage thumbnail URL
 * into a properly bundled Vite asset URL that works in both dev and published production builds.
 */
export function resolveProjectImage(url?: string): string {
  if (!url) return APP_IMAGES.modernHousePlan;

  const lower = url.toLowerCase();
  if (lower.includes('nivasa_login_villa')) return APP_IMAGES.loginVillaHero;
  if (lower.includes('upper_floor_cutaway')) return APP_IMAGES.upperFloorCutaway;
  if (lower.includes('villa_modern_3d')) return APP_IMAGES.villaModern;
  if (lower.includes('duplex_contemporary_3d')) return APP_IMAGES.duplexContemporary;
  if (lower.includes('urban_compact_3d')) return APP_IMAGES.urbanCompact;
  if (lower.includes('modern_house_plan_3d')) return APP_IMAGES.modernHousePlan;
  if (lower.includes('welcome_architect_bg')) return APP_IMAGES.welcomeArchitectBg;
  if (lower.includes('vastu_login_hero')) return APP_IMAGES.vastuLoginHero;

  return url;
}
