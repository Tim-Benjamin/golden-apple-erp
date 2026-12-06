import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accountDisabled, setAccountDisabled] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchStaffProfile(session.user.id);
      else setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchStaffProfile(session.user.id);
      } else {
        setStaffProfile(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function fetchStaffProfile(userId) {
    const { data, error } = await supabase
      .from('staff')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching staff profile:', error);
    } else if (data && data.is_active === false) {
      // Deactivated accounts have no database access; sign them out cleanly
      // with an explanation instead of showing an empty, broken dashboard.
      setStaffProfile(null);
      setAccountDisabled(true);
      await supabase.auth.signOut();
    } else {
      setStaffProfile(data);
    }
    setLoading(false);
  }

  async function signIn(email, password) {
    setAccountDisabled(false);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  const value = {
    session,
    staffProfile,
    role: staffProfile?.role ?? null,
    loading,
    accountDisabled,
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}