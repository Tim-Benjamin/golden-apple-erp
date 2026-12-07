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

const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

// NOTE: This function is responsible ONLY for sending email. Activity logging to
// audit_log happens on the client via lib/activityLog.js.
// Only signed-in, active staff may call it — the public anon key alone is refused,
// so outsiders can't use it to send mail in the guest house's name.

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = adminClient();
    await requireActiveStaff(req, supabase);

    const { to, subject, html } = await req.json();

    if (typeof to !== "string" || !EMAIL_RE.test(to)) {
      throw new HttpError(400, "A single valid recipient address is required.");
    }
    if (typeof subject !== "string" || !subject.trim() || subject.length > 200) {
      throw new HttpError(400, "Invalid subject.");
    }
    if (typeof html !== "string" || !html.trim() || html.length > 50_000) {
      throw new HttpError(400, "Invalid message body.");
    }

    const { data: superAdmins } = await supabase
      .from("staff")
      .select("email")
      .eq("role", "super_admin")
      .eq("is_active", true);

    const superAdminEmails = (superAdmins ?? [])
      .map((s) => s.email)
      .filter((email) => email && email !== to);

    const sendResult = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [to],
        cc: superAdminEmails.length > 0 ? superAdminEmails : undefined,
        subject,
        html,
      }),
    });

    const sendData = await sendResult.json();

    if (!sendResult.ok) {
      return json({ error: sendData }, 500);
    }

    return json({ success: true, data: sendData });
  } catch (err) {
    return errorResponse(err);
  }
});
