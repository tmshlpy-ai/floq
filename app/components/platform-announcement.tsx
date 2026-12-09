"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function PlatformAnnouncement() {
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase.rpc("get_platform_announcement");
        if (!active || error) return;
        const row = data?.[0];
        if (row?.enabled && row.message) setAnnouncement(row.message);
      } catch {
        // Announcements are optional; a temporary network failure must never block a portal.
      }
    })();
    return () => { active = false; };
  }, []);

  if (!announcement) return null;
  return (
    <aside className="platform-announcement" role="status">
      <span aria-hidden="true">ⓘ</span>
      <p>{announcement}</p>
    </aside>
  );
}
