
import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { sortTeamMembers } from "../../utils/teamSorting";

export function Team() {
  const [showAll, setShowAll] = useState(false);
  const [cmsMembers, setCmsMembers] = useState([]);

  useEffect(() => {
    let cancelled = false;

    api("/content/managed/team")
      .then(({ items }) => {
        if (cancelled) return;

        setCmsMembers(
          (items || []).map(item => ({
            id: item._id,
            name: item.name || item.title || "Goonj Member",
            role: item.role || "",
            year: item.year || "",
            order: item.order,
            createdAt: item.createdAt,
            instrument: item.instrument || "",
            image: item.imageUrl || ""
          }))
        );
      })
      .catch((error) => console.error("Could not load team:", error));

    return () => {
      cancelled = true;
    };
  }, []);

  const allMembers = sortTeamMembers(cmsMembers);

  const displayedMembers = showAll
    ? allMembers
    : allMembers.slice(0, 8);

  return (
    <section id="team" className="py-20 bg-gray-50">
      <div className="container mx-auto px-4">

        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Meet Our Team
          </h2>

          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            The talented individuals leading Goonj
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">

          {displayedMembers.map((member, index) => (
            <div
              key={member.id || member.name || index}
              className="bg-white rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow"
            >
              <div className="aspect-square overflow-hidden">
                <img
                  src={member.image}
                  alt={member.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover hover:scale-110 transition-transform duration-300"
                />
              </div>

              <div className="p-6 text-center">
                <h3 className="font-bold text-xl mb-1">
                  {member.name}
                </h3>

                {member.role && (
                  <p className="text-purple-600 font-semibold mb-1">
                    {member.role}
                  </p>
                )}

                {member.year && (
                  <p className="text-sm text-gray-500 mb-1">
                    {member.year}
                  </p>
                )}

                <p className="text-gray-600">
                  {member.instrument}
                </p>
              </div>
            </div>
          ))}

        </div>

        {allMembers.length > 8 && (
          <div className="text-center mt-12">
            <button
              onClick={() => {
                setShowAll(!showAll);

                document
                  .getElementById("team")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className={`px-8 py-3 rounded-full transition-colors ${
                showAll
                  ? "bg-gray-600 text-white hover:bg-gray-700"
                  : "bg-purple-600 text-white hover:bg-purple-700"
              }`}
            >
              {showAll
                ? "Show Less"
                : `See More Team Members (${allMembers.length - 8})`}
            </button>
          </div>
        )}

      </div>
    </section>
  );
}
