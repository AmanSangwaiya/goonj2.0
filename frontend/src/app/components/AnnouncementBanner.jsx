import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
export function AnnouncementBanner() {
    const [items, setItems] = useState([]);
    useEffect(() => { api("/announcements").then(setItems).catch(() => { }); }, []);
    if (!items.length)
        return null;
    const a = items[0];
    return (<div className="fixed top-[72px] left-0 right-0 z-40 bg-purple-700 text-white px-4 py-2 text-center text-sm shadow">
      <strong>{a.title}:</strong> {a.message}
      <Link to="/announcements" className="underline font-semibold ml-2">View</Link>
    </div>);
}
