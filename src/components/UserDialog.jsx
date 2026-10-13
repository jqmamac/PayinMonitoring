// src/components/UserDialog.jsx
import React, { useState, useEffect } from 'react';
import SimpleSelect from '@/components/ui/SimpleSelect';

const UserDialog = ({ isOpen, onClose, onSave, editingUser, roles, isSuperAdmin, isEditingOwnProfile }) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [status, setStatus] = useState('approved');
  const [showPasswordField, setShowPasswordField] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Password validation
  const validatePassword = (pass) => {
    if (!pass) return { valid: true, message: '' };
    
    if (pass.length < 6) {
      return { valid: false, message: 'Password must be at least 6 characters' };
    }
    
    return { valid: true, message: '' };
  };

  useEffect(() => {
    if (editingUser) {
      setName(editingUser.name || '');
      setUsername(editingUser.username || '');
      setRoleId(editingUser.roleId || '');
      setStatus(editingUser.status || 'approved');
      setPassword('');
      setShowPasswordField(false);
      setPasswordError('');
    } else {
      setName('');
      setUsername('');
      setPassword('');
      setRoleId(roles.length > 0 ? roles[0].id : '');
      setStatus('approved');
      setShowPasswordField(true);
      setPasswordError('');
    }
  }, [editingUser, roles]);

  if (!isOpen) return null;

  // Determine if password field should be shown
  const shouldShowPasswordField = () => {
    if (!editingUser) return true;
    if (isEditingOwnProfile) return true;
    if (isSuperAdmin) return true;
    if (showPasswordField) return true;
    return false;
  };

  const isPasswordFieldShown = shouldShowPasswordField();

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validate password if provided
    if (password) {
      const validation = validatePassword(password);
      if (!validation.valid) {
        setPasswordError(validation.message);
        return;
      }
    }
    
    const userData = {
      name,
      username,
      roleId,
      status: isSuperAdmin ? status : (editingUser?.status || 'approved')
    };
    
    if (password) {
      userData.password = password;
    }
    
    onSave(userData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gradient-to-br from-gray-900 to-black border border-yellow-600/30 rounded-lg w-full max-w-md mx-4">
        <div className="px-6 py-4 border-b border-yellow-600/30">
          <h2 className="text-xl font-bold text-white">
            {editingUser ? 'Edit User' : 'Add New User'}
          </h2>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4 space-y-4">
            {/* Name Field */}
            <div className="space-y-2">
              <label htmlFor="name" className="block text-sm font-medium text-gray-300">
                Full Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                required
                disabled={editingUser && !isSuperAdmin && !isEditingOwnProfile}
              />
            </div>

            {/* Username Field */}
            <div className="space-y-2">
              <label htmlFor="username" className="block text-sm font-medium text-gray-300">
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                required
                disabled={editingUser && !isSuperAdmin && !isEditingOwnProfile}
              />
            </div>

            {/* Password Field - Conditionally shown */}
            {isPasswordFieldShown && (
              <div className="space-y-2">
                <label htmlFor="password" className="block text-sm font-medium text-gray-300">
                  {editingUser ? 'New Password (leave blank to keep current)' : 'Password'}
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    const validation = validatePassword(e.target.value);
                    setPasswordError(validation.message);
                  }}
                  className="w-full px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                  required={!editingUser}
                  minLength={6}
                  placeholder={editingUser ? "Enter new password or leave blank" : "Enter password"}
                />
                {passwordError && (
                  <p className="text-xs text-red-500 mt-1">{passwordError}</p>
                )}
                {editingUser && isSuperAdmin && !isEditingOwnProfile && (
                  <p className="text-xs text-yellow-500 mt-1">
                    Super Admin can reset user passwords
                  </p>
                )}
              </div>
            )}

            {/* Toggle button for non-Super Admin to show password field for self */}
            {editingUser && !isSuperAdmin && isEditingOwnProfile && !showPasswordField && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordField(true)}
                  className="w-full px-3 py-2 bg-blue-900/30 hover:bg-blue-900/50 text-blue-400 border border-blue-600/30 rounded-md text-sm transition-colors"
                >
                  Change Password
                </button>
              </div>
            )}

            {/* Role Field */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-300">
                Role
              </label>
              <SimpleSelect
                value={roleId}
                onChange={setRoleId}
                disabled={!isSuperAdmin && editingUser}
                placeholder="Select a role"
                options={roles
                  .filter(role => role.id !== 'guest')
                  .map(role => ({
                    value: role.id,
                    label: role.name,
                    className: role.id === 'superadmin' ? 'text-red-300' : ''
                  }))}
              />
              {editingUser && !isSuperAdmin && (
                <p className="text-xs text-yellow-500 mt-1">
                  Role changes require Super Admin permission
                </p>
              )}
            </div>

            {/* Account Status Field (Super Admin only) */}
            {isSuperAdmin && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-300">
                  Account Status
                </label>
                <SimpleSelect
                  value={status}
                  onChange={setStatus}
                  placeholder="Select status"
                  options={[
                    { value: 'approved', label: 'Approved (Can login to system)' },
                    { value: 'pending', label: 'Pending Approval (Blocked from login)' },
                    { value: 'rejected', label: 'Rejected (Blocked from login)' }
                  ]}
                />
                <p className="text-xs text-gray-400">
                  Accounts marked as Pending or Rejected cannot log in to the system.
                </p>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-yellow-600/30 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-300 border border-gray-700 rounded-md hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-gradient-to-r from-yellow-600 to-yellow-700 text-black font-bold rounded-md hover:from-yellow-700 hover:to-yellow-800 transition-all"
            >
              {editingUser ? 'Update User' : 'Add User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserDialog;