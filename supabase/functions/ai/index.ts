// POST { action: 'food-analyze' | 'chat' | 'exercise-plan', payload }
// Signed-in users only; AI keys stay in Supabase secrets.
import { withSupabase } from 'npm:@supabase/server@1';
import { ZodError } from 'zod';
import { runAction } from '../_shared/actions.ts';

const MAX_BODY = 9 * 1024 * 1024;

const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.');
    if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return fail(413, 'too_large', 'Request is too large.');

    const { data: allowed, error } = await ctx.supabase.rpc('consume_ai_quota');
    if (error) return fail(500, 'internal_error', 'Something went wrong.');
    if (!allowed) return fail(429, 'rate_limited', 'You have asked a lot just now. Please try again later.');

    try {
      const body = await req.json();
      const result = await runAction(body?.action, body?.payload);
      return result ? Response.json(result) : fail(400, 'unknown_action', 'Unknown action.');
    } catch (e) {
      if (e instanceof ZodError || e instanceof SyntaxError) return fail(400, 'validation_error', 'Invalid request.');
      // Never log the request or the error details: they can hold health data.
      return fail(500, 'internal_error', 'Something went wrong.');
    }
  }),
};
