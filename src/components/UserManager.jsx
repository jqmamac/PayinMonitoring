// src/components/UserManager.jsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Edit2, Trash2, UserCheck, CheckCircle2, 
  XCircle, Clock, Check, X, ShieldAlert, RotateCcw 
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import UserDialog from '@/components/UserDialog';
import { 
  hasPermission, 
  isSuperAdmin, 
  canEditUser, 
  canDeleteUser, 
  PERMISSIONS 
} from '@/lib/permissions';
import { ref, push, set, remove, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import { auditHelpers } from '@/lib/audit';

const UserManager = ({ currentUser, roles }) => {
  const [users, setUsers] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'pending', 'approved', 'rejected'
  const { toast } = useToast();

  // Check if user is editing their own profile
  const isEditingOwnProfile = editingUser && editingUser.id === currentUser.id;

  useEffect(() => {
    const usersRef = ref(db, 'users');
    const unsubscribe = onValue(usersRef, (snapshot) => {
      const data = snapshot.val();
      setUsers(data ? Object.values(data) : []);
    });
    return () => unsubscribe();
  }, []);

  // Filter calculations
  const pendingUsers = users.filter(u => u.status === 'pending');
  const approvedUsers = users.filter(u => u.status === 'approved' || (!u.status && u.roleId));
  const rejectedUsers = users.filter(u => u.status === 'rejected');

  const filteredUsers = users.filter(user => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'pending') return user.status === 'pending';
    if (statusFilter === 'approved') return user.status === 'approved' || (!user.status && user.roleId);
    if (statusFilter === 'rejected') return user.status === 'rejected';
    return true;
  });

  const handleApproveUser = async (user) => {
    if (!isSuperAdmin(currentUser)) {
      toast({
        title: "Access Denied",
        description: "Only Super Admin can approve user registrations",
        variant: "destructive"
      });
      return;
    }

    try {
      const userRef = ref(db, `users/${user.id}`);
      const updatedUser = {
        ...user,
        status: 'approved',
        approvedAt: new Date().toISOString(),
        approvedBy: currentUser.name || currentUser.username
      };
      await set(userRef, updatedUser);

      // Log to audit trail
      await auditHelpers.logUserApproval(currentUser, user, 'approved');

      toast({
        title: "User Approved! 🎉",
        description: `Account for ${user.name} (@${user.username}) is now approved and can sign in.`,
      });
    } catch (error) {
      console.error('Approval error:', error);
      toast({
        title: "Error",
        description: "Failed to approve user",
        variant: "destructive"
      });
    }
  };

  const handleRejectUser = async (user) => {
    if (!isSuperAdmin(currentUser)) {
      toast({
        title: "Access Denied",
        description: "Only Super Admin can reject user registrations",
        variant: "destructive"
      });
      return;
    }

    try {
      const userRef = ref(db, `users/${user.id}`);
      const updatedUser = {
        ...user,
        status: 'rejected',
        rejectedAt: new Date().toISOString(),
        rejectedBy: currentUser.name || currentUser.username
      };
      await set(userRef, updatedUser);

      // Log to audit trail
      await auditHelpers.logUserApproval(currentUser, user, 'rejected');

      toast({
        title: "Registration Rejected",
        description: `Registration for ${user.name} (@${user.username}) was rejected.`,
        variant: "destructive"
      });
    } catch (error) {
      console.error('Reject error:', error);
      toast({
        title: "Error",
        description: "Failed to reject user",
        variant: "destructive"
      });
    }
  };

  const handleSave = async (userData) => {
    try {
      let action;
      let savedUser = null;
      
      if (editingUser) {
        // Check edit permission
        if (!canEditUser(currentUser, editingUser.id, roles)) {
          toast({
            title: "Access Denied",
            description: "You do not have permission to edit this user",
            variant: "destructive"
          });
          return;
        }
        
        // Non-Super Admin users cannot change roles
        if (!isSuperAdmin(currentUser) && userData.roleId !== editingUser.roleId) {
          toast({
            title: "Access Denied",
            description: "Only Super Admin can change user roles",
            variant: "destructive"
          });
          return;
        }
        
        // Non-Super Admin users cannot edit passwords for others
        if (!isSuperAdmin(currentUser) && userData.password && !isEditingOwnProfile) {
          toast({
            title: "Access Denied",
            description: "Only Super Admin can change passwords for other users",
            variant: "destructive"
          });
          return;
        }
        
        // If editing own profile and not Super Admin, preserve original role
        if (isEditingOwnProfile && !isSuperAdmin(currentUser)) {
          userData.roleId = editingUser.roleId;
        }
        
        action = 'updated';
        const userRef = ref(db, `users/${editingUser.id}`);
        
        // Prepare user object for saving
        savedUser = { ...editingUser };
        
        // Update fields that changed
        if (userData.name) savedUser.name = userData.name;
        if (userData.username) savedUser.username = userData.username;
        if (userData.roleId) savedUser.roleId = userData.roleId;
        if (userData.status) savedUser.status = userData.status;
        
        // Only update password if provided
        if (userData.password) {
          savedUser.password = userData.password;
        }
        
        await set(userRef, savedUser);
        
        // Log update to audit trail
        const auditUser = {
          ...editingUser,
          password: userData.password ? '[HIDDEN]' : undefined
        };
        await auditHelpers.logUserUpdate(currentUser, editingUser, auditUser);
        
      } else {
        // Adding new user - only users with USER_ADD permission can do this
        if (!hasPermission(currentUser, PERMISSIONS.USER_ADD, roles)) {
          toast({
            title: "Access Denied",
            description: "You do not have permission to add users",
            variant: "destructive"
          });
          return;
        }
        
        action = 'added';
        const newRef = push(ref(db, 'users'));
        const newId = newRef.key;
        savedUser = { 
          ...userData, 
          id: newId,
          status: userData.status || 'approved', // Admin-created users are approved by default
          password: userData.password
        };
        await set(newRef, savedUser);
        
        // Log creation to audit trail
        const auditUser = {
          ...savedUser,
          password: '[HIDDEN]'
        };
        await auditHelpers.logUserCreate(currentUser, auditUser);
      }

      setIsDialogOpen(false);
      setEditingUser(null);

      toast({
        title: "Success",
        description: `User ${action} successfully${userData.password ? ' with password update' : ''}`,
      });
    } catch (error) {
      console.error('Save user error:', error);
      toast({
        title: "Error",
        description: "Failed to save user",
        variant: "destructive"
      });
    }
  };

  const handleDelete = async (user) => {
    if (!canDeleteUser(currentUser, user.id, roles)) {
      toast({
        title: "Access Denied",
        description: "You do not have permission to delete this user",
        variant: "destructive"
      });
      return;
    }

    // Additional safety: Protect default Super Admin (id: '1')
    if (user.id === '1') {
      toast({
        title: "Error",
        description: "Cannot delete the default Super Admin",
        variant: "destructive"
      });
      return;
    }

    try {
      const userRef = ref(db, `users/${user.id}`);
      await remove(userRef);
      
      // Log deletion to audit trail
      await auditHelpers.logUserDelete(currentUser, user);
      
      toast({
        title: "Success",
        description: "User deleted successfully",
      });
    } catch (error) {
      console.error('Delete user error:', error);
      toast({
        title: "Error",
        description: "Failed to delete user",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 p-3 rounded-lg shadow-md shadow-indigo-500/20">
            <UserCheck className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-yellow-400 to-yellow-600 bg-clip-text text-transparent">
              {isSuperAdmin(currentUser) ? 'User Manager' : 'User Profiles'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-400">
              Manage accounts, roles, and registration approvals
            </p>
          </div>
        </div>
        {hasPermission(currentUser, PERMISSIONS.USER_ADD, roles) && (
          <button
            onClick={() => {
              setEditingUser(null);
              setIsDialogOpen(true);
            }}
            className="px-4 py-2.5 bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold rounded-lg shadow-lg hover:shadow-yellow-500/40 transition-all flex items-center justify-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-5 h-5" />
            Add User
          </button>
        )}
      </div>

      {/* Super Admin: Pending Registrations Banner */}
      {isSuperAdmin(currentUser) && pendingUsers.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-gradient-to-r from-yellow-950/60 via-yellow-900/40 to-yellow-950/60 border border-yellow-500/50 rounded-xl shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-yellow-500/20 border border-yellow-500/40 rounded-lg text-yellow-400">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-yellow-300 text-sm sm:text-base flex items-center gap-2">
                Pending Registration Requests
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-500 text-black">
                  {pendingUsers.length}
                </span>
              </h3>
              <p className="text-xs sm:text-sm text-gray-300">
                Mayroong <strong>{pendingUsers.length}</strong> user na naghihintay ng iyong approval bago makapasok sa system.
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('pending')}
            className="px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg text-xs sm:text-sm transition-all whitespace-nowrap shadow-md self-end sm:self-auto"
          >
            Review Requests ({pendingUsers.length})
          </button>
        </motion.div>
      )}

      {/* Informational note for non-Super Admin users */}
      {!isSuperAdmin(currentUser) && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-gradient-to-r from-blue-900/20 to-blue-800/10 border border-blue-600/30 rounded-lg p-4"
        >
          <p className="text-blue-300 text-sm">
            <strong>Note:</strong> {hasPermission(currentUser, PERMISSIONS.USER_EDIT, roles) 
              ? "You can edit all users, but only Super Admin can change roles and approve accounts." 
              : "You can only edit your own profile. Role changes and approvals require Super Admin permission."}
          </p>
        </motion.div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 pb-3">
        <button
          onClick={() => setStatusFilter('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
            statusFilter === 'all'
              ? 'bg-yellow-500 text-black font-bold shadow-md shadow-yellow-500/20'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          All Users ({users.length})
        </button>
        
        <button
          onClick={() => setStatusFilter('pending')}
          className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center gap-2 ${
            statusFilter === 'pending'
              ? 'bg-yellow-500 text-black font-bold shadow-md shadow-yellow-500/20'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          <span>Pending Approval</span>
          <span className={`px-1.5 py-0.2 rounded-full text-xs ${
            pendingUsers.length > 0 
              ? (statusFilter === 'pending' ? 'bg-black text-yellow-400 font-bold' : 'bg-yellow-500/30 text-yellow-300 font-bold') 
              : 'bg-gray-700 text-gray-300'
          }`}>
            {pendingUsers.length}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('approved')}
          className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
            statusFilter === 'approved'
              ? 'bg-yellow-500 text-black font-bold shadow-md shadow-yellow-500/20'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          Approved ({approvedUsers.length})
        </button>

        <button
          onClick={() => setStatusFilter('rejected')}
          className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
            statusFilter === 'rejected'
              ? 'bg-yellow-500 text-black font-bold shadow-md shadow-yellow-500/20'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          Rejected ({rejectedUsers.length})
        </button>
      </div>

      {/* Empty State */}
      {filteredUsers.length === 0 && (
        <div className="text-center py-12 bg-gray-900/40 border border-gray-800 rounded-xl">
          <UserCheck className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-300">No users found</h3>
          <p className="text-sm text-gray-500 mt-1">
            {statusFilter === 'pending'
              ? 'Walang pending account registration requests sa kasalukuyan.'
              : `Walang accounts sa kategoryang ito (${statusFilter}).`}
          </p>
        </div>
      )}

      {/* User Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.map((user, index) => {
          const userRole = roles.find(r => r.id === user.roleId)?.name || 'User';
          const isCurrentUser = user.id === currentUser.id;
          const showEditButton = canEditUser(currentUser, user.id, roles);
          const showDeleteButton = canDeleteUser(currentUser, user.id, roles);
          
          const isPending = user.status === 'pending';
          const isRejected = user.status === 'rejected';
          const isApproved = user.status === 'approved' || (!user.status && user.roleId);

          return (
            <motion.div
              key={user.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className={`bg-gradient-to-br from-gray-800 to-gray-900 border rounded-xl p-5 flex flex-col justify-between ${
                isPending
                  ? 'border-yellow-500/60 shadow-lg shadow-yellow-500/10'
                  : isCurrentUser 
                    ? 'border-yellow-500/40 shadow-lg shadow-yellow-500/10' 
                    : isRejected
                      ? 'border-red-600/30 opacity-80'
                      : 'border-yellow-600/20'
              }`}
            >
              <div>
                {/* Header of Card */}
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-lg ${
                    isPending
                      ? 'bg-yellow-500/20 text-yellow-400'
                      : isCurrentUser 
                        ? 'bg-yellow-900/30 text-yellow-400' 
                        : isRejected
                          ? 'bg-red-900/20 text-red-400'
                          : 'bg-indigo-900/30 text-indigo-400'
                  }`}>
                    {isPending ? (
                      <Clock className="w-6 h-6 animate-pulse" />
                    ) : (
                      <UserCheck className="w-6 h-6" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {showEditButton && (
                      <button
                        onClick={() => {
                          setEditingUser(user);
                          setIsDialogOpen(true);
                        }}
                        title="Edit User"
                        className={`p-2 rounded-md transition-colors ${
                          isCurrentUser
                            ? 'bg-yellow-900/30 hover:bg-yellow-900/50 text-yellow-400 border border-yellow-600/30'
                            : 'bg-blue-900/30 hover:bg-blue-900/50 text-blue-400 border border-blue-600/30'
                        }`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {showDeleteButton && user.id !== '1' && (
                      <button
                        onClick={() => handleDelete(user)}
                        title="Delete User"
                        className="p-2 bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-600/30 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Name & Status */}
                <div className="space-y-1 mb-3">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      {user.name}
                    </h3>
                    {isCurrentUser && (
                      <span className="text-xs bg-yellow-900/50 text-yellow-300 px-2 py-0.5 rounded-full">
                        You
                      </span>
                    )}
                    {user.roleId === 'superadmin' && !isCurrentUser && (
                      <span className="text-xs bg-red-900/50 text-red-300 px-2 py-0.5 rounded-full font-semibold">
                        Super Admin
                      </span>
                    )}
                  </div>
                  <p className="text-gray-400 text-xs sm:text-sm">@{user.username}</p>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {isPending && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                      <Clock className="w-3 h-3" /> Pending Approval
                    </span>
                  )}
                  {isApproved && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      <CheckCircle2 className="w-3 h-3" /> Approved
                    </span>
                  )}
                  {isRejected && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      <XCircle className="w-3 h-3" /> Rejected
                    </span>
                  )}

                  {user.createdAt && (
                    <span className="text-[11px] text-gray-500">
                      Joined: {new Date(user.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Actions & Role info */}
              <div className="pt-3 border-t border-gray-700/60 mt-3 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Assigned Role:</span>
                  <span className={`font-semibold ${user.roleId === 'superadmin' ? 'text-red-400' : 'text-yellow-400'}`}>
                    {userRole}
                  </span>
                </div>

                {/* Super Admin Approval Actions for Pending Users */}
                {isSuperAdmin(currentUser) && isPending && (
                  <div className="pt-2 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleApproveUser(user)}
                      className="px-3 py-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-900/30"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleRejectUser(user)}
                      className="px-3 py-2 bg-rose-950 hover:bg-rose-900 border border-rose-600/40 text-rose-300 font-semibold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {/* Super Admin Action for Rejected Users */}
                {isSuperAdmin(currentUser) && isRejected && (
                  <div className="pt-2">
                    <button
                      onClick={() => handleApproveUser(user)}
                      className="w-full px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-yellow-600/30 text-yellow-400 font-semibold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Re-approve User
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* User Dialog (Add / Edit) */}
      <UserDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingUser(null);
        }}
        onSave={handleSave}
        editingUser={editingUser}
        roles={roles}
        isSuperAdmin={isSuperAdmin(currentUser)}
        isEditingOwnProfile={isEditingOwnProfile}
      />
    </div>
  );
};

export default UserManager;