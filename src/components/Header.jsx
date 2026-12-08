import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { supabase } from '../lib/supabase';
import PaymentModal from './PaymentModal';
import { matrimonyApi } from '../lib/matrimonyApi';
import './Header.css';

const Header = () => {
  const { user, setHasRegistered } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isDevershPortal = location.pathname.startsWith('/portal/deversh/');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [isPremiumDir, setIsPremiumDir] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const refreshUnread = () => matrimonyApi('unread_total').then(({ count }) => { if (active) setUnreadCount(count || 0); }).catch(() => {});
    refreshUnread();
    const timer = window.setInterval(refreshUnread, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const outside = event => { if (!accountRef.current?.contains(event.target)) setAccountOpen(false); };
    const keydown = event => { if (event.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('touchstart', outside);
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('touchstart', outside); document.removeEventListener('keydown', keydown); };
  }, [accountOpen]);

  // Fetch avatar and name from Supabase user_profiles
  useEffect(() => {
    const fetchHeaderProfile = async () => {
      if (!user?.email || isDevershPortal) {
        setProfile(null);
        return;
      }
      try {
        const { data } = await supabase
          .from('user_profiles')
          .select('avatar_url, full_name')
          .eq('email', user.email.toLowerCase())
          .maybeSingle();

        if (data) {
          setProfile(data);
        } else {
          setProfile(null);
        }
      } catch (err) {
        console.error('Error fetching profile for header:', err);
      }
    };

    fetchHeaderProfile();
  }, [user, isDevershPortal]);

  // Check if user has paid for Premium Directory
  useEffect(() => {
    const checkPremiumPlan = async () => {
      if (!user?.email || isDevershPortal) { setIsPremiumDir(false); return; }
      try {
        const { data } = await supabase
          .from('user_search_credits')
          .select('plan_level')
          .eq('email', user.email.toLowerCase())
          .maybeSingle();
        setIsPremiumDir(data?.plan_level === 'premium_dir');
      } catch (err) {
        console.error('Error checking premium plan:', err);
      }
    };
    checkPremiumPlan();
  }, [user, isDevershPortal]);

  // Listen to profile updates from the Home dashboard to dynamically refresh the avatar
  useEffect(() => {
    const handleProfileUpdate = () => {
      if (user?.email && !isDevershPortal) {
        supabase
          .from('user_profiles')
          .select('avatar_url, full_name')
          .eq('email', user.email.toLowerCase())
          .maybeSingle()
          .then(({ data }) => {
            if (data) setProfile(data);
          });
      }
    };
    window.addEventListener('profileUpdated', handleProfileUpdate);
    return () => window.removeEventListener('profileUpdated', handleProfileUpdate);
  }, [user, isDevershPortal]);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  const handlePremiumClick = () => {
    closeMenu();
    if (isPremiumDir) {
      navigate('/services/directory');
    } else {
      setShowPremiumModal(true);
    }
  };

  const handleLogout = async () => {
    try {
      if (user?.email) {
        localStorage.removeItem(`hasRegisteredService_${user.email.toLowerCase()}`);
      }
      await signOut(auth);
      setHasRegistered(false);
      closeMenu();
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  return (
    <header className="header">
      <div className="container header-container">
        <Link to="/" className="logo-section" style={{ textDecoration: 'none' }}>
          <img src="/logo.jpeg" alt="HRM Consultancy Logo" className="brand-logo" />
          <div className="logo-text">
            <h1>HRM Consultancy</h1>
            <p>Premium Healthcare Network</p>
          </div>
        </Link>
        <button className="mobile-toggle" onClick={toggleMenu} aria-label="Toggle Menu">
          {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>

        <div className={`nav-overlay ${isMenuOpen ? 'active' : ''}`} onClick={closeMenu}></div>

        <nav className={`nav-menu ${isMenuOpen ? 'active' : ''}`}>
          <ul>
            <li><Link to="/blog" onClick={closeMenu}>Blog</Link></li>
            <li><Link to="/services" onClick={closeMenu}>Services</Link></li>
            <li><Link to="/hospital-services" onClick={closeMenu}>Hospital Services</Link></li>
            <li><Link to="/samples" onClick={closeMenu}>Info Card</Link></li>
            <li><Link to="/hr-extractor" onClick={closeMenu}>HR Tools</Link></li>
            <li><Link to="/find-doctor" onClick={closeMenu}>Find Doctor</Link></li>
            <li><Link to="/developers" onClick={closeMenu}>Developers</Link></li>
            <li>
              <button
                onClick={handlePremiumClick}
                className={`premium-btn${isPremiumDir ? ' is-active' : ''}`}
              >
                {isPremiumDir ? '✓ Premium' : 'Premium'}
              </button>
            </li>
          </ul>
          <div className="nav-actions">
            <Link to="/contact" className="btn-contact" onClick={closeMenu}>Contact Us</Link>
            {user && (
              <div className="header-user-badge" ref={accountRef}>
                <button type="button" className="header-avatar-link" onClick={() => setAccountOpen(open => !open)} aria-label="Open account menu" aria-expanded={accountOpen} aria-haspopup="menu">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="Profile" className="header-avatar" />
                  ) : (
                    <div className="header-avatar-fallback">
                      {(profile?.full_name || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                </button>
                {accountOpen && <div className="header-account-menu" role="menu">
                  <Link role="menuitem" to="/portal/deversh/me" onClick={()=>{setAccountOpen(false);closeMenu();}}>My Profile</Link>
                  <Link role="menuitem" to="/portal/deversh/browse" onClick={()=>{setAccountOpen(false);closeMenu();}}>Browse Matches</Link>
                  <Link role="menuitem" to="/portal/deversh/connections" onClick={()=>{setAccountOpen(false);closeMenu();}}>Connections</Link>
                  <Link role="menuitem" to="/portal/deversh/messages" onClick={()=>{setAccountOpen(false);closeMenu();}}>Messages {unreadCount > 0 && <span className="header-unread-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}</Link>
                  <Link role="menuitem" to="/portal/deversh/calls" onClick={()=>{setAccountOpen(false);closeMenu();}}>Video Calls</Link>
                  <button role="menuitem" className="header-account-logout" onClick={()=>{setAccountOpen(false);handleLogout();}}>Logout</button>
                </div>}
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Premium Directory Payment Modal */}
      {showPremiumModal && (
        <PaymentModal
          mode="premium"
          onClose={() => {
            setShowPremiumModal(false);
            // Re-check plan after modal closes (in case admin just upgraded them)
            if (user?.email && !isDevershPortal) {
              supabase
                .from('user_search_credits')
                .select('plan_level')
                .eq('email', user.email.toLowerCase())
                .maybeSingle()
                .then(({ data }) => setIsPremiumDir(data?.plan_level === 'premium_dir'));
            }
          }}
        />
      )}
    </header>
  );
};

export default Header;
