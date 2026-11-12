import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PlusCircle, Calendar, DollarSign, ShieldCheck, AlertCircle, Layers, CheckCircle, Clock } from 'lucide-react';
import { getTodayDate, getPayinGroupSummary } from '@/lib/utils';
import { isSuperAdmin } from '@/lib/permissions';

const AddAmountDialog = ({ isOpen, onClose, onSave, payin, allPayins = [], currentUser }) => {
  const isSuper = isSuperAdmin(currentUser);
  const today = getTodayDate();
  const groupSummary = payin ? getPayinGroupSummary(payin, allPayins) : { count: 1, totalAmount: 0, related: [] };

  const [formData, setFormData] = useState({
    amount: '',
    date: today,
    isEncoded: false,
    encodedDate: '',
    encodedAmount: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      setFormData({
        amount: '',
        date: getTodayDate(),
        isEncoded: false,
        encodedDate: '',
        encodedAmount: ''
      });
      setErrors({});
    }
  }, [isOpen, payin]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    }

    if (formData.isEncoded) {
      if (!formData.encodedDate) {
        newErrors.encodedDate = 'Encoded date is required when marked as encoded';
      }

      if (!formData.encodedAmount || String(formData.encodedAmount).trim() === '') {
        newErrors.encodedAmount = 'Encoded amount is required';
      } else {
        const amount = parseFloat(formData.amount) || 0;
        const encodedAmount = parseFloat(formData.encodedAmount) || 0;

        if (encodedAmount <= 0) {
          newErrors.encodedAmount = 'Encoded amount must be greater than 0';
        } else if (encodedAmount > amount) {
          newErrors.encodedAmount = 'Encoded amount cannot be greater than the added amount';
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
      amount: formData.amount,
      date: formData.date || today,
      isEncoded: formData.isEncoded,
      encodedDate: formData.isEncoded ? (formData.encodedDate || formData.date || today) : '',
      encodedAmount: formData.isEncoded ? (formData.encodedAmount || formData.amount) : ''
    };

    onSave(submitData);
  };

  const handleAmountChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, amount: value });

    if (formData.encodedAmount && parseFloat(formData.encodedAmount) > parseFloat(value || 0)) {
      setErrors({
        ...errors,
        encodedAmount: 'Encoded amount cannot be greater than the added amount'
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
          encodedAmount: 'Encoded amount cannot be greater than the added amount'
        });
      }
    }
  };

  const handleIsEncodedChange = (checked) => {
    const newFormData = {
      ...formData,
      isEncoded: checked,
      encodedDate: checked ? (formData.encodedDate || formData.date || today) : '',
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

  if (!payin) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-br from-gray-800 to-gray-900 border border-emerald-500/30 text-white max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-emerald-400 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <PlusCircle className="w-6 h-6 text-emerald-400" />
              Add Amount
            </span>
            {isSuper && (
              <span className="flex items-center gap-1 text-xs font-normal px-2.5 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 text-red-400" /> Super Admin
              </span>
            )}
          </DialogTitle>
          <p className="text-xs text-gray-400">
            Create an additional payment entry with the same client details.
          </p>
        </DialogHeader>

        {/* Note when adding amount */}
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200/90 leading-relaxed">
            <strong>Paalala / Note:</strong> Once saved, this added amount cannot be edited by normal users. If you need any corrections, please contact the <strong>Super Admin</strong>.
          </div>
        </div>

        {/* Locked Details Summary Card */}
        <div className="bg-gray-900/80 border border-emerald-600/20 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-400 border-b border-gray-800 pb-1.5">
            <span className="flex items-center gap-1.5 font-medium text-emerald-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Retained Client Details (Same Data)
            </span>
            <span className="text-[11px] bg-emerald-500/10 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/20">
              Auto-filled
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm pt-0.5">
            <div>
              <span className="text-gray-400 text-xs block">Client Name</span>
              <span className="font-semibold text-white">{payin.name}</span>
            </div>
            <div>
              <span className="text-gray-400 text-xs block">Affiliate</span>
              <span className="text-gray-200">{payin.referror || 'None'}</span>
            </div>
            <div>
              <span className="text-gray-400 text-xs block">Mentor</span>
              <span className="text-gray-200">{payin.mentor || 'None'}</span>
            </div>
            <div>
              <span className="text-gray-400 text-xs block">Total Recorded So Far</span>
              <span className="text-yellow-400 font-bold">
                ₱{groupSummary.totalAmount > 0 ? groupSummary.totalAmount.toLocaleString() : (parseFloat(payin.amount) || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Existing Payments List with dates and amounts */}
          {groupSummary.related.length > 0 && (
            <div className="border-t border-gray-800 pt-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-purple-300 mb-2">
                <span className="flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-purple-400" />
                  Existing Payments ({groupSummary.related.length})
                </span>
                <span className="text-gray-400 text-[11px]">
                  Total: <strong className="text-yellow-400">₱{groupSummary.totalAmount.toLocaleString()}</strong>
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {groupSummary.related.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-center justify-between p-2 bg-gray-950/60 rounded-lg border border-gray-800 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-gray-500 font-semibold">#{idx + 1}</span>
                      <span className="font-bold text-yellow-400">₱{parseFloat(item.amount || 0).toLocaleString()}</span>
                      <span className="text-gray-400 text-[11px] flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-purple-400 inline" />
                        {item.date}
                      </span>
                    </div>
                    <div>
                      {item.isEncoded ? (
                        <span className="text-green-400 text-[11px] flex items-center gap-0.5">
                          <CheckCircle className="w-3 h-3 inline" /> Encoded
                        </span>
                      ) : (
                        <span className="text-amber-400 text-[11px] flex items-center gap-0.5">
                          <Clock className="w-3 h-3 inline" /> Pending
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* New Amount Field */}
          <div>
            <Label className="text-gray-300 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              Amount to Add (₱) *
            </Label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Enter amount to add"
              value={formData.amount}
              onChange={handleAmountChange}
              autoFocus
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${
                errors.amount ? 'border-red-500' : 'border-emerald-500/40'
              } rounded-lg text-white font-semibold text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500`}
              required
            />
            {errors.amount && (
              <p className="mt-1 text-sm text-red-400">{errors.amount}</p>
            )}
          </div>

          {/* Date Field */}
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-gray-300 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Date *
              </Label>
              <span className="text-[11px] text-gray-400">
                {isSuper ? 'Super Admin (Editable)' : 'Default: Today (Locked)'}
              </span>
            </div>
            <input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              disabled={!isSuper}
              readOnly={!isSuper}
              className={`w-full mt-1 px-3 py-2 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                !isSuper 
                  ? 'bg-gray-800/80 border border-gray-700 text-gray-300 cursor-not-allowed select-none opacity-80' 
                  : 'bg-gray-900 border border-emerald-500/40'
              }`}
              required
            />
            {!isSuper ? (
              <p className="text-[11px] text-gray-500 mt-1">
                Transaction date is locked to today's date for record consistency.
              </p>
            ) : (
              <p className="text-[11px] text-emerald-400 mt-1">
                Super Admin: You can freely specify or backdate this amount.
              </p>
            )}
          </div>

          {/* Is Encoded Checkbox */}
          <div className="flex items-center space-x-2 py-1">
            <Checkbox
              id="addAmountIsEncoded"
              checked={formData.isEncoded}
              onCheckedChange={handleIsEncodedChange}
            />
            <Label htmlFor="addAmountIsEncoded" className="text-white cursor-pointer select-none">
              Is Encoded?
            </Label>
          </div>

          {/* Encoded Details Section */}
          {formData.isEncoded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="overflow-hidden space-y-4 border-t border-emerald-600/30 pt-3"
            >
              <div>
                <Label className="text-emerald-400">Encoded Date *</Label>
                <input
                  type="date"
                  value={formData.encodedDate}
                  onChange={(e) => setFormData({ ...formData, encodedDate: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${
                    errors.encodedDate ? 'border-red-500' : 'border-emerald-600/30'
                  } rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                  required
                />
                {errors.encodedDate && (
                  <p className="mt-1 text-sm text-red-400">{errors.encodedDate}</p>
                )}
              </div>

              <div>
                <Label className="text-emerald-400">Encoded Amount (₱) *</Label>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-gray-400">Added amount:</span>
                  <span className="text-xs font-medium text-emerald-400">₱{formData.amount || '0.00'}</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.encodedAmount}
                  onChange={handleEncodedAmountChange}
                  placeholder="Enter encoded amount"
                  className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${
                    errors.encodedAmount ? 'border-red-500' : 'border-emerald-600/30'
                  } rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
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
            </motion.div>
          )}

          <div className="flex gap-3 pt-3">
            <Button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-700 hover:bg-gray-600 text-white"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white font-bold"
            >
              Save Amount
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddAmountDialog;
