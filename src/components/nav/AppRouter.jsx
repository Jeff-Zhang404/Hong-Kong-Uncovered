import { HashRouter, Routes, Route } from "react-router-dom";

//import pages
import PhotoCredits from "./pages/PhotoCredits";
import HKApp from "../HKApp";
import HomePage from "./pages/HomePage";
import KnowledgePage from "./pages/KnowledgePage";
import GuidePage from "./pages/GuidePage";
import TripPlannerPage from "./pages/TripPlannerPage";
import NotFoundPage from "./pages/NotFoundPage";
import BookmarkPage from "./pages/BookmarkPage";

export default function AppRouter() {
    return <HashRouter>
        <Routes>
            <Route path = "/" element={<HKApp />}>
                <Route path="photo-credits" element={<PhotoCredits />} />
                <Route index   element={<HomePage />} />
                <Route path="knowledge" element={<KnowledgePage/>}/>
                <Route path="food" element={<GuidePage key="food" type="food" />} />
                <Route path="tourist" element={<GuidePage key="tourist" type="tourist" />} />
                <Route path="planner" element={<TripPlannerPage />} />
                <Route path = "bookmark" element={<BookmarkPage/>}/>
                <Route path = "*" element={<NotFoundPage />} />
            </Route>
        </Routes>
    </HashRouter>
}

