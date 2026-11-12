import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CheckCircle2, Calendar, DollarSign, User } from 'lucide-react';
import { getTodayDate } from '@/lib/utils';

const EncodeDialog = ({ isOpen, onClose, onSave, payin }) => {
  const today = getTodayDate();

  const [encodedDate, setEncodedDate] = useState(today);
  const [encodedAmount, setEncodedAmount] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && payin) {
      setEncodedDate(today);
      setEncodedAmount(payin.amount || '');
      setError('');
    }
  }, [isOpen, payin]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!encodedDate) {
      setError('Encoded date is required');
      return;
    }

    const payinAmt = parseFloat(payin.amount) || 0;
    const encAmt = parseFloat(encodedAmount) || 0;

    if (!encodedAmount || encAmt <= 0) {
      setError('Encoded amount must be greater than 0');
      return;
    }

    if (encAmt > payinAmt) {
      setError(`Encoded amount cannot be greater than the payin amount (₱${payin.amount})`);
      return;
    }

    onSave({
      id: payin.id,
      originalPayin: payin,
      encodedDate,
      encodedAmount: String(encodedAmount)
    });
  };

  const handleAmountChange = (e) => {
    const val = e.target.value;
    setEncodedAmount(val);

    const payinAmt = parseFloat(payin?.amount || 0);
    const encAmt = parseFloat(val || 0);

    if (encAmt > payinAmt) {
      setError(`Encoded amount cannot be greater than ₱${payin?.amount}`);
    } else {
      setError('');
    }
  };

  if (!payin) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-br from-gray-800 to-gray-900 border border-green-500/30 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-green-400 flex items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-green-400" />
            Mark as Encoded
          </DialogTitle>
          <p className="text-xs text-gray-400">
            Set the official encoded date and amount for this transaction.
          </p>
        </DialogHeader>

        {/* Read-only payin summary */}
        <div className="bg-gray-900/80 border border-gray-700/60 rounded-xl p-3.5 space-y-2 text-sm">
          <div className="flex justify-between items-center text-xs text-gray-400 border-b border-gray-800 pb-1.5">
            <span className="flex items-center gap-1.5 font-medium text-white">
              <User className="w-3.5 h-3.5 text-yellow-400" />
              Payin Information
            </span>
            <span className="text-yellow-400 font-semibold">
              ₱{payin.amount}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-gray-400 block">Client</span>
              <span className="font-semibold text-white">{payin.name}</span>
            </div>
            <div>
              <span className="text-gray-400 block">Original Date</span>
              <span className="text-gray-300">{payin.date}</span>
            </div>
            <div>
              <span className="text-gray-400 block">Affiliate</span>
              <span className="text-gray-300">{payin.referror || 'None'}</span>
            </div>
            <div>
              <span className="text-gray-400 block">Mentor</span>
              <span className="text-gray-300">{payin.mentor || 'None'}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div>
            <Label className="text-green-400 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              Encoded Date *
            </Label>
            <input
              type="date"
              value={encodedDate}
              onChange={(e) => setEncodedDate(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-gray-900 border border-green-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
              required
            />
          </div>

          <div>
            <Label className="text-green-400 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" />
              Encoded Amount (₱) *
            </Label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={encodedAmount}
              onChange={handleAmountChange}
              className={`w-full mt-1 px-3 py-2 bg-gray-900 border ${
                error ? 'border-red-500' : 'border-green-600/30'
              } rounded-lg text-white font-semibold text-lg focus:outline-none focus:ring-2 focus:ring-green-500`}
              required
            />
            {error ? (
              <p className="mt-1 text-sm text-red-400">{error}</p>
            ) : (
              <p className="mt-1 text-xs text-gray-500">
                Must be ≤ ₱{payin.amount} (defaults to full payin amount)
              </p>
            )}
          </div>

          {encodedAmount && payin.amount && parseFloat(encodedAmount) < parseFloat(payin.amount) && (
            <div className="p-3 bg-yellow-900/20 border border-yellow-600/30 rounded-lg text-xs">
              <span className="text-yellow-400 font-semibold block">Partial Encoding</span>
              <span className="text-gray-400">
                Remaining ₱{(parseFloat(payin.amount) - parseFloat(encodedAmount)).toFixed(2)} will be counted as cash on-hand.
              </span>
            </div>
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
              className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold"
            >
              Confirm & Encode
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EncodeDialog;

