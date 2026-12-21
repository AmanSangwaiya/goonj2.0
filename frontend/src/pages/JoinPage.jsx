/**
 * Public audition-registration page.
 * Availability, fields and audition details come from the backend so future
 * coordinators can run recruitment without changing frontend code.
 */
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, MapPin, Music2, CheckCircle2, Search, ExternalLink } from "lucide-react";
import { api } from "../services/api";

export default function JoinPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [lookup, setLookup] = useState({ registrationId: "", rollNo: "" });
  const [lookupResult, setLookupResult] = useState(null);
  const [form, setForm] = useState({ name: "", course: "", department: "", year: "", rollNo: "", email: "", phone: "", role: "", instrument: "", experience: "", customAnswers: {} });

  useEffect(() => {
    api("/settings").then(setSettings).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  /**
   * If Admin selects Google Form mode, the normal Join Goonj link can stay
   * unchanged everywhere in the website. This page becomes the routing gate:
   * once settings load, the visitor is sent to the admin-provided Google Form.
   */
  useEffect(() => {
    if (
      settings?.registrationOpen &&
      settings?.registrationMode === "google" &&
      settings?.googleFormUrl
    ) {
      window.location.replace(settings.googleFormUrl);
    }
  }, [settings]);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const roleAudition = useMemo(() => settings?.roleAuditions?.find(item => item.role === form.role), [settings, form.role]);

  async function submit(e) {
    e.preventDefault(); setError("");
    try {
      const data = await api("/registrations", { method: "POST", body: JSON.stringify(form) });
      setResult(data); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { setError(e.message); }
  }

  async function recover(e) {
    e.preventDefault(); setError(""); setLookupResult(null);
    try { setLookupResult(await api("/registrations/lookup", { method: "POST", body: JSON.stringify(lookup) })); }
    catch (e) { setError(e.message); }
  }

  if (loading) return <main className="min-h-screen pt-32 bg-purple-50"><p className="text-center text-gray-500">Loading registration…</p></main>;
  if (!settings) return <main className="min-h-screen pt-32 bg-purple-50"><p className="text-center text-red-600">{error || "Unable to load registration."}</p></main>;

  if (result) return <Confirmation registration={result} />;

  return <main className="pt-24 pb-20 bg-gradient-to-b from-purple-50 via-white to-purple-50 min-h-screen px-4">
    <section className="max-w-4xl mx-auto">
      <div className="text-center py-12"><span className="text-purple-600 font-semibold uppercase tracking-[.2em] text-sm">Join Goonj</span><h1 className="text-4xl md:text-6xl font-bold mt-3 mb-4">{settings.registrationTitle}</h1><p className="text-lg text-gray-600 max-w-2xl mx-auto">{settings.registrationDescription}</p>{settings.activeCycle && <p className="text-sm text-purple-700 mt-3 font-semibold">{settings.activeCycle}</p>}</div>

      {!settings.registrationOpen || settings.registrationMode === "closed" ? <ClosedState /> :
      settings.registrationMode === "google" ? <GoogleFormState url={settings.googleFormUrl} /> : <>
        {(settings.auditionDate || settings.auditionVenue) && !settings.roleAuditions?.length && <div className="grid md:grid-cols-2 gap-4 mb-7"><Info icon={<CalendarDays />} label="Audition Date & Time" value={`${settings.auditionDate || "TBA"}${settings.auditionTime ? ` • ${settings.auditionTime}` : ""}`} /><Info icon={<MapPin />} label="Venue" value={settings.auditionVenue || "To be announced"} /></div>}
        {form.role && roleAudition && <div className="grid md:grid-cols-2 gap-4 mb-7"><Info icon={<CalendarDays />} label={`${form.role} Audition`} value={`${roleAudition.date || "TBA"}${roleAudition.time ? ` • ${roleAudition.time}` : ""}`} /><Info icon={<MapPin />} label="Venue" value={roleAudition.venue || "To be announced"} /></div>}

        <form onSubmit={submit} className="bg-white border border-purple-100 shadow-xl rounded-3xl p-6 md:p-10 grid md:grid-cols-2 gap-5">
          <Field label="Full Name *"><input required maxLength={120} value={form.name} onChange={e => update("name", e.target.value)} className="goonj-input" /></Field>
          <Field label="Course *"><input required maxLength={100} value={form.course} onChange={e => update("course", e.target.value)} className="goonj-input" placeholder="B.Tech" /></Field>
          <Field label="Department *"><input required maxLength={120} value={form.department} onChange={e => update("department", e.target.value)} className="goonj-input" placeholder="Computer Science & Engineering" /></Field>
          <Field label="Year *"><select required value={form.year} onChange={e => update("year", e.target.value)} className="goonj-input"><option value="">Select year</option>{[1,2,3,4,5].map(y => <option key={y}>{y}</option>)}</select></Field>
          <Field label="Roll Number *"><input required maxLength={60} value={form.rollNo} onChange={e => update("rollNo", e.target.value)} className="goonj-input" /></Field>
          <Field label="Email"><input type="email" maxLength={160} value={form.email} onChange={e => update("email", e.target.value)} className="goonj-input" /></Field>
          <Field label="Phone Number"><input maxLength={30} value={form.phone} onChange={e => update("phone", e.target.value)} className="goonj-input" /></Field>
          <Field label="Interested Role *"><select required value={form.role} onChange={e => update("role", e.target.value)} className="goonj-input"><option value="">Select role</option>{(settings.availableRoles || []).map(role => <option key={role}>{role}</option>)}</select></Field>
          {form.role === "Instrumentalist" && <Field label="Instrument *"><input required maxLength={100} value={form.instrument} onChange={e => update("instrument", e.target.value)} className="goonj-input" placeholder="Guitar, Tabla, Keyboard…" /></Field>}
          <div className="md:col-span-2"><Field label="Previous experience"><textarea rows={3} maxLength={2000} value={form.experience} onChange={e => update("experience", e.target.value)} className="goonj-input" /></Field></div>
          {(settings.customFields || []).map((field, i) => <CustomField key={field._id || i} field={field} value={form.customAnswers[field.label] || ""} setValue={value => setForm(current => ({ ...current, customAnswers: { ...current.customAnswers, [field.label]: value } }))} />)}
          {error && <p className="md:col-span-2 bg-red-50 text-red-700 rounded-xl p-3">{error}</p>}
          <div className="md:col-span-2"><button className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-4 rounded-xl transition">Complete Registration</button><p className="text-xs text-gray-500 text-center mt-3">Your short audition ID is generated securely after successful submission.</p></div>
        </form>
      </>}

      <form onSubmit={recover} className="mt-8 bg-white border border-purple-100 rounded-3xl p-6 md:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-4"><Search className="text-purple-600" /><div><h2 className="text-xl font-bold">Recover registration details</h2><p className="text-sm text-gray-500">Forgot your confirmation? Enter both your registration ID and roll number.</p></div></div>
        <div className="grid md:grid-cols-[180px_1fr_auto] gap-3"><input className="goonj-input uppercase" maxLength={4} placeholder="AB27" value={lookup.registrationId} onChange={e => setLookup({ ...lookup, registrationId: e.target.value.toUpperCase() })} /><input className="goonj-input" placeholder="Roll number" value={lookup.rollNo} onChange={e => setLookup({ ...lookup, rollNo: e.target.value })} /><button className="bg-purple-600 text-white px-6 py-3 rounded-xl">Find</button></div>
        {lookupResult && <div className="mt-5 bg-purple-50 border border-purple-100 rounded-2xl p-5"><p className="font-bold text-purple-700">{lookupResult.registrationId} • {lookupResult.name}</p><p className="text-gray-600">{lookupResult.cycle} • {lookupResult.role}</p><p className="text-sm mt-2">{lookupResult.auditionSnapshot?.date || "Date TBA"} {lookupResult.auditionSnapshot?.time ? `• ${lookupResult.auditionSnapshot.time}` : ""} {lookupResult.auditionSnapshot?.venue ? `• ${lookupResult.auditionSnapshot.venue}` : ""}</p></div>}
      </form>
    </section>
  </main>;
}

function GoogleFormState({ url }) {
  if (!url) {
    return <div className="text-center bg-white border border-amber-100 shadow-lg rounded-3xl p-10 md:p-16 mb-8">
      <ExternalLink className="w-14 h-14 text-amber-500 mx-auto mb-5" />
      <h2 className="text-3xl md:text-4xl font-bold mb-4">Registration link is being prepared</h2>
      <p className="text-lg text-gray-600">Please check again shortly or contact Team Goonj.</p>
    </div>;
  }

  return <div className="text-center bg-white border border-purple-100 shadow-lg rounded-3xl p-10 md:p-16 mb-8">
    <ExternalLink className="w-14 h-14 text-purple-600 mx-auto mb-5" />
    <h2 className="text-3xl md:text-4xl font-bold mb-4">Opening Goonj Registration Form…</h2>
    <p className="text-gray-600 mb-6">You will be redirected to the official Google Form.</p>
    <a href={url} className="inline-flex items-center gap-2 bg-purple-600 text-white px-6 py-3 rounded-xl font-semibold">
      Open Google Form <ExternalLink className="w-4 h-4" />
    </a>
  </div>;
}

function ClosedState() { return <div className="text-center bg-white border border-purple-100 shadow-lg rounded-3xl p-10 md:p-16 mb-8"><Music2 className="w-14 h-14 text-purple-600 mx-auto mb-5" /><h2 className="text-4xl font-bold mb-4">Registrations are currently closed</h2><p className="text-lg text-gray-600">Stay tuned for the next Goonj audition announcement. Feel Your Soul.</p></div>; }

function Confirmation({ registration }) { return <main className="min-h-screen pt-28 pb-16 bg-gradient-to-b from-purple-50 to-white px-4"><section className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl p-8 md:p-12 text-center border border-purple-100"><CheckCircle2 className="w-16 h-16 text-purple-600 mx-auto mb-5" /><p className="uppercase tracking-[.25em] text-sm text-purple-600 font-semibold mb-2">Registration Completed</p><h1 className="text-3xl md:text-4xl font-bold mb-3">Welcome, {registration.name}! 🎵</h1><p className="text-gray-600 mb-7">Your Goonj audition registration has been submitted successfully. Save your ID or take a screenshot.</p><div className="bg-purple-600 text-white rounded-2xl py-5 mb-7"><p className="text-sm opacity-80">Registration ID</p><p className="text-4xl font-black tracking-[.18em]">{registration.registrationId}</p></div><div className="grid md:grid-cols-3 gap-3 text-left mb-7"><Info icon={<CalendarDays />} label="Audition" value={`${registration.auditionSnapshot?.date || "To be announced"}${registration.auditionSnapshot?.time ? ` • ${registration.auditionSnapshot.time}` : ""}`} /><Info icon={<MapPin />} label="Venue" value={registration.auditionSnapshot?.venue || "To be announced"} /><Info icon={<Music2 />} label="Role" value={registration.role} /></div><p className="text-gray-700 leading-relaxed">{registration.auditionSnapshot?.confirmationMessage}</p><p className="text-sm text-purple-700 mt-4 font-medium">{registration.auditionSnapshot?.reportingNote}</p></section></main>; }

function CustomField({ field, value, setValue }) { const wrap = field.type === "textarea" ? "md:col-span-2" : ""; return <div className={wrap}><Field label={`${field.label}${field.required ? " *" : ""}`}>{field.type === "textarea" ? <textarea required={field.required} rows={3} maxLength={2000} className="goonj-input" value={value} onChange={e => setValue(e.target.value)} /> : field.type === "select" ? <select required={field.required} className="goonj-input" value={value} onChange={e => setValue(e.target.value)}><option value="">Select</option>{(field.options || []).map(option => <option key={option}>{option}</option>)}</select> : <input required={field.required} maxLength={300} className="goonj-input" value={value} onChange={e => setValue(e.target.value)} />}</Field></div>; }
function Field({ label, children }) { return <label className="block"><span className="block font-semibold text-gray-700 mb-2">{label}</span>{children}</label>; }
function Info({ icon, label, value }) { return <div className="bg-white border border-purple-100 rounded-2xl p-4 flex gap-3 items-start shadow-sm"><div className="text-purple-600 [&>svg]:w-5 [&>svg]:h-5">{icon}</div><div><p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">{label}</p><p className="font-semibold text-gray-800 mt-1">{value}</p></div></div>; }
