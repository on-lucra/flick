/** Reject missing names while retaining the caller's accessible text verbatim. */
export function nonblank(text: string, field: string): string {
  if (!/[^\p{Cc}\p{Cf}\s]/u.test(text)) throw new Error(field + " cannot be blank.")
  return text
}
