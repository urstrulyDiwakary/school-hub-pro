import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const deny = (message: string, status: number) => json({ error: message }, status);

async function getAuthorizedStaff(req: Request) {
  const authorization = req.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token || !authorization) return { error: deny("Please sign in with a staff account.", 401) };

  const url = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !publicKey) return { error: deny("Sign-in verification is unavailable.", 503) };

  const client = createClient(url, publicKey, { global: { headers: { Authorization: authorization } } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { error: deny("Please sign in again.", 401) };

  const roles = await Promise.all([
    client.rpc("has_role", { _user_id: data.user.id, _role: "school_admin" }),
    client.rpc("has_role", { _user_id: data.user.id, _role: "teacher" }),
  ]);
  if (!roles.some(({ data: hasRole, error: roleError }) => !roleError && hasRole === true)) {
    return { error: deny("Only school admins and teachers can run Support Insights.", 403) };
  }
  return { client };
}

function validRequest(body: unknown): body is {
  examName: string;
  className: string;
  passingPercent: number;
  students: Array<{ studentId: string; studentName: string; rollNo: string; subjects: Array<{ subject: string; marks: number; maxMarks: number }> }>;
} {
  if (!body || typeof body !== "object") return false;
  const value = body as Record<string, unknown>;
  if (typeof value.examName !== "string" || value.examName.length > 200) return false;
  if (typeof value.className !== "string" || value.className.length > 100) return false;
  if (typeof value.passingPercent !== "number" || value.passingPercent < 0 || value.passingPercent > 100) return false;
  if (!Array.isArray(value.students) || value.students.length < 1 || value.students.length > 200) return false;
  return value.students.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const student = entry as Record<string, unknown>;
    if (typeof student.studentId !== "string" || typeof student.studentName !== "string" || typeof student.rollNo !== "string") return false;
    if (!Array.isArray(student.subjects) || student.subjects.length > 30) return false;
    return student.subjects.every((subject) => {
      if (!subject || typeof subject !== "object") return false;
      const mark = subject as Record<string, unknown>;
      return typeof mark.subject === "string" && typeof mark.marks === "number" && Number.isFinite(mark.marks)
        && typeof mark.maxMarks === "number" && Number.isFinite(mark.maxMarks) && mark.maxMarks > 0
        && mark.marks >= 0 && mark.marks <= mark.maxMarks;
    });
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") return deny("Method not allowed.", 405);

  const auth = await getAuthorizedStaff(req);
  if (auth.error) return auth.error;

  const serviceUrl = Deno.env.get("SUPPORT_INSIGHTS_API_URL");
  if (req.method === "GET") return json({ configured: Boolean(serviceUrl) });
  if (!serviceUrl) return deny("Your AI service is not connected yet.", 503);

  let endpoint: URL;
  try {
    endpoint = new URL(serviceUrl);
  } catch {
    return deny("The configured AI service address is invalid.", 503);
  }
  if (endpoint.protocol !== "https:") return deny("The AI service address must use a secure HTTPS connection.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return deny("Invalid request body.", 400);
  }
  if (!validRequest(body)) return deny("Check the exam, class, marks, and student list.", 400);

  const key = Deno.env.get("SUPPORT_INSIGHTS_API_KEY");
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!response.ok) return deny(`Your AI service returned an error (${response.status}).`, response.status >= 400 && response.status < 500 ? 502 : 503);

    const result = await response.json().catch(() => null);
    if (!result || typeof result.summary !== "string" || !Array.isArray(result.flagged) || !Array.isArray(result.interventions)) {
      return deny("Your AI service returned an unexpected result.", 502);
    }
    return json({ summary: result.summary, flagged: result.flagged, interventions: result.interventions });
  } catch {
    if (req.signal.aborted) return deny("Request cancelled.", 499);
    return deny("Could not reach your AI service.", 502);
  }
});