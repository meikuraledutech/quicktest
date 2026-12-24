import { version } from "../package.json";

/** This app's version. The installer gets the same one. */
export const VERSION = version;

export const isOlder = (version: string, than: string) => version.localeCompare(than, "en", { numeric: true }) < 0;
