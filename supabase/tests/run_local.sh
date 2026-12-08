#!/usr/bin/env bash
# Ejecuta migraciones + pruebas en un PostgreSQL local con el entorno Supabase simulado.
# Requiere un servidor PostgreSQL 15+ y variables PG* configuradas (o ejecutarlo como usuario postgres).
set -euo pipefail
cd "$(dirname "$0")/.."
DB=animalqr_test
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for r in anon authenticated service_role; do psql -q -d postgres -c "drop role if exists $r" 2>/dev/null || true; done
psql -v ON_ERROR_STOP=1 -q -d $DB -f tests/support/local_mock.sql
for f in migrations/*.sql; do echo ">> $f"; psql -v ON_ERROR_STOP=1 -q -d $DB -f "$f"; done
psql -v ON_ERROR_STOP=1 -q -t -A -d $DB -f tests/rls.test.sql 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  //' | grep -vE '^\s*$|^\(|^[a-f0-9-]{36}$|^[A-Za-z0-9_-]{22}$|^t$|^f$' 
