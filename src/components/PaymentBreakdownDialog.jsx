import React from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { 
  Layers, 
  Calendar, 
  DollarSign, 
  CheckCircle, 
  Clock, 
  PlusCircle, 
  ShieldCheck, 
  User, 
  Users, 
  Briefcase,
  AlertCircle,
  Edit2,
  Trash2
} from 'lucide-react';
import { getPayinGroupSummary } from '@/lib/utils';
import { hasPermission, PERMISSIONS, isSuperAdmin } from '@/lib/permissions';

const PaymentBreakdownDialog = ({
  isOpen,
  onClose,
  payin,
  allPayins = [],
  currentUser,
  roles,
  onOpenAddAmount,
  onOpenEncode,
  onEdit,
  onDelete
}) => {
  if (!payin) return null;

  const summary = getPayinGroupSummary(payin, allPayins);
  const { related, count, totalAmount, totalEncoded, totalOnHand } = summary;

  const isSuper = isSuperAdmin(currentUser);
  const canAdd = hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles) || isSuper;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-br from-gray-900 via-gray-850 to-gray-900 border border-purple-500/30 text-white max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <DialogTitle className="text-2xl font-bold text-purple-300 flex items-center gap-2">
              <Layers className="w-6 h-6 text-purple-400" />
              <span>Payment Breakdown & History</span>
            </DialogTitle>
            <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
              {count} {count === 1 ? 'Payment Entry' : 'Payment Entries'}
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Kumpletong listahan ng bawat payment amount at date para sa kliyente na ito.
          </p>
        </DialogHeader>

        {/* Client Metadata Header */}
        <div className="p-3.5 bg-gray-900/80 border border-purple-500/20 rounded-xl space-y-2">
          <div className="flex items-center justify-between border-b border-gray-800 pb-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-bold text-white">{payin.name}</span>
            </div>
            {payin.estate && (
              <span className="text-xs text-emerald-400 font-medium">Estate: {payin.estate}</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-gray-300">
              <Users className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
              <span className="text-gray-400">Affiliate:</span>
              <span className="font-medium text-white">{payin.referror || 'None'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-gray-300">
              <Briefcase className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="text-gray-400">Mentor:</span>
              <span className="font-medium text-white">{payin.mentor || 'None'}</span>
            </div>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3">
            <span className="text-xs text-yellow-300/80 block font-medium">Total Amount Collected</span>
            <span className="text-xl font-bold text-yellow-400">₱{totalAmount.toLocaleString()}</span>
            <span className="text-[11px] text-gray-400 block mt-0.5">{count} total payments</span>
          </div>
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3">
            <span className="text-xs text-green-300/80 block font-medium">Total Encoded</span>
            <span className="text-xl font-bold text-green-400">₱{totalEncoded.toLocaleString()}</span>
            <span className="text-[11px] text-gray-400 block mt-0.5">
              {related.filter(r => r.isEncoded).length} encoded
            </span>
          </div>
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            <span className="text-xs text-amber-300/80 block font-medium">Cash On-Hand (Pending)</span>
            <span className="text-xl font-bold text-amber-400">₱{totalOnHand.toLocaleString()}</span>
            <span className="text-[11px] text-gray-400 block mt-0.5">
              {related.filter(r => !r.isEncoded).length} pending
            </span>
          </div>
        </div>

        {/* Detailed Payments Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-purple-400" />
              <span>Payment Details ({count})</span>
            </h3>
            {canAdd && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  if (onOpenAddAmount) onOpenAddAmount(payin);
                }}
                className="h-8 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                <PlusCircle className="w-3.5 h-3.5 mr-1" />
                Add Amount
              </Button>
            )}
          </div>

          <div className="border border-gray-800 rounded-xl overflow-hidden bg-gray-900/50">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-800/80 text-gray-400 uppercase text-[10px] tracking-wider border-b border-gray-800">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {related.map((item, index) => {
                    const isInitial = index === 0 && !item.isAdditionalAmount;
                    const amountNum = parseFloat(item.amount || 0);

                    return (
                      <tr 
                        key={item.id || index} 
                        className={`hover:bg-gray-800/40 transition-colors ${
                          item.id === payin.id ? 'bg-purple-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-3 font-mono text-gray-400 font-semibold">
                          #{index + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 text-white font-medium">
                            <Calendar className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                            <span>{item.date || 'No Date'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-yellow-400 text-sm">
                            ₱{amountNum.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {item.isEncoded ? (
                            <div className="flex flex-col">
                              <span className="inline-flex items-center gap-1 text-green-400 font-medium">
                                <CheckCircle className="w-3.5 h-3.5" />
                                Encoded
                              </span>
                              <span className="text-[10px] text-gray-400">
                                {item.encodedDate ? `on ${item.encodedDate}` : ''} • ₱{(parseFloat(item.encodedAmount || item.amount) || 0).toLocaleString()}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-amber-400 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              Pending
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isInitial ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              Initial Payin
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              + Added Amount
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!item.isEncoded && onOpenEncode && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  onClose();
                                  onOpenEncode(item);
                                }}
                                className="h-7 text-[11px] px-2.5 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-300 border border-yellow-500/40"
                                title="Encode this payment"
                              >
                                Encode
                              </Button>
                            )}
                            {isSuper && onEdit && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  onClose();
                                  onEdit(item);
                                }}
                                className="h-7 w-7 p-0 bg-blue-900/30 hover:bg-blue-900/50 text-blue-400 border border-blue-600/30"
                                title="Edit this payment (Super Admin only)"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {isSuper && onDelete && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  onDelete(item.id);
                                  if (count <= 1) onClose();
                                }}
                                className="h-7 w-7 p-0 bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-600/30"
                                title="Delete this payment (Super Admin only)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Informational Policy Note */}
        <div className="p-3 bg-gray-900/60 border border-gray-800 rounded-lg flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Ang bawat dagdag na halaga ay naka-record nang hiwalay upang mapanatili ang kumpletong audit trail ng bawat transaksyon at petsa. Tanging ang <strong>Super Admin</strong> lamang ang may pahintulot magbago ng mga naunang na-save na detalye.
          </p>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-gray-800">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentBreakdownDialog;

