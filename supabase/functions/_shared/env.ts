// Secrets come from Supabase (Deno) in the cloud, or process.env when tested under Node.
declare const Deno: { env: { get(name: string): string | undefined } } | undefined;

export const env = (name: string, fallback = ''): string =>
  (typeof Deno !== 'undefined' ? Deno.env.get(name) : process.env[name]) || fallback;
