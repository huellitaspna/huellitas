#!/usr/bin/env bash
# Despliega las Edge Functions públicas. Requiere: supabase login && supabase link --project-ref <ref>
# --no-verify-jwt es necesario: el visitante que escanea el QR no tiene sesión.
# La seguridad la dan los límites de uso, la lista blanca de campos y el captcha, no un JWT.
set -euo pipefail
cd "$(dirname "$0")/.."
supabase functions deploy public-profile --no-verify-jwt
supabase functions deploy share-location --no-verify-jwt
supabase functions deploy directory --no-verify-jwt
