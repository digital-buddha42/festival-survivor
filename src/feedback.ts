// Feedback from testers. App registers a function that describes where the player is; the overlay
// (src/ui/Feedback.tsx) attaches that to the message so bug reports say where they happened.
export type FeedbackContext = Record<string, unknown>;
let getter: () => FeedbackContext = () => ({});
export const setFeedbackContext = (fn: () => FeedbackContext) => { getter = fn; };
export const readFeedbackContext = (): FeedbackContext => { try { return getter(); } catch (e) { return {}; } };
export const OPEN_FEEDBACK = "fs-open-feedback";
/** Anything (title, venue select, pause menu) calls this to open the feedback box. */
export const openFeedback = () => window.dispatchEvent(new Event(OPEN_FEEDBACK));
