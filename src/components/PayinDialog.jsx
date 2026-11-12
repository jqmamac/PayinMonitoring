import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertCircle, PlusCircle, Lock, ShieldCheck } from 'lucide-react';
import { getTodayDate } from '@/lib/utils';
import { isSuperAdmin } from '@/lib/permissions';

const PayinDialog = ({ 
  isOpen, 
  onClose, 
  onSave, 
  editingPayin, 
  referrorsList = [], 
  mentorsList = [],
  onOpenAddAmount,
  currentUser
}) => {
  const isSuper = isSuperAdmin(currentUser);
  const isLocked = Boolean(editingPayin) && !isSuper;
  const isDateLocked = !isSuper; // Only Super Admin can edit dates

  const today = getTodayDate();

  const [formData, setFormData] = useState({
    name: '',
    amount: '',
    referror: '',
    mentor: '',
    date: today,
    isEncoded: false,
    encodedDate: '',
    encodedAmount: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (editingPayin) {
      const encodedAmount = editingPayin.isEncoded && !editingPayin.encodedAmount 
        ? editingPayin.amount 
        : (editingPayin.encodedAmount || '');
      
      setFormData({
        ...editingPayin,
        isEncoded: editingPayin.isEncoded || false,
        encodedDate: editingPayin.encodedDate || '',
        encodedAmount: encodedAmount
      });
    } else {
      setFormData({
        name: '',
        amount: '',
        referror: '',
        mentor: '',
        date: getTodayDate(),
        isEncoded: false,
        encodedDate: '',
        encodedAmount: ''
      });
    }
    setErrors({});
  }, [editingPayin, isOpen]);

  const validateForm = () => {
    const newErrors = {};
    
    // Validate amount
    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    }
    
    // Validate encoded fields if isEncoded is checked
    if (formData.isEncoded) {
      if (!formData.encodedDate) {
        newErrors.encodedDate = 'Encoded date is required when marking as encoded';
      }
      
      if (!formData.encodedAmount || String(formData.encodedAmount).trim() === '') {
        newErrors.encodedAmount = 'Encoded amount is required';
      } else {
        const amount = parseFloat(formData.amount) || 0;
        const encodedAmount = parseFloat(formData.encodedAmount) || 0;
        
        if (encodedAmount <= 0) {
          newErrors.encodedAmount = 'Encoded amount must be greater than 0';
        } else if (encodedAmount > amount) {
          newErrors.encodedAmount = 'Encoded amount cannot be greater than the payin amount';
        }
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    const submitData = {
      ...formData,
      encodedAmount: formData.isEncoded 
        ? (formData.encodedAmount || formData.amount)
        : ''
    };
    
    onSave(submitData);
  };

  const handleAmountChange = (e) => {
    if (isLocked) return; // Non-superadmin cannot edit amount on existing payin
    const value = e.target.value;
    setFormData({ ...formData, amount: value });
    
    if (formData.encodedAmount && parseFloat(formData.encodedAmount) > parseFloat(value || 0)) {
      setErrors({
        ...errors,
        encodedAmount: 'Encoded amount cannot be greater than the payin amount'
      });
    } else if (errors.encodedAmount?.includes('cannot be greater')) {
      const newErrors = { ...errors };
      delete newErrors.encodedAmount;
      setErrors(newErrors);
    }
  };

  const handleEncodedAmountChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, encodedAmount: value });
    
    if (errors.encodedAmount) {
      const newErrors = { ...errors };
      delete newErrors.encodedAmount;
      setErrors(newErrors);
    }
    
    if (value.trim() !== '') {
      const amount = parseFloat(formData.amount) || 0;
      const encodedAmount = parseFloat(value) || 0;
      
      if (encodedAmount <= 0) {
        setErrors({
          ...errors,
          encodedAmount: 'Encoded amount must be greater than 0'
        });
      } else if (encodedAmount > amount) {
        setErrors({
          ...errors,
          encodedAmount: 'Encoded amount cannot be greater than the payin amount'
        });
      }
    }
  };

  const handleIsEncodedChange = (checked) => {
    const newFormData = { 
      ...formData, 
      isEncoded: checked,
      encodedDate: checked ? (formData.encodedDate || getTodayDate()) : '',
      encodedAmount: checked ? (formData.encodedAmount || formData.amount) : ''
    };
    
    setFormData(newFormData);
    
    if (!checked) {
      const newErrors = { ...errors };
      delete newErrors.encodedAmount;
      delete newErrors.encodedDate;
      setErrors(newErrors);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-br from-gray-800 to-gray-900 border border-yellow-600/30 text-white max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-yellow-400 flex items-center justify-between">
            <span>{editingPayin ? 'Edit Payin' : 'Add New Payin'}</span>
            {editingPayin && (
              isSuper ? (
                <span className="flex items-center gap-1 text-xs font-normal px-2.5 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5 text-red-400" /> Super Admin
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-normal px-2.5 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/30 rounded-full">
                  <Lock className="w-3.5 h-3.5" /> Details Locked
                </span>
              )
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Note when adding new payin */}
        {!editingPayin && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-200/90 leading-relaxed">
              <strong>Paalala / Note:</strong> Once saved, this payin cannot be edited by normal users. If you need any corrections, please contact the <strong>Super Admin</strong>.
            </div>
          </div>
        )}

        {/* Informational banner when editing */}
        {editingPayin && (
          <div className={`p-3 rounded-lg space-y-2.5 border ${
            isSuper 
              ? 'bg-red-500/10 border-red-500/30' 
              : 'bg-yellow-500/10 border-yellow-500/30'
          }`}>
            <div className="flex items-start gap-2 text-xs">
              {isSuper ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span className="text-red-200">
                    <strong>Super Admin Access:</strong> You can edit any details, amount, and date directly, or use Add Amount below.
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                  <span className="text-yellow-200">
                    <strong>Payin details and amount are locked.</strong> Only Super Admin can edit these fields. To record an additional payment for this client, click the button below.
                  </span>
                </>
              )}
            </div>
            <Button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenAddAmount) {
                  onOpenAddAmount(editingPayin);
                }
              }}
              className="w-full bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-2 text-sm shadow-md transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              Add Amount for {editingPayin.name}
            </Button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Name *</Label>
              {isLocked && <span className="text-[11px] text-gray-500">Locked (Super Admin only)</span>}
            </div>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={isLocked}
              readOnly={isLocked}
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                isLocked ? 'bg-gray-800/80 border-gray-700 text-gray-300 cursor-not-allowed select-none opacity-80' : ''
              }`}
              required
            />
          </div>
          
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Amount (₱) *</Label>
              {isLocked ? (
                <span className="text-[11px] text-yellow-400/80 font-medium">Locked (Super Admin only)</span>
              ) : (
                isSuper && editingPayin && (
                  <span className="text-[11px] text-emerald-400 font-medium">Editable by Super Admin</span>
                )
              )}
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.amount}
              onChange={handleAmountChange}
              disabled={isLocked}
              readOnly={isLocked}
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${
                errors.amount ? 'border-red-500' : 'border-yellow-600/30'
              } rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                isLocked ? 'bg-gray-800/80 border-gray-700 text-yellow-400 font-semibold cursor-not-allowed select-none opacity-90' : ''
              }`}
              required
            />
            {errors.amount && (
              <p className="mt-1 text-sm text-red-400">{errors.amount}</p>
            )}
            {isLocked && (
              <p className="text-[11px] text-gray-500 mt-1">
                Amount cannot be edited directly. Use "Add Amount" to record more payments.
              </p>
            )}
          </div>
          
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Affiliate *</Label>
              {isLocked && <span className="text-[11px] text-gray-500">Locked (Super Admin only)</span>}
            </div>
            <select
              value={formData.referror}
              onChange={(e) => setFormData({ ...formData, referror: e.target.value })}
              disabled={isLocked}
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                isLocked ? 'bg-gray-800/80 border-gray-700 text-gray-300 cursor-not-allowed select-none opacity-80' : ''
              }`}
              required
            >
              <option value="">Select Affiliate</option>
              {referrorsList
                .slice()
                .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }))
                .map((ref) => (
                  <option key={ref.id} value={ref.name}>{ref.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Mentor *</Label>
              {isLocked && <span className="text-[11px] text-gray-500">Locked (Super Admin only)</span>}
            </div>
            <select
              value={formData.mentor}
              onChange={(e) => setFormData({ ...formData, mentor: e.target.value })}
              disabled={isLocked}
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                isLocked ? 'bg-gray-800/80 border-gray-700 text-gray-300 cursor-not-allowed select-none opacity-80' : ''
              }`}
              required
            >
              <option value="">Select Mentor</option>
              {mentorsList
                .slice()
                .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }))
                .map((mentor) => (
                  <option key={mentor.id} value={mentor.name}>{mentor.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Date *</Label>
              <span className="text-[11px] text-gray-400">
                {isDateLocked ? 'Default: Today (Locked)' : 'Super Admin (Editable)'}
              </span>
            </div>
            <input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              disabled={isDateLocked}
              readOnly={isDateLocked}
              className={`w-full mt-1 px-3 py-2 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                isDateLocked 
                  ? 'bg-gray-800/80 border border-gray-700 text-gray-300 cursor-not-allowed select-none opacity-80' 
                  : 'bg-gray-900 border border-yellow-600/30'
              }`}
              required
            />
            {isDateLocked ? (
              <p className="text-[11px] text-gray-500 mt-1">
                Date is automatically set to today and locked (Super Admin can edit).
              </p>
            ) : (
              <p className="text-[11px] text-emerald-400 mt-1">
                Super Admin: You can freely adjust the date.
              </p>
            )}
          </div>

          <div className="flex items-center space-x-2 py-2">
            <Checkbox 
              id="isEncoded" 
              checked={formData.isEncoded}
              onCheckedChange={handleIsEncodedChange}
            />
            <Label htmlFor="isEncoded" className="text-white cursor-pointer select-none">
              Is Encoded? {isLocked && '(Update Status)'}
            </Label>
          </div>

          {formData.isEncoded && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="overflow-hidden space-y-4 border-t border-yellow-600/30 pt-4"
            >
              <div>
                <Label className="text-yellow-400">Encoded Date *</Label>
                <input
                  type="date"
                  value={formData.encodedDate}
                  onChange={(e) => setFormData({ ...formData, encodedDate: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${errors.encodedDate ? 'border-red-500' : 'border-yellow-600/30'} rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500`}
                  required
                />
                {errors.encodedDate && (
                  <p className="mt-1 text-sm text-red-400">{errors.encodedDate}</p>
                )}
              </div>
              
              <div>
                <Label className="text-yellow-400">Encoded Amount (₱) *</Label>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-gray-400">Payin amount:</span>
                  <span className="text-xs font-medium text-yellow-400">₱{formData.amount || '0.00'}</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.encodedAmount}
                  onChange={handleEncodedAmountChange}
                  placeholder="Enter encoded amount"
                  className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${errors.encodedAmount ? 'border-red-500' : 'border-yellow-600/30'} rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500`}
                  required={formData.isEncoded}
                />
                {errors.encodedAmount ? (
                  <p className="mt-1 text-sm text-red-400">{errors.encodedAmount}</p>
                ) : (
                  <p className="mt-1 text-xs text-gray-500">
                    Must be ≤ ₱{formData.amount || '0.00'}
                  </p>
                )}
              </div>
              
              {formData.encodedAmount && formData.amount && 
               parseFloat(formData.encodedAmount) < parseFloat(formData.amount) && (
                <div className="p-3 bg-yellow-900/20 border border-yellow-600/30 rounded-lg">
                  <p className="text-sm text-yellow-400 font-medium">Partial Encoding</p>
                  <p className="text-xs text-gray-400 mt-1">
                    The remaining ₱{(parseFloat(formData.amount) - parseFloat(formData.encodedAmount)).toFixed(2)} 
                    will be counted as on-hand amount.
                  </p>
                </div>
              )}
            </motion.div>
          )}
          
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-700 hover:bg-gray-600 text-white"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold"
            >
              {editingPayin ? (isSuper ? 'Save Changes' : 'Update Encoding') : 'Add Payin'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PayinDialog;
