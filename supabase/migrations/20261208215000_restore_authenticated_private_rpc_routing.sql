-- Existing admin RPC wrappers call private helpers as authenticated callers.
-- Keep schema visibility for authenticated RPC routing, but keep sensitive helper EXECUTE grants revoked.
grant usage on schema private to authenticated;
revoke usage on schema private from anon;
revoke all on function private.issue_certificate(uuid) from public, anon, authenticated;
revoke all on function private.verify_certificate(text) from public, anon, authenticated;
revoke all on function private.record_floq_auth_event(text) from public, anon, authenticated;
