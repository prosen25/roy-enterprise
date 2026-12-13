/** Allow only same-site relative paths as post-login targets (blocks open redirects). */
export function safeCallbackUrl(url: string | null | undefined, fallback: string): string {
  if (!url || !url.startsWith("/") || url.startsWith("//") || url.includes("\\")) return fallback;
  return url;
}
