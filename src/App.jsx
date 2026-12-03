import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ChannelProvider } from './contexts/ChannelContext';
import './App.css';
import Layout from './components/Layout';
import ProfilePage from './pages/ProfilePage';
import NewsFeed from './pages/NewsFeed';
import NoticeBoard from './pages/NoticeBoard';
import LocalTweets from './pages/LocalTweets';
import LendMart from './pages/LendMart';
import SupporterDirectory from './pages/SupporterDirectory';
import ChannelsPage from './pages/ChannelsPage';
import ChannelPrivateSpace from './pages/ChannelPrivateSpace';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<NewsFeed />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="channels/:channelId" element={<ChannelPrivateSpace />} />
        <Route path="notices" element={<NoticeBoard />} />
        <Route path="tweets" element={<LocalTweets />} />
        <Route path="lendmart" element={<LendMart />} />
        <Route path="directory" element={<SupporterDirectory />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <ChannelProvider>
          <AppRoutes />
        </ChannelProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;