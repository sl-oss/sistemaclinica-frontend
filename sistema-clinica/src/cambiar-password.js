import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  "https://bfxredmizrphggvsxjpk.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmeHJlZG1penJwaGdndnN4anBrIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDU3MDg2MiwiZXhwIjoyMDkwMTQ2ODYyfQ.x7UX4mXhWdkI_2jCwyCLsYWWcArSpmHWQZ3QSx57SBg"
);

const { error } = await supabaseAdmin.auth.admin.updateUserById(
  "759ac58e-beea-4cc9-99b6-1855a1d0211a",
  {
    password: "Claudia2026",
  }
);

if (error) {
  console.error("Error:", error.message);
} else {
  console.log("Contraseña de Claudia actualizada");
}