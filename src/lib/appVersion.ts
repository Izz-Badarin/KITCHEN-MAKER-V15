/**
 * Single source of truth for offline cache, app version, build stamp, and GitHub release links.
 * Keep OFFLINE_CACHE_VERSION synchronized with public/sw.js CACHE name.
 */
export const APP_VERSION = "11.0.0";
export const APP_BUILD_COMMIT = "local";
export const OFFLINE_CACHE_VERSION = "v25";
export const OFFLINE_CACHE_NAME = `cnc-cabinet-designer-${OFFLINE_CACHE_VERSION}`;

export const GITHUB_REPO_OWNER = "Izz-Badarin";
export const GITHUB_REPO_NAME = "KITCHEN-MAKER-V15";
export const GITHUB_REPO_SLUG = `${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const GITHUB_LATEST_RELEASE_URL = `${GITHUB_RELEASES_URL}/latest`;
export const GITHUB_ACTIONS_EXE_URL = `${GITHUB_REPO_URL}/actions/workflows/build-windows-exe.yml`;
