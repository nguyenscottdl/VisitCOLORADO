// Admin login check

export const USER = 'darkxwolf17';
const PASS = 'copper9';
export const MAX_TRIES = 3;
export const LOCK_MS = 5000;

export const checkLogin = (user, pass) => String(user).trim() === USER && pass === PASS;
