/** The apps open the policy in the browser, at the site's public address. */
export const PUBLIC_PRIVACY_POLICY_URL = 'https://tensho.app/privacy/'

/** The website links its own copy, served as-is from public/privacy/. */
export const privacyPolicyUrl = (
  native: boolean,
  base: string = import.meta.env.BASE_URL
): string => (native ? PUBLIC_PRIVACY_POLICY_URL : `${base}privacy/`)
