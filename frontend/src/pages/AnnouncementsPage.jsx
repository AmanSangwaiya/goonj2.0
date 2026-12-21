/**
 * Public announcement board.
 * Only announcements marked visible by the backend are shown here. Posters keep their
 * natural proportions so event artwork is not unnecessarily cropped.
 */
import { useEffect, useState } from "react";
import { Megaphone, Image as ImageIcon } from "lucide-react";
import { api } from "../services/api";
export default function AnnouncementsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [code, setCode] = useState(
    () => sessionStorage.getItem("goonj_access_code") || "",
  );
  const [input, setInput] = useState("");
  const [codeError, setCodeError] = useState("");
  useEffect(() => {
    const loadAnnouncements = () => {
      api("/announcements", code ? { headers: { "X-Access-Code": code } } : {})
        .then((data) => {
          setItems(data);
          setError("");
        })
        .catch((e) => {
          if (code && e.message === "Wrong access code.") {
            sessionStorage.removeItem("goonj_access_code");
            setCodeError(e.message);
            setCode("");
          } else setError(e.message);
        })
        .finally(() => setLoading(false));
    };

    loadAnnouncements();

    const interval = setInterval(loadAnnouncements, 30000);

    return () => clearInterval(interval);
  }, [code]);
  return (
    <main className="min-h-screen pt-28 pb-20 bg-gradient-to-b from-purple-50 via-white to-white px-4">
      <section className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="inline-flex items-center gap-2 text-purple-600 font-semibold uppercase tracking-[.2em] text-sm">
            <Megaphone className="w-4 h-4" /> Notice Board
          </span>
          <h1 className="text-4xl md:text-6xl font-bold mt-3 mb-4">
            Announcements
          </h1>
          <p className="text-lg text-gray-600">
            Official updates, audition notices, event posters and important
            messages from Team Goonj.
          </p>
        </div>

        <form
          className="flex flex-wrap justify-center gap-2 mb-10"
          onSubmit={(e) => {
            e.preventDefault();
            const value = input.trim();
            if (!value) return;
            sessionStorage.setItem("goonj_access_code", value);
            setCodeError("");
            setCode(value);
            setInput("");
          }}
        >
          {code ? (
            <button
              type="button"
              className="text-sm text-purple-700 underline"
              onClick={() => {
                sessionStorage.removeItem("goonj_access_code");
                setItems([]);
                setCode("");
              }}
            >
              Member view band karein
            </button>
          ) : (
            <>
              <input
                type="password"
                aria-label="Member access code"
                placeholder="Member / team code"
                className="border rounded-xl px-4 py-2"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button className="bg-purple-600 text-white rounded-xl px-5 py-2">
                Unlock
              </button>
            </>
          )}
          {codeError && (
            <p className="w-full text-center text-sm text-red-600">{codeError}</p>
          )}
        </form>

        {loading && (
          <p className="text-center text-gray-500 py-16">
            Loading announcements…
          </p>
        )}
        {error && <p className="text-center text-red-600 py-8">{error}</p>}

        {!loading && !error && !items.length && (
          <div className="max-w-xl mx-auto text-center bg-white border border-purple-100 rounded-3xl shadow-sm p-12">
            <Megaphone className="w-12 h-12 text-purple-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">
              No announcements right now
            </h2>
            <p className="text-gray-500">
              New updates from Goonj will appear here.
            </p>
          </div>
        )}

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-7">
          {items.map((item) => (
            <article
              key={item._id}
              className="bg-white rounded-3xl overflow-hidden border border-purple-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300"
            >
              {item.imageUrl ? (
                <div className="aspect-[4/5] bg-gray-100 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="aspect-[16/8] bg-gradient-to-br from-purple-100 to-fuchsia-50 flex items-center justify-center">
                  <ImageIcon className="w-12 h-12 text-purple-300" />
                </div>
              )}
              <div className="p-6">
                <p className="text-xs uppercase tracking-[.18em] text-purple-600 font-semibold mb-2">
                  Goonj Update
                </p>
                <h2 className="text-2xl font-bold text-gray-900 mb-3">
                  {item.title}
                </h2>
                <p className="text-gray-600 leading-relaxed whitespace-pre-line">
                  {item.message}
                </p>
                {item.createdAt && (
                  <p className="text-xs text-gray-400 mt-5">
                    Published {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
