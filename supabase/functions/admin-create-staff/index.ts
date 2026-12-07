import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  adminClient,
  corsHeaders,
  errorResponse,
  HttpError,
  json,
  requireActiveStaff,
} from "../_shared/auth.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = "Golden Apple Guest House <onboarding@resend.dev>"; // update once domain verified

const VALID_ROLES = [
  "super_admin", "general_manager", "assistant_manager", "front_desk", "accountant",
  "housekeeper", "maintenance_officer", "kitchen_staff", "store_manager", "security",
  "hr", "auditor",
];

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = adminClient();
    const { userId: callerId } = await requireActiveStaff(req, supabaseAdmin, ["super_admin"]);

    const { email, full_name, role, password } = await req.json();

    if (!email || !full_name || !role || !password) {
      throw new HttpError(400, "Missing required fields: email, full_name, role, password");
    }
    if (!VALID_ROLES.includes(role)) {
      throw new HttpError(400, "Invalid role.");
    }
    if (password.length < 8) {
      throw new HttpError(400, "Password must be at least 8 characters.");
    }

    // Role goes in app_metadata, which only the service role can set — the
    // database trigger trusts app_metadata and ignores user-supplied metadata.
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
      app_metadata: { role },
    });

    if (createError) throw createError;

    // Make the staff row authoritative regardless of which version of the
    // database trigger is live (safe to deploy before or after the migration).
    const { error: staffError } = await supabaseAdmin
      .from("staff")
      .update({ full_name, role, is_active: true })
      .eq("id", newUser.user.id);

    if (staffError) {
      await supabaseAdmin.auth.admin.deleteUser(newUser.user.id);
      throw new HttpError(500, `Account could not be set up: ${staffError.message}`);
    }

    // Best-effort welcome email — the account works regardless.
    let emailSent = false;
    try {
      const emailResult = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [email],
          subject: "Your Golden Apple ERP Account",
          html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
              <h2 style="color: #a3872b;">Golden Apple Guest House</h2>
              <p>Hi ${escapeHtml(String(full_name))},</p>
              <p>An account has been created for you on the Golden Apple ERP system. Please ask your administrator for your login password if it wasn't shared with you directly.</p>
              <p>You can change your password after logging in from your account settings.</p>
              <p style="color: #999; font-size: 12px;">Golden Apple Guest House</p>
            </div>
          `,
        }),
      });
      emailSent = emailResult.ok;
    } catch (_) {
      emailSent = false;
    }

    await supabaseAdmin.from("audit_log").insert({
      actor_id: callerId,
      action: "staff_account_created",
      entity_table: "staff",
      entity_id: newUser.user.id,
      details: { email, role, email_sent: emailSent },
    });

    return json({ success: true, user: newUser.user });
  } catch (err) {
    return errorResponse(err);
  }
});
