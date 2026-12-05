import 'server-only';
import { isDeployed } from './deploy-guard';

/**
 * The e2e pose-detector test double is only offered when the server explicitly enables
 * it (E2E_FAKE_DETECTOR=1, set by playwright.config.ts) AND the page asks for it with
 * `?detector=fake`. Never in a real deployment (DEPLOY_ENV=production).
 */
export function fakeDetectorAllowed(query: string | string[] | undefined): boolean {
  return !isDeployed(process.env) && process.env.E2E_FAKE_DETECTOR === '1' && query === 'fake';
}
