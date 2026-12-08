-- Audit trigger functions are invoked by PostgreSQL triggers, not by client RPC calls.
-- Remove inherited execution rights from API roles as defense in depth.
REVOKE ALL ON FUNCTION private.record_floq_audit_event() FROM PUBLIC, anon, authenticated;
