/**
 * Main application router.
 * Add new public/admin pages here so navigation stays easy to understand later.
 */
import { Routes, Route } from "react-router-dom";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
// Import pages
import Home from "../pages/Home";
import EventsPage from "../pages/EventsPage";
import TeamPage from "../pages/TeamPage";
import GalleryPage from "../pages/GalleryPage";
import AlumniPage from "../pages/AlumniPage";
import AchievementsPage from "../pages/AchievementsPage";
import JoinPage from "../pages/JoinPage";
import ContactPage from "../pages/ContactPage";
import AdminPage from "../pages/AdminPage";
import AnnouncementsPage from "../pages/AnnouncementsPage";
import { AnnouncementBanner } from "./components/AnnouncementBanner";
export default function App() {
    return (<div className="min-h-screen">
      <Header />
      <AnnouncementBanner />
      <Routes>
        <Route path="/" element={<Home />}/>
        <Route path="/events" element={<EventsPage />}/>
        <Route path="/team" element={<TeamPage />}/>
        <Route path="/gallery" element={<GalleryPage />}/>
        <Route path="/alumni" element={<AlumniPage />}/>
        <Route path="/achievements" element={<AchievementsPage />}/>
        <Route path="/announcements" element={<AnnouncementsPage />}/>
        <Route path="/join" element={<JoinPage />}/>
        <Route path="/contact" element={<ContactPage />}/>
        <Route path="/admin" element={<AdminPage />}/>
      </Routes>
      <Footer />
    </div>);
}
