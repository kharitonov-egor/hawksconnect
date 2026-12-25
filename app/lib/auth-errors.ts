import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js"

export const AUTH_UNAVAILABLE_MESSAGE = "Accounts are unavailable right now. Please try again later."

export function isAuthUnavailable(error: AuthError | null): boolean {
    return isAuthRetryableFetchError(error) || (error?.status ?? 0) >= 500
}
