-- Students may start attempts and save/update their own answers.
-- Row-level security policies continue to enforce ownership, exam availability,
-- active-attempt status, question membership, and time limits.
grant select, insert on table public.attempts to authenticated;
revoke update, delete on table public.attempts from authenticated;

grant select, insert, update on table public.answers to authenticated;
revoke delete on table public.answers from authenticated;
