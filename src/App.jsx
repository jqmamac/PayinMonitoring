import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { Toaster } from '@/components/ui/toaster';
import { useToast } from '@/components/ui/use-toast';
import { ref, onValue, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import LoginPage from '@/components/LoginPage';
import Dashboard from '@/components/Dashboard';
import PayinManager from '@/components/PayinManager';
import ReferrorManager from '@/components/ReferrorManager';
import MentorManager from '@/components/MentorManager';
import EstateManager from '@/components/EstateManager';
import UserManager from '@/components/UserManager';
import RoleManager from '@/components/RoleManager';
import Analytics from '@/components/Analytics';
import AuditTrail from '@/components/AuditTrail';
import MainLayout from '@/layouts/MainLayout';
import { DEFAULT_ROLES, DEFAULT_USERS, hasPermission, PERMISSIONS } from '@/lib/permissions';

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentView, setCurrentView] = useState('dashboard');
  const [roles, setRoles] = useState([]);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // Load Roles Globally for Permissions
  useEffect(() => {
    const rolesRef = ref(db, 'roles');
    const unsubscribe = onValue(rolesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const loadedRoles = Object.values(data);
        setRoles(loadedRoles);
      } else {
        DEFAULT_ROLES.forEach(role => {
           set(ref(db, `roles/${role.id}`), role);
        });
      }
    });

    // Seed default users if empty & track pending registrations
    const usersRef = ref(db, 'users');
    const unsubscribeUsers = onValue(usersRef, (snapshot) => {
      if (!snapshot.exists()) {
        DEFAULT_USERS.forEach(user => {
          set(ref(db, `users/${user.id}`), user);
        });
        setPendingUsersCount(0);
      } else {
        const usersData = snapshot.val();
        if (usersData) {
          const list = Object.values(usersData);
          const pending = list.filter(u => u.status === 'pending').length;
          setPendingUsersCount(pending);
        } else {
          setPendingUsersCount(0);
        }
      }
    });

    return () => {
      unsubscribe();
      unsubscribeUsers();
    };
  }, []);

  // Auth Init
  useEffect(() => {
    const storedUser = localStorage.getItem('currentUser');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser && parsedUser.id && parsedUser.roleId !== 'guest') {
          setCurrentUser(parsedUser);
        } else {
          localStorage.removeItem('currentUser');
          setCurrentUser(null);
          setCurrentView('login');
        }
      } catch {
        localStorage.removeItem('currentUser');
        setCurrentUser(null);
        setCurrentView('login');
      }
    } else {
      setCurrentUser(null);
      setCurrentView('login');
    }
    setIsLoading(false);
  }, []);

  // Update permissions on currentUser whenever roles change
  useEffect(() => {
    if (currentUser && roles.length > 0) {
      const userRole = roles.find(r => r.id === currentUser.roleId);
      if (userRole) {
        setCurrentUser(prev => ({ ...prev, permissions: userRole.permissions }));
      }
    }
  }, [roles, currentUser?.roleId]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    localStorage.setItem('currentUser', JSON.stringify(user));
    setCurrentView('dashboard');
    toast({
      title: "Login Successful",
      description: `Welcome back, ${user.name}!`,
    });
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('currentUser');
    setCurrentView('login');
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out.",
    });
  };

  const handleSetCurrentView = (view) => {
    setCurrentView(view);
  };

  const renderContent = () => {
    if (currentView === 'login') {
      return <LoginPage onLogin={handleLogin} />;
    }

    // Permission checks
    if (currentView === 'users' && !hasPermission(currentUser, PERMISSIONS.USER_ADD, roles) && 
        !hasPermission(currentUser, PERMISSIONS.USER_EDIT, roles) && 
        !hasPermission(currentUser, PERMISSIONS.USER_DELETE, roles)) {
       return <Dashboard currentUser={currentUser} />;
    }
    
    switch (currentView) {
      case 'dashboard':
        return <Dashboard currentUser={currentUser} />;
      case 'payins':
        return <PayinManager currentUser={currentUser} roles={roles} />;
      case 'referrors':
        return <ReferrorManager currentUser={currentUser} roles={roles} />;
      case 'mentors':
        return <MentorManager currentUser={currentUser} roles={roles} />;
      case 'estates':
        return <EstateManager currentUser={currentUser} roles={roles} />;
      case 'users':
        return <UserManager currentUser={currentUser} roles={roles} />;
      case 'roles':
        return <RoleManager currentUser={currentUser} roles={roles} />;
      case 'analytics':
        return hasPermission(currentUser, PERMISSIONS.VIEW_ANALYTICS, roles) ? 
          <Analytics currentUser={currentUser} /> : <Dashboard currentUser={currentUser} />;
      case 'audit':
        return hasPermission(currentUser, PERMISSIONS.VIEW_AUDIT, roles) ? 
          <AuditTrail currentUser={currentUser} roles={roles} /> : <Dashboard currentUser={currentUser} />;
      default:
        return <Dashboard currentUser={currentUser} />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-yellow-900/20 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-yellow-500 mx-auto mb-4"></div>
          <p className="text-gray-300">Loading Sales Monitoring...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not a registered/logged-in user or if currentView is login
  if (!currentUser || currentView === 'login') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-yellow-900/20">
        <Helmet>
          <title>Sales Monitoring System - Login</title>
          <meta name="description" content="Advanced sales monitoring system" />
        </Helmet>
        <LoginPage onLogin={handleLogin} />
        <Toaster />
      </div>
    );
  }

  // Use MainLayout for all other pages
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-yellow-900/20">
      <Helmet>
        <title>Sales Monitoring System - Gold & Black Edition</title>
        <meta name="description" content="Advanced sales monitoring system" />
      </Helmet>
      
      <MainLayout
        currentView={currentView}
        setCurrentView={handleSetCurrentView}
        currentUser={currentUser}
        onLogout={handleLogout}
        roles={roles}
        pendingUsersCount={pendingUsersCount}
      >
        {renderContent()}
      </MainLayout>
      
      <Toaster />
    </div>
  );
}

export default App;