import 'server-only';

/**
 * The e2e pose-detector test double is only offered when the server explicitly enables
 * it (E2E_FAKE_DETECTOR=1, set by playwright.config.ts) AND the page asks for it with
 * `?detector=fake`. Real deployments never set the variable.
 */
export function fakeDetectorAllowed(query: string | string[] | undefined): boolean {
  return process.env.E2E_FAKE_DETECTOR === '1' && query === 'fake';
}
