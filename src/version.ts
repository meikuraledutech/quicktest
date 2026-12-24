import { version } from "../package.json";

/** This app's version. The installer gets the same one. */
export const VERSION = version;

export const isOlder = (version: string, than: string) => version.localeCompare(than, "en", { numeric: true }) < 0;

/** The row ID of the "test" that only tells students to update. Apps from before 0.2.0 don't check their
 *  version: they give whichever public test comes first, so this one does. */
export const UPDATE_NOTICE = "old-version";
