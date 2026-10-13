import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, Shield, UserPlus, Eye, EyeOff, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { ref, get, push, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { logAudit } from '@/lib/audit';

const LoginPage = ({ onLogin }) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register form state
  const [name, setName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [pendingNotice, setPendingNotice] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setPendingNotice(null);

    try {
      const usersRef = ref(db, 'users');
      const snapshot = await get(usersRef);
      
      if (snapshot.exists()) {
        const users = Object.values(snapshot.val());
        const user = users.find(
          u => u.username?.trim().toLowerCase() === username.trim().toLowerCase() && u.password === password
        );
        
        if (user) {
          // Check approval status
          if (user.status === 'pending') {
            const noticeMsg = "Ang iyong account ay naghihintay pa ng approval mula sa Super Admin bago ka makapasok.";
            setPendingNotice(noticeMsg);
            toast({
              title: "Account Pending Approval",
              description: noticeMsg,
              variant: "destructive",
            });
            return;
          }

          if (user.status === 'rejected') {
            const rejectMsg = "Ang account registration na ito ay tinanggihan ng Super Admin.";
            setPendingNotice(rejectMsg);
            toast({
              title: "Registration Rejected",
              description: rejectMsg,
              variant: "destructive",
            });
            return;
          }

          // Approved or Super Admin or legacy user
          onLogin(user);
        } else {
          toast({
            title: "Login Failed",
            description: "Invalid username or password",
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Error",
          description: "Database connection error or no users found",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: "Error",
        description: "An error occurred while logging in",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setPendingNotice(null);

    // Form validations
    if (!name.trim()) {
      toast({
        title: "Missing Name",
        description: "Please enter your full name",
        variant: "destructive"
      });
      return;
    }

    const cleanUsername = regUsername.trim();
    if (cleanUsername.length < 3) {
      toast({
        title: "Invalid Username",
        description: "Username must be at least 3 characters long",
        variant: "destructive"
      });
      return;
    }

    if (regPassword.length < 6) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 6 characters long",
        variant: "destructive"
      });
      return;
    }

    if (regPassword !== regConfirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords do not match. Please verify and try again.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    try {
      const usersRef = ref(db, 'users');
      const snapshot = await get(usersRef);

      if (snapshot.exists()) {
        const users = Object.values(snapshot.val());
        const usernameExists = users.some(
          u => u.username?.trim().toLowerCase() === cleanUsername.toLowerCase()
        );

        if (usernameExists) {
          toast({
            title: "Username Taken",
            description: "This username is already registered. Please choose another one.",
            variant: "destructive"
          });
          setIsLoading(false);
          return;
        }
      }

      // Create new pending user
      const newRef = push(ref(db, 'users'));
      const newUserId = newRef.key;
      const newUser = {
        id: newUserId,
        name: name.trim(),
        username: cleanUsername,
        password: regPassword,
        roleId: 'user', // Default role assigned
        status: 'pending', // Pending Super Admin approval
        createdAt: new Date().toISOString()
      };

      await set(newRef, newUser);

      // Log registration to audit trail
      try {
        await logAudit({
          userId: newUserId,
          userName: newUser.name,
          action: 'REGISTER',
          entity: 'USER',
          entityId: newUserId,
          details: `New user registration request submitted for "${newUser.name}" (@${newUser.username}) - Pending Super Admin approval`
        });
      } catch (auditErr) {
        console.error('Audit log error on register:', auditErr);
      }

      setRegistrationSuccess(true);
      toast({
        title: "Registration Submitted!",
        description: "Your account is created and waiting for Super Admin approval before you can sign in.",
      });

    } catch (error) {
      console.error('Registration error:', error);
      toast({
        title: "Registration Failed",
        description: "An error occurred while creating your account. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const switchToLoginWithPrefill = () => {
    setUsername(regUsername.trim());
    setPassword('');
    setIsRegisterMode(false);
    setRegistrationSuccess(false);
    setName('');
    setRegUsername('');
    setRegPassword('');
    setRegConfirmPassword('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-yellow-900/30 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="bg-gradient-to-br from-gray-800 to-gray-900 border border-yellow-600/30 rounded-2xl shadow-2xl p-6 sm:p-8 relative overflow-hidden">
          {/* Subtle gold glow behind header */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-yellow-500/10 blur-3xl pointer-events-none rounded-full" />

          {/* Logo / Shield Icon */}
          <div className="flex items-center justify-center mb-6">
            <div className="bg-gradient-to-br from-yellow-500 to-yellow-700 p-3.5 rounded-full shadow-lg shadow-yellow-500/20">
              <Shield className="w-8 h-8 text-black" />
            </div>
          </div>
          
          <h1 className="text-2xl sm:text-3xl font-bold text-center mb-1 bg-gradient-to-r from-yellow-400 to-yellow-600 bg-clip-text text-transparent">
            Sales Monitoring System
          </h1>
          <p className="text-center text-gray-400 text-sm mb-6">
            {isRegisterMode ? 'Create New Account Request' : 'Sign in to access your dashboard'}
          </p>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 bg-gray-900/80 rounded-xl border border-yellow-600/20 mb-6">
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode(false);
                setRegistrationSuccess(false);
                setPendingNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                !isRegisterMode 
                  ? 'bg-gradient-to-r from-yellow-500 to-yellow-700 text-black shadow-md' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode(true);
                setPendingNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                isRegisterMode 
                  ? 'bg-gradient-to-r from-yellow-500 to-yellow-700 text-black shadow-md' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Register
            </button>
          </div>

          {/* Pending / Notice Banner (if any) */}
          {pendingNotice && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 bg-yellow-950/40 border border-yellow-500/40 rounded-xl flex items-start gap-3"
            >
              <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-yellow-200">
                <p className="font-semibold text-yellow-400">Paghintay ng Approval:</p>
                <p>{pendingNotice}</p>
              </div>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {!isRegisterMode ? (
              /* SIGN IN FORM */
              <motion.form
                key="signin-form"
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 15 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleLogin}
                className="space-y-5"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                    placeholder="Enter your username"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-3 pr-11 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                      placeholder="Enter your password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-yellow-400 transition-colors p-1"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                
                <div className="pt-2">
                  <Button 
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold py-3 rounded-lg transition-all duration-300 shadow-lg hover:shadow-yellow-500/40"
                  >
                    <LogIn className="w-5 h-5 mr-2" />
                    {isLoading ? 'Signing In...' : 'Sign In'}
                  </Button>
                </div>

                <div className="text-center pt-2">
                  <p className="text-xs text-gray-400">
                    Wala pang account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setIsRegisterMode(true);
                        setPendingNotice(null);
                      }}
                      className="text-yellow-400 hover:text-yellow-300 font-semibold underline underline-offset-2 ml-1"
                    >
                      Mag-register dito
                    </button>
                  </p>
                </div>
              </motion.form>
            ) : registrationSuccess ? (
              /* REGISTRATION SUCCESS BANNER */
              <motion.div
                key="register-success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="py-4 text-center space-y-4"
              >
                <div className="w-16 h-16 bg-yellow-500/20 border-2 border-yellow-500 text-yellow-400 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-yellow-500/20">
                  <Clock className="w-8 h-8 animate-pulse" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-yellow-400">Registration Submitted!</h3>
                  <p className="text-sm text-gray-300 leading-relaxed px-2">
                    Naisumite na ang iyong account para kay <strong className="text-white">@{regUsername}</strong>.
                  </p>
                  <div className="p-3 bg-gray-900/80 border border-yellow-600/30 rounded-lg text-xs text-yellow-300 text-left space-y-1">
                    <p className="font-semibold flex items-center gap-1.5 text-yellow-400">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      Kailangan ng Super Admin Approval:
                    </p>
                    <p className="text-gray-300">
                      Hindi pa makakapasok ang account na ito hanggang hindi pa ito inaaprubahan ng Super Admin. Paki-abiso o i-contact ang Super Admin upang ma-activate ang iyong account.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={switchToLoginWithPrefill}
                  className="w-full bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold py-3 rounded-lg transition-all"
                >
                  <LogIn className="w-4 h-4 mr-2" />
                  Pumunta sa Sign In
                </Button>
              </motion.div>
            ) : (
              /* REGISTRATION FORM */
              <motion.form
                key="register-form"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleRegister}
                className="space-y-4"
              >
                {/* Approval Notice */}
                <div className="p-3 bg-yellow-950/30 border border-yellow-600/30 rounded-lg flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-yellow-200/90 leading-relaxed">
                    <strong>Tandaan:</strong> Ang bagong account ay dapat munang aprubahan ng <strong>Super Admin</strong> bago makapasok sa system.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                    placeholder="e.g. Juan Dela Cruz"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Username</label>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                    placeholder="Enter preferred username"
                    required
                    minLength={3}
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Password (min. 6 chars)</label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? "text" : "password"}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-10 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                      placeholder="Create password"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-yellow-400 transition-colors p-1"
                      aria-label="Toggle password visibility"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Confirm Password</label>
                  <input
                    type={showRegPassword ? "text" : "password"}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all placeholder-gray-500 text-sm"
                    placeholder="Confirm your password"
                    required
                    minLength={6}
                  />
                  {regPassword && regConfirmPassword && regPassword !== regConfirmPassword && (
                    <p className="text-xs text-red-400 mt-1">Hindi nagtutugma ang passwords.</p>
                  )}
                </div>
                
                <div className="pt-2">
                  <Button 
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold py-3 rounded-lg transition-all duration-300 shadow-lg hover:shadow-yellow-500/40"
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    {isLoading ? 'Submitting Registration...' : 'Submit for Super Admin Approval'}
                  </Button>
                </div>

                <div className="text-center pt-1">
                  <p className="text-xs text-gray-400">
                    Mayroon nang account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setIsRegisterMode(false);
                        setPendingNotice(null);
                      }}
                      className="text-yellow-400 hover:text-yellow-300 font-semibold underline underline-offset-2 ml-1"
                    >
                      Mag-sign in dito
                    </button>
                  </p>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;