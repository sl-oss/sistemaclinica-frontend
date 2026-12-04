import {
  corsHeaders,
  json,
  requireUser,
  requireMembership,
  googleConfig,
} from "../_shared/common.ts";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  if (typeof error === "string") return error;

  if (error && typeof error === "object") {
    const value = error as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };

    const parts = [
      value.message,
      value.details,
      value.hint,
      value.code,
    ].filter((item): item is string => typeof item === "string" && item.trim().length > 0);

    if (parts.length > 0) return parts.join(" | ");

    try {
      return JSON.stringify(error);
    } catch {
      return "Error desconocido";
    }
  }

  return String(error);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const empresaId = body?.empresaId;
    const redirectFrontend = body?.redirectFrontend;

    if (!empresaId || typeof empresaId !== "string") {
      return json({ error: "empresaId es obligatorio." }, 400);
    }

    const { admin, user } = await requireUser(req);
    await requireMembership(admin, user.id, empresaId);

    const state = crypto.randomUUID();

    const { error } = await admin
      .schema("erp_core")
      .from("correo_oauth_estados")
      .insert({
        state,
        empresa_id: empresaId,
        user_id: user.id,
        redirect_frontend:
          typeof redirectFrontend === "string" && redirectFrontend.trim()
            ? redirectFrontend
            : null,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });

    if (error) {
      throw new Error(getErrorMessage(error));
    }

    const { clientId, redirectUri } = googleConfig();

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email https://www.googleapis.com/auth/gmail.send",
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
      state,
    });

    return json({
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    });
  } catch (error: unknown) {
    const message = getErrorMessage(error);

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    console.error("google-mail-oauth-start:", message, error);

    return json({ error: message }, status);
  }
});