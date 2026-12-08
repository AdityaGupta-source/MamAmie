// Erases the signed-in user: Vault files first, then the auth user (which cascades to every table).
import { withSupabase } from 'npm:@supabase/server@1';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const fail = () => Response.json({ error: 'internal_error', message: 'Could not delete the account. Please try again.' }, { status: 500 });
    if (req.method !== 'POST') return Response.json({ error: 'method_not_allowed' }, { status: 405 });

    // The id comes from the verified token, never from the request body.
    const userId = ctx.jwtClaims?.sub;
    if (!userId) return Response.json({ error: 'unauthorized' }, { status: 401 });

    const vault = ctx.supabaseAdmin.storage.from('vault');
    for (;;) {
      const { data, error } = await vault.list(userId, { limit: 100 });
      if (error) return fail();
      if (!data.length) break;
      const { error: removeError } = await vault.remove(data.map((f) => `${userId}/${f.name}`));
      if (removeError) return fail();
    }

    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId);
    return error ? fail() : new Response(null, { status: 204 });
  }),
};
