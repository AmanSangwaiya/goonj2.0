/**
 * Goonj CMS dashboard.
 * This page intentionally keeps normal club operations in one place so future
 * coordinators can run recruitment/content without editing React or MongoDB.
 */
import { useEffect, useMemo, useState } from "react";
import { api, apiBase } from "../services/api";
import { sortTeamMembers } from "../utils/teamSorting";

const REG_STATUSES = [
  "Registered",
  "Appeared",
  "Shortlisted",
  "Selected",
  "Rejected",
  "Absent",
];
const CYCLE_STATUSES = ["Draft", "Open", "Closed", "Archived"];
const TEAM_YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year",
];

const TEAM_ROLE_OPTIONS = [
  "Coordinator",
  "Management Coordinator",
  "Department Coordinator",
  "Team Member",
];

export default function AdminPage() {
  const [token, setToken] = useState(
    localStorage.getItem("goonj_admin_token") || "",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("settings");
  const [settings, setSettings] = useState(null);
  const [regs, setRegs] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [audit, setAudit] = useState([]);
  const [messages, setMessages] = useState([]);
  const [contentItems, setContentItems] = useState([]);
  const [me, setMe] = useState(null);
  const [filters, setFilters] = useState({
    q: "",
    role: "",
    status: "",
    cycle: "",
  });
  const [newAnn, setNewAnn] = useState({
    title: "",
    message: "",
    status: "Published",
    audience: "public",
    pinned: false,
    startsAt: "",
    endsAt: "",
  });
  const [announcementImage, setAnnouncementImage] = useState(null);
  const [galleryMeta, setGalleryMeta] = useState({
    caption: "",
    event: "",
    year: "",
  });
  const [newCycle, setNewCycle] = useState({ name: "", status: "Draft" });
  const [newAdmin, setNewAdmin] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [newContent, setNewContent] = useState({
    type: "event",
    title: "",
    name: "",
    description: "",
    date: "",
    venue: "",
    year: "",
    role: "",
    instrument: "",
    department: "",
    category: "",
    batch: "",
    order: 0,
  });
  const [contentImage, setContentImage] = useState(null);

  /**
   * Hooks must always run in the same order on every render.
   * Keep this memo ABOVE the login/loading early returns below.
   * Previously it lived after those returns, which caused React's
   * "Rendered more hooks than during the previous render" error.
   */
  const visibleRegs = useMemo(
    () =>
      regs.filter((r) => {
        const q = filters.q.toLowerCase();
        return (
          (!filters.role || r.role === filters.role) &&
          (!filters.status || r.status === filters.status) &&
          (!filters.cycle || r.cycle === filters.cycle) &&
          (!q ||
            [r.name, r.rollNo, r.registrationId, r.email, r.phone].some((v) =>
              String(v || "")
                .toLowerCase()
                .includes(q),
            ))
        );
      }),
    [regs, filters],
  );

  async function load() {
    try {
      setError("");
      const [s, r, a, g, c, ad, au, m, content, profile] = await Promise.all([
        api("/settings"),
        api("/registrations"),
        api("/announcements/admin"),
        api("/gallery/admin"),
        api("/cycles"),
        api("/admins"),
        api("/audit?limit=150"),
        api("/messages"),
        api("/content/admin/all"),
        api("/auth/me"),
      ]);
      setSettings(s);
      setRegs(r);
      setAnnouncements(a);
      setGallery(g);
      setCycles(c);
      setAdmins(ad);
      setAudit(au);
      setMessages(m);
      setContentItems(content);
      setMe(profile);
    } catch (e) {
      if (/expired|login|required|inactive/i.test(e.message)) logout();
      else setError(e.message);
    }
  }

  useEffect(() => {
    if (token) load();
  }, [token]);

  async function login(e) {
    e.preventDefault();
    setError("");
    try {
      const data = await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("goonj_admin_token", data.token);
      setToken(data.token);
    } catch (e) {
      setError(e.message);
    }
  }

  function logout() {
    localStorage.removeItem("goonj_admin_token");
    setToken("");
    setSettings(null);
    setMe(null);
  }

  function flash(text) {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2600);
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-gray-50 pt-32 px-4">
        <form
          onSubmit={login}
          className="max-w-md mx-auto bg-white rounded-3xl shadow-xl p-8"
        >
          <h1 className="text-3xl font-bold mb-2">Goonj Admin</h1>
          <p className="text-gray-500 mb-6">
            Manage recruitment, announcements, gallery and club operations.
          </p>
          <input
            className="goonj-input mb-4"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="goonj-input mb-4"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="text-red-600 mb-3">{error}</p>}
          <button className="w-full bg-purple-600 text-white py-3 rounded-xl font-semibold">
            Login
          </button>
        </form>
      </main>
    );
  }

  if (!settings)
    return (
      <main className="min-h-screen pt-32 text-center">
        Loading admin… {error}
      </main>
    );

  async function saveSettings() {
    try {
      setSettings(
        await api("/settings", {
          method: "PUT",
          body: JSON.stringify(settings),
        }),
      );
      flash("Settings saved");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function addAnnouncement() {
    if (!newAnn.title.trim() || !newAnn.message.trim())
      return setError("Add a title and caption first.");
    const fd = new FormData();
    Object.entries(newAnn).forEach(([k, v]) => {
      if ((k === "startsAt" || k === "endsAt") && v) {
        fd.append(k, new Date(v).toISOString());
      } else {
        fd.append(k, String(v));
      }
    });
    if (announcementImage) fd.append("image", announcementImage);
    try {
      await api("/announcements", { method: "POST", body: fd });
      setNewAnn({
        title: "",
        message: "",
        status: "Published",
        audience: "public",
        pinned: false,
        startsAt: "",
        endsAt: "",
      });
      setAnnouncementImage(null);
      flash("Announcement saved");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function uploadGallery(files) {
    if (!files?.length) return;
    const fd = new FormData();
    [...files].forEach((file) => fd.append("images", file));
    Object.entries(galleryMeta).forEach(([k, v]) => fd.append(k, v));
    try {
      await api("/gallery/upload", { method: "POST", body: fd });
      flash("Gallery images uploaded");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function download(path, filename) {
    try {
      const authToken = localStorage.getItem("goonj_admin_token");
      const response = await fetch(`${apiBase}${path}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok)
        throw new Error(
          (await response.json().catch(() => ({}))).message ||
            "Download failed",
        );
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    }
  }

  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  ).toString();

  const tabs = [
    "settings",
    "cycles",
    "registrations",
    "announcements",
    "gallery",
    "content",
    "messages",
    "admins",
    "audit",
  ];

  return (
    <main className="min-h-screen bg-gray-50 pt-24 pb-16 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-purple-600 font-semibold">GOONJ CMS</p>
            <h1 className="text-3xl font-bold">Club Management</h1>
            <p className="text-sm text-gray-500 mt-1">
              Signed in as {me?.name || me?.email}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => download("/backup/export", "goonj-backup.json")}
              className="border bg-white px-4 py-2 rounded-xl"
            >
              Export Backup
            </button>
            <button
              onClick={logout}
              className="border border-red-200 text-red-600 bg-white px-4 py-2 rounded-xl"
            >
              Logout
            </button>
          </div>
        </div>
        {notice && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-700 p-3 rounded-xl">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl flex justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError("")}>×</button>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-5">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`capitalize px-4 py-2 rounded-xl whitespace-nowrap ${tab === t ? "bg-purple-600 text-white" : "bg-white border"}`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "settings" && (
          <SettingsTab
            settings={settings}
            setSettings={setSettings}
            saveSettings={saveSettings}
          />
        )}
        {tab === "cycles" && (
          <CyclesTab
            cycles={cycles}
            regs={regs}
            newCycle={newCycle}
            setNewCycle={setNewCycle}
            reload={load}
            flash={flash}
            setError={setError}
          />
        )}
        {tab === "registrations" && (
          <RegistrationsTab
            regs={regs}
            visibleRegs={visibleRegs}
            filters={filters}
            setFilters={setFilters}
            cycles={cycles}
            reload={load}
            download={download}
            query={query}
            setError={setError}
          />
        )}
        {tab === "announcements" && (
          <AnnouncementsTab
            items={announcements}
            newAnn={newAnn}
            setNewAnn={setNewAnn}
            image={announcementImage}
            setImage={setAnnouncementImage}
            add={addAnnouncement}
            reload={load}
            setError={setError}
          />
        )}
        {tab === "gallery" && (
          <GalleryTab
            items={gallery}
            meta={galleryMeta}
            setMeta={setGalleryMeta}
            upload={uploadGallery}
            reload={load}
            setError={setError}
          />
        )}
        {tab === "content" && (
          <ContentTab
            items={contentItems}
            form={newContent}
            setForm={setNewContent}
            image={contentImage}
            setImage={setContentImage}
            reload={load}
            setError={setError}
            flash={flash}
          />
        )}
        {tab === "messages" && (
          <>
            <ContactEmailCard reload={load} setError={setError} flash={flash} />
            <MessagesTab items={messages} reload={load} setError={setError} />
          </>
        )}
        {tab === "admins" && (
          <AdminsTab
            items={admins}
            me={me}
            form={newAdmin}
            setForm={setNewAdmin}
            reload={load}
            setError={setError}
            flash={flash}
          />
        )}
        {tab === "audit" && <AuditTab items={audit} />}
      </div>
    </main>
  );
}

function SettingsTab({ settings, setSettings, saveSettings }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm p-6 md:p-8 grid md:grid-cols-2 gap-5">
      <div className="md:col-span-2 flex items-center justify-between gap-4 bg-purple-50 border border-purple-100 p-5 rounded-2xl">
        <div>
          <h2 className="text-xl font-bold">Registration Form</h2>
          <p className="text-gray-600">
            The backend enforces this switch; hiding the form alone cannot
            bypass it.
          </p>
        </div>
        <button
          onClick={() =>
            setSettings({
              ...settings,
              registrationOpen: !settings.registrationOpen,
            })
          }
          className={`w-16 h-9 rounded-full p-1 transition ${settings.registrationOpen ? "bg-green-500" : "bg-gray-300"}`}
        >
          <span
            className={`block w-7 h-7 bg-white rounded-full transition ${settings.registrationOpen ? "translate-x-7" : ""}`}
          />
        </button>
      </div>
      <div className="md:col-span-2 bg-white border rounded-2xl p-5">
        <h3 className="font-bold text-lg mb-2">Registration Method</h3>
        <p className="text-sm text-gray-500 mb-4">
          Choose whether applicants register on this website or are redirected
          to your Google Form. This is saved in the active recruitment cycle
          too.
        </p>
        <div className="grid md:grid-cols-3 gap-3">
          {[
            [
              "website",
              "Website Form",
              "Applications are stored in MongoDB and managed from this dashboard.",
            ],
            [
              "google",
              "Google Form",
              "Applicants are redirected to the Google Form link you provide.",
            ],
            [
              "closed",
              "Closed",
              "Registration is disabled even if the toggle above is on.",
            ],
          ].map(([value, title, note]) => (
            <button
              key={value}
              type="button"
              onClick={() =>
                setSettings({ ...settings, registrationMode: value })
              }
              className={`text-left border rounded-xl p-4 transition ${(settings.registrationMode || "website") === value ? "border-purple-600 bg-purple-50 ring-1 ring-purple-600" : "hover:border-purple-300"}`}
            >
              <span className="font-bold block">{title}</span>
              <span className="text-xs text-gray-500 mt-1 block">{note}</span>
            </button>
          ))}
        </div>
        {settings.registrationMode === "google" && (
          <div className="mt-4">
            <Input
              label="Google Form Link"
              value={settings.googleFormUrl || ""}
              set={(v) => setSettings({ ...settings, googleFormUrl: v })}
            />
            <p className="text-xs text-gray-500 mt-2">
              Example: https://forms.gle/... or a docs.google.com/forms/...
              link.
            </p>
          </div>
        )}
      </div>
      <Input
        label="Registration title"
        value={settings.registrationTitle}
        set={(v) => setSettings({ ...settings, registrationTitle: v })}
      />
      <Input
        label="Active cycle"
        value={settings.activeCycle}
        set={(v) => setSettings({ ...settings, activeCycle: v })}
      />
      <Input
        label="Audition date (legacy/default)"
        type="date"
        value={settings.auditionDate}
        set={(v) => setSettings({ ...settings, auditionDate: v })}
      />
      <Input
        label="Audition time (legacy/default)"
        type="time"
        value={settings.auditionTime}
        set={(v) => setSettings({ ...settings, auditionTime: v })}
      />
      <div className="md:col-span-2">
        <Input
          label="Audition venue (legacy/default)"
          value={settings.auditionVenue}
          set={(v) => setSettings({ ...settings, auditionVenue: v })}
        />
      </div>
      <TextArea
        label="Registration description"
        value={settings.registrationDescription}
        set={(v) => setSettings({ ...settings, registrationDescription: v })}
      />
      <TextArea
        label="Confirmation message"
        value={settings.confirmationMessage}
        set={(v) => setSettings({ ...settings, confirmationMessage: v })}
      />
      <div className="md:col-span-2">
        <CustomFields settings={settings} setSettings={setSettings} />
      </div>
      <div className="md:col-span-2">
        <button
          onClick={saveSettings}
          className="bg-purple-600 text-white px-7 py-3 rounded-xl font-semibold"
        >
          Save Settings
        </button>
      </div>
    </section>
  );
}

function CustomFields({ settings, setSettings }) {
  const fields = settings.customFields || [];
  return (
    <div className="border-t pt-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="font-bold text-lg">Custom Registration Fields</h3>
          <p className="text-sm text-gray-500">
            Each submitted registration stores a snapshot, so later changes do
            not damage historical answers.
          </p>
        </div>
        <button
          onClick={() =>
            setSettings({
              ...settings,
              customFields: [
                ...fields,
                {
                  label: "New field",
                  type: "text",
                  required: false,
                  options: [],
                },
              ],
            })
          }
          className="border border-purple-600 text-purple-700 px-4 py-2 rounded-lg"
        >
          + Add Field
        </button>
      </div>
      <div className="space-y-3">
        {fields.map((f, i) => (
          <div
            key={f._id || i}
            className="grid md:grid-cols-[1fr_150px_100px_auto] gap-2 items-center bg-gray-50 p-3 rounded-xl"
          >
            <input
              className="goonj-input"
              value={f.label}
              onChange={(e) => updateField(i, { label: e.target.value })}
            />
            <select
              className="goonj-input"
              value={f.type}
              onChange={(e) => updateField(i, { type: e.target.value })}
            >
              <option value="text">Text</option>
              <option value="textarea">Textarea</option>
              <option value="select">Dropdown</option>
            </select>
            <label className="text-sm">
              <input
                type="checkbox"
                checked={!!f.required}
                onChange={(e) => updateField(i, { required: e.target.checked })}
              />{" "}
              Required
            </label>
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  customFields: fields.filter((_, j) => j !== i),
                })
              }
              className="text-red-600"
            >
              Remove
            </button>
            {f.type === "select" && (
              <input
                className="goonj-input md:col-span-4"
                placeholder="Options separated by commas"
                value={(f.options || []).join(", ")}
                onChange={(e) =>
                  updateField(i, {
                    options: e.target.value
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
  function updateField(i, patch) {
    const copy = [...fields];
    copy[i] = { ...copy[i], ...patch };
    setSettings({ ...settings, customFields: copy });
  }
}

function CyclesTab({
  cycles,
  regs,
  newCycle,
  setNewCycle,
  reload,
  flash,
  setError,
}) {
  async function createCycle() {
    try {
      await api("/cycles", { method: "POST", body: JSON.stringify(newCycle) });
      setNewCycle({ name: "", status: "Draft" });
      flash("New recruitment cycle created");
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function patch(id, body) {
    try {
      await api(`/cycles/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function deleteCycleRegistrations(cycle) {
    const count = regs.filter(
      (r) =>
        String(r.cycleId || "") === String(cycle._id) || r.cycle === cycle.name,
    ).length;
    const typed = prompt(
      `PERMANENT DELETE\n\nThis will permanently delete all registrations for "${cycle.name}".\n` +
        `Visible registrations: ${count}\n\nType DELETE to continue.`,
    );
    if (typed !== "DELETE") return;
    try {
      const result = await api(`/registrations/cycle/${cycle._id}/permanent`, {
        method: "DELETE",
      });
      flash(`${result.deletedCount || 0} registration(s) permanently deleted`);
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function deleteCycle(cycle) {
    const typed = prompt(
      `Delete recruitment cycle "${cycle.name}" permanently?\n\n` +
        `Its registrations must already be deleted.\nType DELETE CYCLE to continue.`,
    );
    if (typed !== "DELETE CYCLE") return;
    try {
      await api(`/cycles/${cycle._id}/permanent`, { method: "DELETE" });
      flash(
        `${cycle.name} permanently deleted. You can now create a fresh cycle.`,
      );
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="space-y-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm">
        <h2 className="text-xl font-bold mb-2">Recruitment Cycles</h2>
        <p className="text-gray-500 mb-4">
          Create a fresh cycle for each new audition period. After recruitment
          ends, export the data, permanently delete that cycle's registrations,
          then delete the old cycle when you no longer need it.
        </p>
        <div className="grid md:grid-cols-[1fr_180px_auto] gap-3">
          <input
            className="goonj-input"
            placeholder="e.g. Goonj Auditions 2027"
            value={newCycle.name}
            onChange={(e) => setNewCycle({ ...newCycle, name: e.target.value })}
          />
          <select
            className="goonj-input"
            value={newCycle.status}
            onChange={(e) =>
              setNewCycle({ ...newCycle, status: e.target.value })
            }
          >
            {CYCLE_STATUSES.slice(0, 3).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            onClick={createCycle}
            className="bg-purple-600 text-white px-5 rounded-xl"
          >
            Create New Cycle
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {cycles.map((c) => {
          const count = regs.filter(
            (r) =>
              String(r.cycleId || "") === String(c._id) || r.cycle === c.name,
          ).length;
          return (
            <CycleCard
              key={c._id}
              cycle={c}
              registrationCount={count}
              patch={patch}
              deleteRegistrations={() => deleteCycleRegistrations(c)}
              deleteCycle={() => deleteCycle(c)}
              activate={async () => {
                try {
                  await api(`/cycles/${c._id}/activate`, { method: "POST" });
                  flash(`${c.name} is now active`);
                  reload();
                } catch (e) {
                  setError(e.message);
                }
              }}
            />
          );
        })}
      </div>
    </section>
  );
}

function CycleCard({
  cycle,
  registrationCount,
  patch,
  activate,
  deleteRegistrations,
  deleteCycle,
}) {
  const [draft, setDraft] = useState(cycle);
  useEffect(() => setDraft(cycle), [cycle]);

  const roles = draft.availableRoles?.length
    ? draft.availableRoles
    : ["Vocalist", "Instrumentalist", "Management"];

  function auditionFor(role) {
    return (
      draft.roleAuditions?.find((x) => x.role === role) || {
        role,
        date: "",
        time: "",
        venue: "",
        reportingNote: "",
      }
    );
  }

  function updateAudition(role, key, value) {
    const map = Object.fromEntries(
      (draft.roleAuditions || []).map((x) => [x.role, x]),
    );
    map[role] = { ...auditionFor(role), [key]: value };
    setDraft({
      ...draft,
      roleAuditions: roles.map((r) => map[r] || auditionFor(r)),
    });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-6">
      <div className="flex justify-between gap-3 mb-4">
        <div>
          <h3 className="text-xl font-bold">{cycle.name}</h3>
          <p className="text-sm text-gray-500">
            Created {new Date(cycle.createdAt).toLocaleDateString()}
          </p>
          <p className="text-sm text-purple-700 mt-1">
            {registrationCount} current registration(s)
          </p>
        </div>
        <span className="text-xs font-bold h-fit bg-purple-50 text-purple-700 px-3 py-1 rounded-full">
          {cycle.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <label className="text-sm font-semibold">
          Status
          <select
            className="goonj-input mt-1"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value })}
          >
            {CYCLE_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Opens At
          <input
            type="datetime-local"
            className="goonj-input mt-1"
            value={toLocalInput(draft.opensAt)}
            onChange={(e) =>
              setDraft({ ...draft, opensAt: e.target.value || null })
            }
          />
        </label>
        <label className="text-sm font-semibold">
          Closes At
          <input
            type="datetime-local"
            className="goonj-input mt-1"
            value={toLocalInput(draft.closesAt)}
            onChange={(e) =>
              setDraft({ ...draft, closesAt: e.target.value || null })
            }
          />
        </label>
      </div>

      <div className="border-t pt-4 mb-4">
        <p className="font-bold mb-3">Registration Method for this Cycle</p>
        <div className="grid sm:grid-cols-3 gap-2">
          {["website", "google", "closed"].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDraft({ ...draft, registrationMode: mode })}
              className={`capitalize border rounded-lg px-3 py-2 text-sm ${(draft.registrationMode || "website") === mode ? "bg-purple-600 text-white border-purple-600" : "bg-white"}`}
            >
              {mode === "website"
                ? "Website Form"
                : mode === "google"
                  ? "Google Form"
                  : "Closed"}
            </button>
          ))}
        </div>
        {draft.registrationMode === "google" && (
          <input
            className="goonj-input mt-3"
            placeholder="https://forms.gle/..."
            value={draft.googleFormUrl || ""}
            onChange={(e) =>
              setDraft({ ...draft, googleFormUrl: e.target.value })
            }
          />
        )}
      </div>

      <div className="border-t pt-4">
        <p className="font-bold mb-3">Role-specific audition details</p>
        {roles.map((role) => (
          <div key={role} className="bg-gray-50 rounded-xl p-3 mb-3">
            <p className="font-semibold text-purple-700 mb-2">{role}</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className="goonj-input"
                value={auditionFor(role).date || ""}
                onChange={(e) => updateAudition(role, "date", e.target.value)}
              />
              <input
                type="time"
                className="goonj-input"
                value={auditionFor(role).time || ""}
                onChange={(e) => updateAudition(role, "time", e.target.value)}
              />
              <input
                className="goonj-input col-span-2"
                placeholder="Venue"
                value={auditionFor(role).venue || ""}
                onChange={(e) => updateAudition(role, "venue", e.target.value)}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <button
          onClick={() => patch(cycle._id, draft)}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg"
        >
          Save Cycle
        </button>
        {cycle.status !== "Archived" && (
          <button onClick={activate} className="border px-4 py-2 rounded-lg">
            Make Active
          </button>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-red-100">
        <p className="text-sm font-semibold text-red-700 mb-2">
          Cleanup after recruitment
        </p>
        <p className="text-xs text-gray-500 mb-3">
          Export anything you need first. Permanent delete cannot be undone.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={deleteRegistrations}
            className="border border-red-200 text-red-600 px-3 py-2 rounded-lg text-sm"
          >
            Delete Cycle Registrations
          </button>
          <button
            onClick={deleteCycle}
            className="bg-red-600 text-white px-3 py-2 rounded-lg text-sm"
          >
            Delete Cycle Permanently
          </button>
        </div>
      </div>
    </div>
  );
}

function RegistrationsTab({
  regs,
  visibleRegs,
  filters,
  setFilters,
  cycles,
  reload,
  download,
  query,
  setError,
}) {
  async function permanentDelete(r) {
    const typed = prompt(
      `Permanently delete ${r.registrationId} (${r.name})?\nType DELETE to confirm.`,
    );
    if (typed !== "DELETE") return;
    try {
      await api(`/registrations/${r._id}/permanent`, { method: "DELETE" });
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <Stat n={regs.length} l="Total" />
        <Stat
          n={regs.filter((r) => r.status === "Appeared").length}
          l="Appeared"
        />
        <Stat
          n={regs.filter((r) => r.status === "Shortlisted").length}
          l="Shortlisted"
        />
        <Stat
          n={regs.filter((r) => r.status === "Selected").length}
          l="Selected"
        />
      </div>

      <div className="bg-white rounded-2xl p-4 mb-4 grid md:grid-cols-4 gap-3">
        <input
          className="goonj-input"
          placeholder="Search name / roll / ID"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
        />
        <select
          className="goonj-input"
          value={filters.role}
          onChange={(e) => setFilters({ ...filters, role: e.target.value })}
        >
          <option value="">All roles</option>
          {["Vocalist", "Instrumentalist", "Management"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="goonj-input"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All statuses</option>
          {REG_STATUSES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="goonj-input"
          value={filters.cycle}
          onChange={(e) => setFilters({ ...filters, cycle: e.target.value })}
        >
          <option value="">All cycles</option>
          {[
            ...new Set([
              ...cycles.map((c) => c.name),
              ...regs.map((r) => r.cycle),
            ]),
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <button
          onClick={() =>
            download(
              `/registrations/export/pdf${query ? `?${query}` : ""}`,
              "goonj-registrations.pdf",
            )
          }
          className="bg-purple-600 text-white px-5 py-2 rounded-lg"
        >
          Download Filtered PDF
        </button>
        <button
          onClick={() =>
            download(
              `/registrations/export/csv${query ? `?${query}` : ""}`,
              "goonj-registrations.csv",
            )
          }
          className="bg-white border px-5 py-2 rounded-lg"
        >
          Download Filtered CSV
        </button>
        <span className="text-sm text-gray-500 self-center">
          Showing {visibleRegs.length} registrations
        </span>
      </div>

      <div className="bg-amber-50 border border-amber-100 text-amber-900 rounded-xl p-3 mb-4 text-sm">
        <strong>Retention:</strong> keep registrations for one month, two
        months, or as long as you want. When no longer needed, use Permanent
        Delete here or clear the whole cycle from the Cycles tab.
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {[
                "ID",
                "Name",
                "Course",
                "Department",
                "Year",
                "Roll No",
                "Role",
                "Status",
                "Actions",
              ].map((h) => (
                <th className="text-left p-3" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRegs.map((r) => (
              <tr key={r._id} className="border-t">
                <td className="p-3 font-bold text-purple-700">
                  {r.registrationId}
                </td>
                <td className="p-3">{r.name}</td>
                <td className="p-3">{r.course}</td>
                <td className="p-3">{r.department || "—"}</td>
                <td className="p-3">{r.year}</td>
                <td className="p-3">{r.rollNo}</td>
                <td className="p-3">
                  {r.role}
                  {r.instrument ? ` • ${r.instrument}` : ""}
                </td>
                <td className="p-3">
                  <select
                    value={r.status}
                    onChange={async (e) => {
                      try {
                        await api(`/registrations/${r._id}/status`, {
                          method: "PATCH",
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        reload();
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                    className="border rounded-lg px-2 py-1"
                  >
                    {REG_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3 whitespace-nowrap">
                  <button
                    onClick={() =>
                      download(
                        `/registrations/${r._id}/pdf`,
                        `${r.registrationId}.pdf`,
                      )
                    }
                    className="text-purple-700 mr-3"
                  >
                    PDF
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm(`Archive ${r.registrationId}?`)) return;
                      try {
                        await api(`/registrations/${r._id}`, {
                          method: "DELETE",
                        });
                        reload();
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                    className="text-orange-600 mr-3"
                  >
                    Archive
                  </button>
                  <button
                    onClick={() => permanentDelete(r)}
                    className="text-red-600 font-semibold"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AnnouncementsTab({
  items,
  newAnn,
  setNewAnn,
  image,
  setImage,
  add,
  reload,
  setError,
}) {
  async function permanentlyDelete(a) {
    const typed = prompt(
      `Permanently delete announcement "${a.title}"?\nType DELETE to confirm.`,
    );
    if (typed !== "DELETE") return;
    try {
      await api(`/announcements/${a._id}/permanent`, { method: "DELETE" });
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="grid lg:grid-cols-3 gap-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm h-fit">
        <div className="flex justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-bold">Create Announcement</h2>
            <p className="text-sm text-gray-500">
              Poster, caption, scheduling and pinning.
            </p>
          </div>
          <a
            href="/announcements"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-purple-700"
          >
            Public page
          </a>
        </div>
        <input
          className="goonj-input mb-3"
          placeholder="Title"
          value={newAnn.title}
          onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
        />
        <textarea
          className="goonj-input mb-3"
          rows={5}
          placeholder="Caption / message"
          value={newAnn.message}
          onChange={(e) => setNewAnn({ ...newAnn, message: e.target.value })}
        />
        <label className="block text-xs font-semibold mb-3">
          Kisko dikhe?
          <select
            className="goonj-input mt-1"
            value={newAnn.audience}
            onChange={(e) => setNewAnn({ ...newAnn, audience: e.target.value })}
          >
            <option value="public">Public (sabko)</option>
            <option value="members">Sirf Goonj members (team bhi)</option>
            <option value="team">Sirf Team members</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <select
            className="goonj-input"
            value={newAnn.status}
            onChange={(e) => setNewAnn({ ...newAnn, status: e.target.value })}
          >
            <option>Published</option>
            <option>Draft</option>
          </select>
          <label className="goonj-input flex items-center gap-2">
            <input
              type="checkbox"
              checked={newAnn.pinned}
              onChange={(e) =>
                setNewAnn({ ...newAnn, pinned: e.target.checked })
              }
            />{" "}
            Pin to top
          </label>
          <label className="text-xs font-semibold">
            Publish At
            <input
              type="datetime-local"
              className="goonj-input mt-1"
              value={newAnn.startsAt}
              onChange={(e) =>
                setNewAnn({ ...newAnn, startsAt: e.target.value })
              }
            />
          </label>
          <label className="text-xs font-semibold">
            Expire At
            <input
              type="datetime-local"
              className="goonj-input mt-1"
              value={newAnn.endsAt}
              onChange={(e) => setNewAnn({ ...newAnn, endsAt: e.target.value })}
            />
          </label>
        </div>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          onChange={(e) => setImage(e.target.files?.[0] || null)}
          className="block w-full border rounded-xl p-3 mb-3"
        />
        {image && (
          <img
            src={URL.createObjectURL(image)}
            alt="Preview"
            className="w-full max-h-60 object-contain border rounded-xl mb-3"
          />
        )}
        <button
          onClick={add}
          className="w-full bg-purple-600 text-white px-5 py-3 rounded-xl font-semibold"
        >
          Save Announcement
        </button>
      </div>

      <div className="lg:col-span-2 space-y-4">
        {items.map((a) => (
          <div
            key={a._id}
            className="bg-white rounded-2xl shadow-sm overflow-hidden border"
          >
            <div className="flex flex-col sm:flex-row">
              {a.imageUrl && (
                <img
                  src={a.imageUrl}
                  alt={a.title}
                  className="sm:w-40 sm:h-40 w-full h-56 object-contain bg-gray-50"
                />
              )}
              <div className="p-5 flex-1">
                <div className="flex flex-wrap gap-2 mb-2">
                  <Badge>
                    {a.status || (a.active ? "Published" : "Draft")}
                  </Badge>
                  {a.pinned && <Badge>PINNED</Badge>}
                  <select
                    aria-label="Audience"
                    className="text-xs border rounded-lg px-2 py-1"
                    value={a.audience || "public"}
                    onChange={async (e) => {
                      try {
                        await api(`/announcements/${a._id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ audience: e.target.value }),
                        });
                        reload();
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  >
                    <option value="public">Public</option>
                    <option value="members">Goonj members</option>
                    <option value="team">Team only</option>
                  </select>
                </div>
                <h3 className="font-bold text-xl">{a.title}</h3>
                <p className="text-gray-600 mt-2 whitespace-pre-line">
                  {a.message}
                </p>
                <p className="text-xs text-gray-400 mt-3">
                  {a.startsAt
                    ? `Starts ${new Date(a.startsAt).toLocaleString()}`
                    : "Immediate"}
                  {a.endsAt
                    ? ` • Ends ${new Date(a.endsAt).toLocaleString()}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    onClick={async () => {
                      try {
                        await api(`/announcements/${a._id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ active: !a.active }),
                        });
                        reload();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                    className="text-sm border px-3 py-2 rounded-lg"
                  >
                    {a.active ? "Hide" : "Show"}
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await api(`/announcements/${a._id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ pinned: !a.pinned }),
                        });
                        reload();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                    className="text-sm border px-3 py-2 rounded-lg"
                  >
                    {a.pinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm("Archive this announcement?")) return;
                      try {
                        await api(`/announcements/${a._id}`, {
                          method: "DELETE",
                        });
                        reload();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                    className="text-sm border border-orange-100 text-orange-600 px-3 py-2 rounded-lg"
                  >
                    Archive
                  </button>
                  <button
                    onClick={() => permanentlyDelete(a)}
                    className="text-sm bg-red-600 text-white px-3 py-2 rounded-lg"
                  >
                    Delete Permanently
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function GalleryTab({ items, meta, setMeta, upload, reload, setError }) {
  return (
    <section className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="text-2xl font-bold mb-2">Upload Gallery Photos</h2>
        <p className="text-gray-600 mb-4">
          PNG/JPG/JPEG only, maximum 8 MB each. Production should use
          Cloudinary.
        </p>
        <div className="grid md:grid-cols-3 gap-3 mb-3">
          <input
            className="goonj-input"
            placeholder="Caption (optional)"
            value={meta.caption}
            onChange={(e) => setMeta({ ...meta, caption: e.target.value })}
          />
          <input
            className="goonj-input"
            placeholder="Event"
            value={meta.event}
            onChange={(e) => setMeta({ ...meta, event: e.target.value })}
          />
          <input
            className="goonj-input"
            placeholder="Year"
            value={meta.year}
            onChange={(e) => setMeta({ ...meta, year: e.target.value })}
          />
        </div>
        <input
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          onChange={(e) => upload(e.target.files)}
          className="block w-full border rounded-xl p-4"
        />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item) => (
          <div
            key={item._id}
            className="bg-white border rounded-2xl overflow-hidden"
          >
            <img
              src={item.url}
              alt={item.caption || "Goonj gallery"}
              className="w-full aspect-square object-cover"
              loading="lazy"
            />
            <div className="p-3">
              <p className="font-semibold truncate">
                {item.caption || "Untitled"}
              </p>
              <p className="text-xs text-gray-500">
                {[item.event, item.year].filter(Boolean).join(" • ")}
              </p>
              <div className="flex gap-3 mt-2">
                <button
                  onClick={async () => {
                    if (!confirm("Archive this gallery image?")) return;
                    try {
                      await api(`/gallery/${item._id}`, { method: "DELETE" });
                      reload();
                    } catch (e) {
                      setError(e.message);
                    }
                  }}
                  className="text-orange-600 text-sm"
                >
                  Archive
                </button>
                <button
                  onClick={async () => {
                    const typed = prompt(
                      "Permanently delete this gallery image? Type DELETE to confirm.",
                    );
                    if (typed !== "DELETE") return;
                    try {
                      await api(`/gallery/${item._id}/permanent`, {
                        method: "DELETE",
                      });
                      reload();
                    } catch (e) {
                      setError(e.message);
                    }
                  }}
                  className="text-red-600 text-sm font-semibold"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ContactEmailCard({ reload, setError, flash }) {
  const [email, setEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState("");
  useEffect(() => {
    api("/settings").then((s) => { setEmail(s.contactEmail || ""); setSavedEmail(s.contactEmail || ""); })
      .catch((e) => setError(e.message));
  }, []);
  async function save(e) {
    e.preventDefault();
    if (!/^[A-Z0-9._%+-]+@gmail\.com$/i.test(email.trim())) { setError("Enter a valid Gmail address ending in @gmail.com."); return; }
    try {
      const result = await api("/settings", { method: "PUT", body: JSON.stringify({ contactEmail: email.trim() }) });
      setEmail(result.contactEmail || email.trim()); setSavedEmail(result.contactEmail || email.trim());
      flash("Contact email saved"); reload();
    } catch (err) { setError(err.message); }
  }
  return <form onSubmit={save} className="bg-purple-50 rounded-2xl p-5 mb-5">
    <h2 className="font-bold text-lg mb-1">Contact Email Settings</h2>
    <p className="text-sm text-gray-600 mb-3">All new Contact Us inquiries will be delivered to this saved Gmail address.</p>
    <label className="block font-semibold mb-2">Official Goonj Society Gmail address
      <input type="email" required className="goonj-input mt-2 font-normal" placeholder="yourname@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
    </label>
    <p className="text-sm text-gray-600 mb-3">Currently saved: <strong>{savedEmail || "Not configured"}</strong></p>
    <button className="bg-purple-600 text-white rounded-xl px-5 py-2">Save Changes</button>
  </form>;
}

function ContentTab({
  items,
  form,
  setForm,
  image,
  setImage,
  reload,
  setError,
  flash,
}) {
  const types = [
    "hero",
    "event",
    "team",
    "alumni",
    "achievement",
    "coordinator",
  ];
  const [editing, setEditing] = useState(null);
  const [editImage, setEditImage] = useState(null);
  const [viewType, setViewType] = useState("all");

  async function create() {
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? "")));
    if (image) fd.append("image", image);
    try {
      await api("/content", { method: "POST", body: fd });
      setForm({
        type: form.type,
        title: "",
        name: "",
        description: "",
        date: "",
        venue: "",
        year: "",
        role: "",
        instrument: "",
        department: "",
        category: "",
        batch: "",
        order: 0,
      });
      setImage(null);
      flash("Website content added");
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function importExistingPeople() {
    try {
      const result = await api("/content/seed-current-people", {
        method: "POST",
      });
      flash(
        result.created
          ? `${result.created} existing people imported into CMS`
          : "Existing coordinators are already managed",
      );
      await reload();
      setViewType("coordinator");
    } catch (e) {
      setError(e.message);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    try {
      /*
       * FormData is used here instead of JSON because an admin may replace the
       * person's photo at the same time as changing their text details.
       */
      const fd = new FormData();
      const allowed = [
        "title",
        "name",
        "description",
        "date",
        "venue",
        "year",
        "role",
        "instrument",
        "department",
        "category",
        "batch",
        "order",
        "active",
      ];
      allowed.forEach((key) => fd.append(key, String(editing[key] ?? "")));
      if (editImage) fd.append("image", editImage);

      await api(`/content/${editing._id}`, { method: "PATCH", body: fd });
      setEditing(null);
      setEditImage(null);
      flash("Content and photo updated");
      await reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function toggleVisible(item) {
    try {
      await api(`/content/${item._id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !item.active }),
      });
      flash(
        item.active
          ? "Item hidden from public website"
          : "Item visible on public website",
      );
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function archiveItem(item) {
    const label = item.name || item.title || "this item";
    if (
      !confirm(
        `Remove ${label} from the website? The record will be archived for safety.`,
      )
    )
      return;
    try {
      await api(`/content/${item._id}`, { method: "DELETE" });
      flash(`${label} removed from the public website`);
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function permanentDeleteItem(item) {
    const label = item.name || item.title || "this item";
    const typed = prompt(
      `Permanently delete ${label}?\nThis cannot be undone.\nType DELETE to confirm.`,
    );
    if (typed !== "DELETE") return;
    try {
      await api(`/content/${item._id}/permanent`, { method: "DELETE" });
      flash(`${label} permanently deleted`);
      if (editing?._id === item._id) {
        setEditing(null);
        setEditImage(null);
      }
      reload();
    } catch (e) {
      setError(e.message);
    }
  }

  const filteredItems =
    viewType === "all" ? items : items.filter((item) => item.type === viewType);
  const visibleItems =
    viewType === "team" ? sortTeamMembers(filteredItems) : filteredItems;
  const teamCount = items.filter((item) => item.type === "team").length;
  const coordinatorCount = items.filter(
    (item) => item.type === "coordinator",
  ).length;

  return (
    <section className="space-y-5">
      <datalist id="goonj-team-role-options">
        {TEAM_ROLE_OPTIONS.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>

      {/* Migration notice for the original JSX people. */}
      <div className="bg-purple-50 border border-purple-100 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-lg text-purple-900">
            Manage Teacher Coordinators
          </h2>
          <p className="text-sm text-purple-800/80 mt-1">
            Import the people that originally lived in JSX into MongoDB once.
            After that you can edit names, roles, departments, replace photos,
            hide, move to alumni, or remove them from here.
          </p>
          <p className="text-xs text-purple-700 mt-2">
            Currently managed: {teamCount} team members • {coordinatorCount}{" "}
            teacher coordinators
          </p>
        </div>
        <button
          onClick={importExistingPeople}
          className="shrink-0 bg-purple-600 text-white px-5 py-3 rounded-xl font-semibold hover:bg-purple-700"
        >
          Import / Sync Existing People
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-2xl h-fit">
          <h2 className="text-xl font-bold mb-2">Add Website Content</h2>
          <p className="text-sm text-gray-500 mb-4">
            Add new team members, coordinators and other current club content
            without editing JSX.
          </p>
          <select
            className="goonj-input mb-3"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input
            className="goonj-input mb-3"
            placeholder="Title (events/achievements/hero)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <input
            className="goonj-input mb-3"
            placeholder="Name (team/alumni/coordinator)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <textarea
            className="goonj-input mb-3"
            rows={4}
            placeholder="Description / bio"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2 mb-3">
            <input
              className="goonj-input"
              placeholder="Date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <input
              className="goonj-input"
              placeholder="Venue"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
            />
            <select
              className="goonj-input"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
            >
              <option value="">Select Academic Year</option>
              {form.year && !TEAM_YEAR_OPTIONS.includes(form.year) && (
                <option value={form.year}>{form.year}</option>
              )}
              {TEAM_YEAR_OPTIONS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <input
              className="goonj-input"
              list="goonj-team-role-options"
              placeholder="Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            />
            <input
              className="goonj-input"
              placeholder="Instrument"
              value={form.instrument}
              onChange={(e) => setForm({ ...form, instrument: e.target.value })}
            />
            <input
              className="goonj-input"
              placeholder="Department"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
            <input
              className="goonj-input"
              placeholder="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <input
              className="goonj-input"
              placeholder="Batch"
              value={form.batch}
              onChange={(e) => setForm({ ...form, batch: e.target.value })}
            />
          </div>
          <label className="block text-sm font-semibold mb-1">
            Photo / image
          </label>
          <input
            type="file"
            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
            onChange={(e) => setImage(e.target.files?.[0] || null)}
            className="block w-full border rounded-xl p-3 mb-3"
          />
          {image && (
            <img
              src={URL.createObjectURL(image)}
              alt="New content preview"
              className="w-full h-44 object-cover rounded-xl mb-3 border"
            />
          )}
          <button
            onClick={create}
            className="w-full bg-purple-600 text-white py-3 rounded-xl"
          >
            Add to Website
          </button>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl p-4 mb-4 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold mr-2">Manage:</span>
            {[
              "all",
              "team",
              "coordinator",
              "alumni",
              "event",
              "achievement",
              "hero",
            ].map((type) => (
              <button
                key={type}
                onClick={() => setViewType(type)}
                className={`capitalize px-3 py-2 rounded-lg text-sm ${viewType === type ? "bg-purple-600 text-white" : "border bg-white"}`}
              >
                {type === "coordinator" ? "Teacher Coordinators" : type}
              </button>
            ))}
          </div>

          {visibleItems.length === 0 && (
            <div className="bg-white rounded-2xl border p-8 text-center text-gray-500">
              No {viewType === "all" ? "CMS content" : viewType} records yet.
              {(viewType === "team" || viewType === "coordinator") && (
                <div className="mt-2 text-sm">
                  Use “Import / Sync Existing People” above to bring the
                  original website entries into Admin.
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            {visibleItems.map((item) => (
              <div
                key={item._id}
                className="bg-white p-4 rounded-2xl border flex flex-col sm:flex-row gap-4 items-start"
              >
                <div className="w-24 h-24 rounded-xl bg-gray-50 border overflow-hidden shrink-0">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name || item.title || ""}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-xs text-gray-400">
                      No photo
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex gap-2 items-center flex-wrap">
                    <Badge>
                      {item.type === "coordinator"
                        ? "Teacher Coordinator"
                        : item.type}
                    </Badge>
                    {!item.active && <Badge>Hidden</Badge>}
                  </div>
                  <h3 className="font-bold text-lg mt-2">
                    {item.title || item.name || "Untitled"}
                  </h3>
                  {item.role && (
                    <p className="text-sm text-purple-700 font-medium">
                      {item.role}
                    </p>
                  )}
                  {item.instrument && (
                    <p className="text-sm text-gray-600">{item.instrument}</p>
                  )}
                  {item.department && (
                    <p className="text-sm text-gray-600">{item.department}</p>
                  )}
                  <p className="text-sm text-gray-500 line-clamp-2 mt-1">
                    {item.description}
                  </p>
                </div>

                <div className="flex sm:flex-col flex-wrap gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setEditing({ ...item });
                      setEditImage(null);
                    }}
                    className="text-sm border px-3 py-2 rounded-lg hover:border-purple-300"
                  >
                    Edit / Photo
                  </button>
                  <button
                    onClick={() => toggleVisible(item)}
                    className="text-sm border px-3 py-2 rounded-lg"
                  >
                    {item.active ? "Hide" : "Show"}
                  </button>
                  {item.type === "team" && (
                    <button
                      onClick={async () => {
                        const batch = prompt(
                          "Enter alumni batch (example: BATCH 2K22)",
                        );
                        if (batch === null) return;
                        try {
                          await api(`/content/${item._id}/move-to-alumni`, {
                            method: "POST",
                            body: JSON.stringify({ batch }),
                          });
                          flash("Member moved to alumni");
                          reload();
                        } catch (e) {
                          setError(e.message);
                        }
                      }}
                      className="text-sm border px-3 py-2 rounded-lg text-orange-700"
                    >
                      Move to Alumni
                    </button>
                  )}
                  <button
                    onClick={() => archiveItem(item)}
                    className="text-sm border border-orange-100 text-orange-600 px-3 py-2 rounded-lg"
                  >
                    Archive
                  </button>
                  <button
                    onClick={() => permanentDeleteItem(item)}
                    className="text-sm bg-red-600 text-white px-3 py-2 rounded-lg"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-[9999] bg-black/50 p-4 flex items-center justify-center"
          onClick={() => {
            setEditing(null);
            setEditImage(null);
          }}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between gap-3 mb-4">
              <div>
                <h3 className="text-2xl font-bold">
                  Edit{" "}
                  {editing.type === "coordinator"
                    ? "Teacher Coordinator"
                    : editing.type}
                </h3>
                <p className="text-sm text-gray-500">
                  Text and photo changes appear on the public website after
                  saving.
                </p>
              </div>
              <button
                onClick={() => {
                  setEditing(null);
                  setEditImage(null);
                }}
                className="text-2xl"
              >
                ×
              </button>
            </div>

            <div className="grid sm:grid-cols-[150px_1fr] gap-5 mb-5">
              <div>
                <div className="aspect-square rounded-xl overflow-hidden border bg-gray-50">
                  {editImage || editing.imageUrl ? (
                    <img
                      src={
                        editImage
                          ? URL.createObjectURL(editImage)
                          : editing.imageUrl
                      }
                      alt="Current/selected preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="h-full grid place-items-center text-sm text-gray-400">
                      No photo
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1">
                  Replace photo
                </label>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={(e) => setEditImage(e.target.files?.[0] || null)}
                  className="block w-full border rounded-xl p-3"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Leave empty to keep the current photo. Accepted: PNG, JPG,
                  JPEG.
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <input
                className="goonj-input"
                placeholder="Title"
                value={editing.title || ""}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Name"
                value={editing.name || ""}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Date"
                value={editing.date || ""}
                onChange={(e) =>
                  setEditing({ ...editing, date: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Venue"
                value={editing.venue || ""}
                onChange={(e) =>
                  setEditing({ ...editing, venue: e.target.value })
                }
              />
              <select
                className="goonj-input"
                value={editing.year || ""}
                onChange={(e) =>
                  setEditing({ ...editing, year: e.target.value })
                }
              >
                <option value="">Select Academic Year</option>
                {editing.year && !TEAM_YEAR_OPTIONS.includes(editing.year) && (
                  <option value={editing.year}>{editing.year}</option>
                )}
                {TEAM_YEAR_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <input
                className="goonj-input"
                list="goonj-team-role-options"
                placeholder="Role"
                value={editing.role || ""}
                onChange={(e) =>
                  setEditing({ ...editing, role: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Instrument"
                value={editing.instrument || ""}
                onChange={(e) =>
                  setEditing({ ...editing, instrument: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Department"
                value={editing.department || ""}
                onChange={(e) =>
                  setEditing({ ...editing, department: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Category"
                value={editing.category || ""}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value })
                }
              />
              <input
                className="goonj-input"
                placeholder="Batch"
                value={editing.batch || ""}
                onChange={(e) =>
                  setEditing({ ...editing, batch: e.target.value })
                }
              />
              <label className="goonj-input flex items-center gap-2 md:col-span-2">
                <input
                  type="checkbox"
                  checked={!!editing.active}
                  onChange={(e) =>
                    setEditing({ ...editing, active: e.target.checked })
                  }
                />
                Visible on public website
              </label>
              <textarea
                className="goonj-input md:col-span-2"
                rows={5}
                placeholder="Description / bio"
                value={editing.description || ""}
                onChange={(e) =>
                  setEditing({ ...editing, description: e.target.value })
                }
              />
            </div>

            <div className="flex justify-between gap-2 mt-5">
              <div className="flex gap-2">
                <button
                  onClick={() => archiveItem(editing)}
                  className="border border-orange-200 text-orange-600 px-4 py-2 rounded-lg"
                >
                  Archive
                </button>
                <button
                  onClick={() => permanentDeleteItem(editing)}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg"
                >
                  Delete Permanently
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditing(null);
                    setEditImage(null);
                  }}
                  className="border px-5 py-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveEdit}
                  className="bg-purple-600 text-white px-5 py-2 rounded-lg"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function MessagesTab({ items, reload, setError }) {
  return (
    <section className="space-y-3">
      {!items.length && (
        <div className="bg-white p-8 rounded-2xl text-center text-gray-500">
          No contact messages yet.
        </div>
      )}
      {items.map((m) => (
        <div key={m._id} className="bg-white p-5 rounded-2xl border">
          <div className="flex justify-between gap-4">
            <div>
              <h3 className="font-bold">{m.name}</h3>
              <p className="text-sm text-purple-700">{m.email}</p>
              <p className="text-gray-600 mt-3 whitespace-pre-line">
                {m.message}
              </p>
              <p className="text-xs text-gray-400 mt-3">
                {new Date(m.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              onClick={async () => {
                if (!confirm("Delete this message?")) return;
                try {
                  await api(`/messages/${m._id}`, { method: "DELETE" });
                  reload();
                } catch (e) {
                  setError(e.message);
                }
              }}
              className="text-red-600 h-fit"
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

function AdminsTab({ items, me, form, setForm, reload, setError, flash }) {
  async function add() {
    try {
      await api("/admins", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", email: "", password: "" });
      flash("Admin added");
      reload();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <section className="grid lg:grid-cols-3 gap-5">
      <div className="bg-white p-6 rounded-2xl h-fit">
        <h2 className="text-xl font-bold mb-2">Add Coordinator Admin</h2>
        <p className="text-sm text-gray-500 mb-4">
          Owner accounts can add separate logins instead of sharing one
          password.
        </p>
        <input
          className="goonj-input mb-3"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="goonj-input mb-3"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          className="goonj-input mb-3"
          type="password"
          placeholder="Password (8+ characters)"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <button
          disabled={me?.role !== "owner"}
          onClick={add}
          className="w-full bg-purple-600 disabled:bg-gray-300 text-white py-3 rounded-xl"
        >
          Add Admin
        </button>
      </div>
      <div className="lg:col-span-2 space-y-3">
        {items.map((a) => (
          <div
            key={a._id}
            className="bg-white p-5 rounded-2xl border flex justify-between gap-4"
          >
            <div>
              <h3 className="font-bold">{a.name}</h3>
              <p className="text-sm text-gray-500">
                {a.email} • {a.role}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Last login:{" "}
                {a.lastLoginAt
                  ? new Date(a.lastLoginAt).toLocaleString()
                  : "Never"}
              </p>
            </div>
            {a.role !== "owner" && me?.role === "owner" && (
              <button
                onClick={async () => {
                  try {
                    await api(`/admins/${a._id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ active: !a.active }),
                    });
                    reload();
                  } catch (e) {
                    setError(e.message);
                  }
                }}
                className={`h-fit px-3 py-2 rounded-lg border ${a.active ? "text-red-600" : "text-green-700"}`}
              >
                {a.active ? "Deactivate" : "Activate"}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function AuditTab({ items }) {
  return (
    <section className="bg-white rounded-2xl overflow-hidden border">
      <div className="p-5">
        <h2 className="text-xl font-bold">Recent Audit Log</h2>
        <p className="text-sm text-gray-500">
          Tracks important CMS changes for handover and accountability.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {["When", "Admin", "Action", "Area", "Summary"].map((h) => (
                <th key={h} className="p-3 text-left">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((x) => (
              <tr key={x._id} className="border-t">
                <td className="p-3 whitespace-nowrap">
                  {new Date(x.createdAt).toLocaleString()}
                </td>
                <td className="p-3">{x.adminEmail}</td>
                <td className="p-3 font-semibold">{x.action}</td>
                <td className="p-3">{x.entityType}</td>
                <td className="p-3">{x.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Input({ label, value, set, type = "text" }) {
  return (
    <label className="font-semibold">
      {label}
      <input
        type={type}
        className="goonj-input mt-2"
        value={value || ""}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function TextArea({ label, value, set }) {
  return (
    <label className="font-semibold md:col-span-2">
      {label}
      <textarea
        className="goonj-input mt-2"
        rows={3}
        value={value || ""}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Stat({ n, l }) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm">
      <p className="text-3xl font-black text-purple-600">{n}</p>
      <p className="text-gray-500">{l}</p>
    </div>
  );
}
function Badge({ children }) {
  return (
    <span className="text-xs font-bold uppercase bg-purple-50 text-purple-700 px-2 py-1 rounded-full">
      {children}
    </span>
  );
}
function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 16);
}
