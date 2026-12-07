import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json({ error: err.message }, err.status);
  const message = err instanceof Error ? err.message : String(err);
  return json({ error: message }, 400);
}

export function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// Verifies the caller is a signed-in, ACTIVE staff member (optionally with one of
// `allowedRoles`). The public anon key alone is rejected: it carries no user.
export async function requireActiveStaff(
  req: Request,
  admin: SupabaseClient,
  allowedRoles?: string[],
): Promise<{ userId: string; role: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new HttpError(401, "Missing authorization.");

  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) throw new HttpError(401, "Invalid or expired session.");

  const { data: staff, error: staffError } = await admin
    .from("staff")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (staffError) throw new HttpError(500, "Could not verify staff account.");
  if (!staff || staff.is_active === false) {
    throw new HttpError(403, "Your account is not active.");
  }
  if (allowedRoles && !allowedRoles.includes(staff.role)) {
    throw new HttpError(403, "You do not have permission to do this.");
  }

  return { userId: user.id, role: staff.role };
}
