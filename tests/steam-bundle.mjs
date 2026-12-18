import { join } from 'node:path';
import { resolveSteamBundle } from '../scripts/steam-patches.mjs';

export const steamBundle = resolveSteamBundle(process.env.TROPHY_STEAM_BUNDLE
  || join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Steam', 'steamui'));
