import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import webpush from "npm:web-push@3.6.7";
import {
  adminClient,
  corsHeaders,
  errorResponse,
  HttpError,
  json,
  requireActiveStaff,
} from "../_shared/auth.ts";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

webpush.setVapidDetails(VAPID_SUBJECT!, VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);

// Only signed-in, active staff may send notifications.
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = adminClient();
    await requireActiveStaff(req, supabase);

    // staffId: send to one person. staffIds: send to several. Both accepted.
    const { staffId, staffIds, title, body, url, tag } = await req.json();

    const targetIds: string[] = staffIds ?? (staffId ? [staffId] : []);
    if (!Array.isArray(targetIds) || targetIds.length === 0) {
      throw new HttpError(400, "No target staff member(s) provided.");
    }
    if (targetIds.length > 100 || !targetIds.every((id) => typeof id === "string" && UUID_RE.test(id))) {
      throw new HttpError(400, "Invalid target staff list.");
    }
    if (typeof title !== "string" || title.length > 200 || (body != null && String(body).length > 1000)) {
      throw new HttpError(400, "Invalid notification content.");
    }
    // Only allow in-app links, so a notification can't send staff to an outside site.
    const safeUrl = typeof url === "string" && url.startsWith("/") && !url.startsWith("//") ? url : "/";

    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("*")
      .in("staff_id", targetIds);

    if (error) throw error;

    const payload = JSON.stringify({ title, body, url: safeUrl, tag });

    const results = await Promise.allSettled(
      (subscriptions ?? []).map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
          {
            // High urgency + 24h TTL so it's delivered promptly but survives brief offline periods.
            urgency: "high",
            TTL: 60 * 60 * 24,
          }
        )
      )
    );

    // Clean up subscriptions that are no longer valid (expired/unsubscribed on the device)
    const deadEndpoints: string[] = [];
    results.forEach((r, i) => {
      if (r.status === "rejected" && (r.reason?.statusCode === 404 || r.reason?.statusCode === 410)) {
        deadEndpoints.push(subscriptions![i].endpoint);
      }
    });
    if (deadEndpoints.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", deadEndpoints);
    }

    const sent = results.filter((r) => r.status === "fulfilled").length;

    return json({ success: true, sent, total: subscriptions?.length ?? 0 });
  } catch (err) {
    return errorResponse(err);
  }
});
