import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation, Outlet } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Why from './pages/Why.jsx';
import Services from './pages/Services.jsx';
import ServiceDetail from './pages/ServiceDetail.jsx';
import Team from './pages/Team.jsx';
import TeamMember from './pages/TeamMember.jsx';
import Contact from './pages/Contact.jsx';
import NotFound from './pages/NotFound.jsx';
import StaticPage from './pages/StaticPage.jsx';
import InsightArticle from './pages/InsightArticle.jsx';

const Admin = lazy(() => import('./admin/Admin.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function Layout() {
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<div className="boot-msg"><span className="spinner" /></div>}>
              <Admin />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="why-choose-us" element={<Why />} />
          <Route path="services" element={<Services />} />
          <Route path="services/:slug" element={<ServiceDetail />} />
          <Route path="team" element={<Team />} />
          <Route path="team/:slug" element={<TeamMember />} />
          <Route path="contact" element={<Contact />} />
          <Route path="case-studies" element={<StaticPage pageKey="cases" />} />
          <Route path="global-network" element={<StaticPage pageKey="network" />} />
          <Route path="insights" element={<StaticPage pageKey="insights" />} />
          <Route path="insights/:slug" element={<InsightArticle />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
