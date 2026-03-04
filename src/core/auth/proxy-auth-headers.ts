/**
 * Header used by proxy.ts to pass the authenticated user id into the same request pipeline.
 */
export const PROXY_AUTH_USER_ID_HEADER = "x-revis-auth-user-id";

/**
 * Header used by proxy.ts to pass the authenticated user email into the same request pipeline.
 */
export const PROXY_AUTH_USER_EMAIL_HEADER = "x-revis-auth-user-email";

/**
 * Marker header used by proxy.ts to indicate auth headers were set by trusted proxy logic.
 */
export const PROXY_AUTH_TRUSTED_HEADER = "x-revis-auth-trusted";
