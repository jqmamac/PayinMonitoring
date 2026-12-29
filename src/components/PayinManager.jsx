import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Edit2, Trash2, Search, CheckCircle, XCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, PlusCircle, Layers, Calendar, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import PayinDialog from '@/components/PayinDialog';
import AddAmountDialog from '@/components/AddAmountDialog';
import EncodeDialog from '@/components/EncodeDialog';
import PaymentBreakdownDialog from '@/components/PaymentBreakdownDialog';
import { hasPermission, PERMISSIONS, isSuperAdmin } from '@/lib/permissions';
import { groupPayins } from '@/lib/utils';
import { ref, push, set, remove, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';

const SORT_OPTIONS = [
  { value: 'encoded-latest', label: 'Latest Encoded First' },
  { value: 'date-desc', label: 'Date: Newest First' },
  { value: 'date-asc', label: 'Date: Oldest First' },
  { value: 'amount-desc', label: 'Amount: High to Low' },
  { value: 'amount-asc', label: 'Amount: Low to High' },
  { value: 'name-asc', label: 'Name: A to Z' },
];

const PayinManager = ({ currentUser, roles }) => {
  const [payins, setPayins] = useState([]);
  const [referrors, setReferrors] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [filteredPayins, setFilteredPayins] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('encoded-latest');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPayin, setEditingPayin] = useState(null);
  const [isAddAmountOpen, setIsAddAmountOpen] = useState(false);
  const [selectedPayinForAddAmount, setSelectedPayinForAddAmount] = useState(null);
  const [isEncodeOpen, setIsEncodeOpen] = useState(false);
  const [selectedPayinForEncode, setSelectedPayinForEncode] = useState(null);
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [selectedPayinForBreakdown, setSelectedPayinForBreakdown] = useState(null);
  const [expandedRowIds, setExpandedRowIds] = useState(new Set());
  const { toast } = useToast();

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    // Listen for Payins
    const payinsRef = ref(db, 'payins');
    const unsubPayins = onValue(payinsRef, (snapshot) => {
      const data = snapshot.val();
      const loadedPayins = data ? Object.values(data) : [];
      setPayins(loadedPayins);
    });

    const referrorsRef = ref(db, 'referrors');
    const unsubReferrors = onValue(referrorsRef, (snapshot) => {
        const data = snapshot.val();
        setReferrors(data ? Object.values(data) : []);
        const loaded = data ? Object.values(data) : [];
        loaded.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
        setReferrors(loaded);
    });

    const mentorsRef = ref(db, 'mentors');
    const unsubMentors = onValue(mentorsRef, (snapshot) => {
        const data = snapshot.val();
        setMentors(data ? Object.values(data) : []);
        const loaded = data ? Object.values(data) : [];
        loaded.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
        setMentors(loaded);
    });

    return () => {
        unsubPayins();
        unsubReferrors();
        unsubMentors();
    };
  }, []);

  useEffect(() => {
    const filtered = filterPayins();
    setFilteredPayins(sortPayins(filtered, sortBy));
  }, [searchTerm, payins, sortBy]);

  // Calculate pagination when filteredPayins changes
  useEffect(() => {
    const total = Math.ceil(filteredPayins.length / itemsPerPage);
    setTotalPages(total);
    
    // If current page is greater than total pages after filtering, reset to page 1
    if (currentPage > total && total > 0) {
      setCurrentPage(1);
    }
  }, [filteredPayins, itemsPerPage]);

  const filterPayins = () => {
    const grouped = groupPayins(payins);
    if (!searchTerm) {
      return grouped;
    }
    const term = searchTerm.toLowerCase();
    return grouped.filter(group =>
      (group.name || '').toLowerCase().includes(term) ||
      (group.referror || '').toLowerCase().includes(term) ||
      (group.mentor || '').toLowerCase().includes(term)
    );
  };

  // Sort grouped payins according to the selected sort option
  const sortPayins = (list, sortBy) => {
    const sorted = [...list];
    switch (sortBy) {
      case 'encoded-latest':
        // Encoded groups first, most recently encoded at the top; pending ones at the bottom
        sorted.sort((a, b) => {
          const aKey = a.latestEncodedDate || '';
          const bKey = b.latestEncodedDate || '';
          if (aKey !== bKey) return bKey.localeCompare(aKey);
          return (b.latestDate || '').localeCompare(a.latestDate || '');
        });
        break;
      case 'date-desc':
        sorted.sort((a, b) => (b.latestDate || '').localeCompare(a.latestDate || ''));
        break;
      case 'date-asc':
        sorted.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        break;
      case 'amount-desc':
        sorted.sort((a, b) => (b.totalAmount || 0) - (a.totalAmount || 0));
        break;
      case 'amount-asc':
        sorted.sort((a, b) => (a.totalAmount || 0) - (b.totalAmount || 0));
        break;
      case 'name-asc':
        sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      default:
        break;
    }
    return sorted;
  };

  // Get current items for the page
  const getCurrentItems = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredPayins.slice(startIndex, endIndex);
  };

  // Handle page change
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Handle items per page change
  const handleItemsPerPageChange = (value) => {
    const newItemsPerPage = parseInt(value);
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1); // Reset to first page when changing items per page
    
    toast({
      title: "Display Updated",
      description: `Showing ${newItemsPerPage} items per page`,
    });
  };

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pageNumbers = [];
    const maxPagesToShow = 5;
    
    if (totalPages <= maxPagesToShow) {
      // Show all pages
      for (let i = 1; i <= totalPages; i++) {
        pageNumbers.push(i);
      }
    } else {
      // Show limited pages with ellipsis
      const startPage = Math.max(2, currentPage - 1);
      const endPage = Math.min(totalPages - 1, currentPage + 1);
      
      pageNumbers.push(1);
      
      if (startPage > 2) {
        pageNumbers.push('...');
      }
      
      for (let i = startPage; i <= endPage; i++) {
        pageNumbers.push(i);
      }
      
      if (endPage < totalPages - 1) {
        pageNumbers.push('...');
      }
      
      pageNumbers.push(totalPages);
    }
    
    return pageNumbers;
  };

  const handleSavePayin = async (payinData) => {
    try {
        let action;
        if (editingPayin) {
            if (!hasPermission(currentUser, PERMISSIONS.PAYIN_EDIT, roles)) return;
            action = 'updated';
            const payinRef = ref(db, `payins/${editingPayin.id}`);
            
            let safeUpdate;
            if (isSuperAdmin(currentUser)) {
                // Super Admin can edit all details, amount, and date
                safeUpdate = {
                    ...editingPayin,
                    ...payinData,
                    id: editingPayin.id
                };
            } else {
                // Regular users cannot edit core details (name, amount, referror, mentor, date)
                safeUpdate = {
                    ...editingPayin,
                    isEncoded: payinData.isEncoded || false,
                    encodedDate: payinData.isEncoded ? (payinData.encodedDate || '') : '',
                    encodedAmount: payinData.isEncoded ? (payinData.encodedAmount || '') : '',
                    id: editingPayin.id
                };
            }
            await set(payinRef, safeUpdate);
            
            logAudit({
                action: 'UPDATE',
                entity: 'Payin',
                entityId: editingPayin.id,
                details: `Updated payin: ${editingPayin.name}`,
                user: currentUser.name
            });
        } else {
            if (!hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles)) return;
            action = 'added';
            const newPayinRef = push(ref(db, 'payins'));
            const newId = newPayinRef.key;
            await set(newPayinRef, { ...payinData, id: newId });
            
            logAudit({
                action: 'CREATE',
                entity: 'Payin',
                entityId: newId,
                details: `Created payin: ${payinData.name}`,
                user: currentUser.name
            });
        }

        setIsDialogOpen(false);
        setEditingPayin(null);

        toast({
            title: "Success",
            description: `Payin ${action} successfully`,
        });
    } catch (error) {
        console.error(error);
        toast({
            title: "Error",
            description: "Failed to save payin",
            variant: "destructive"
        });
    }
  };

  const handleOpenAddAmount = (payin) => {
    if (!hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles)) {
      toast({
        title: "Access Denied",
        description: "You do not have permission to add payin amounts",
        variant: "destructive",
      });
      return;
    }
    setSelectedPayinForAddAmount(payin);
    setIsAddAmountOpen(true);
  };

  const handleSaveNewAmount = async (amountData) => {
    if (!hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles)) {
      toast({
        title: "Access Denied",
        description: "You do not have permission to add payin amounts",
        variant: "destructive",
      });
      return;
    }

    if (!selectedPayinForAddAmount) return;

    try {
      const newPayinRef = push(ref(db, 'payins'));
      const newId = newPayinRef.key;
      // Retain all original payin data ("the rest same data na"), overriding amount and date
      const { id: _, ...baseData } = selectedPayinForAddAmount;
      const rootPayinId = selectedPayinForAddAmount.rootPayinId || selectedPayinForAddAmount.relatedPayinId || selectedPayinForAddAmount.id;
      const record = {
        ...baseData,
        id: newId,
        amount: String(amountData.amount),
        date: amountData.date,
        isEncoded: amountData.isEncoded || false,
        encodedDate: amountData.isEncoded ? (amountData.encodedDate || amountData.date) : '',
        encodedAmount: amountData.isEncoded ? (amountData.encodedAmount || amountData.amount) : '',
        isAdditionalAmount: true,
        rootPayinId: rootPayinId,
        relatedPayinId: selectedPayinForAddAmount.id,
        createdAt: new Date().toISOString()
      };
      await set(newPayinRef, record);

      await logAudit({
        action: 'CREATE',
        entity: 'Payin',
        entityId: newId,
        details: `Added amount ₱${parseFloat(amountData.amount).toLocaleString()} for ${baseData.name}`,
        user: currentUser.name
      });

      setIsAddAmountOpen(false);
      setSelectedPayinForAddAmount(null);

      toast({
        title: "Success",
        description: `Added amount ₱${parseFloat(amountData.amount).toLocaleString()} for ${baseData.name} successfully`,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to add amount",
        variant: "destructive"
      });
    }
  };

  const handleOpenEncode = (payin) => {
    setSelectedPayinForEncode(payin);
    setIsEncodeOpen(true);
  };

  const handleOpenBreakdown = (payin) => {
    setSelectedPayinForBreakdown(payin);
    setIsBreakdownOpen(true);
  };

  const toggleRowExpand = (id) => {
    setExpandedRowIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSaveEncode = async (encodeData) => {
    try {
      const payinRef = ref(db, `payins/${encodeData.id}`);
      const updatedPayin = {
        ...encodeData.originalPayin,
        isEncoded: true,
        encodedDate: encodeData.encodedDate,
        encodedAmount: encodeData.encodedAmount
      };
      await set(payinRef, updatedPayin);

      await logAudit({
        action: 'UPDATE',
        entity: 'Payin',
        entityId: encodeData.id,
        details: `Encoded payin for ${encodeData.originalPayin.name} (₱${encodeData.encodedAmount})`,
        user: currentUser.name
      });

      setIsEncodeOpen(false);
      setSelectedPayinForEncode(null);

      toast({
        title: "Payin Encoded",
        description: `Successfully marked payin for ${encodeData.originalPayin.name} as Encoded`,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to encode payin",
        variant: "destructive"
      });
    }
  };

  const handleEdit = (payin) => {
    if (!isSuperAdmin(currentUser)) {
      toast({
        title: "Access Denied",
        description: "Only Super Admin can edit payin records",
        variant: "destructive",
      });
      return;
    }
    setEditingPayin(payin);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id) => {
    // Only Super Admin can delete payins
    if (!isSuperAdmin(currentUser)) {
      toast({
        title: "Access Denied",
        description: "Only Super Admin is allowed to delete payins",
        variant: "destructive",
      });
      return;
    }

    try {
        const payin = payins.find(p => p.id === id);
        const payinRef = ref(db, `payins/${id}`);
        await remove(payinRef);

        logAudit({
            action: 'DELETE',
            entity: 'Payin',
            entityId: id,
            details: `Deleted payin: ${payin?.name || 'Unknown'}`,
            user: currentUser.name
        });

        toast({
            title: "Success",
            description: "Payin deleted successfully",
        });
    } catch (error) {
        toast({
            title: "Error",
            description: "Failed to delete payin",
            variant: "destructive"
        });
    }
  };

  const logAudit = async (auditEntry) => {
    const auditRef = push(ref(db, 'audits'));
    await set(auditRef, {
      ...auditEntry,
      timestamp: new Date().toISOString(),
      id: auditRef.key
    });
  };

  // Helper function to get display amount
  const getDisplayAmount = (payin) => {
    if (payin.isEncoded && payin.encodedAmount) {
      return (
        <div className="flex flex-col">
          <span className="text-green-400 font-bold">₱{payin.encodedAmount}</span>
          {payin.encodedAmount !== payin.amount && (
            <span className="text-xs text-gray-500 line-through">₱{payin.amount}</span>
          )}
        </div>
      );
    }
    return <span className="text-yellow-400 font-bold">₱{payin.amount}</span>;
  };

  // Format date for better display
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-yellow-400 to-yellow-600 bg-clip-text text-transparent">
          Payin Management
        </h1>
        {hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles) && (
          <Button
            onClick={() => {
              setEditingPayin(null);
              setIsDialogOpen(true);
            }}
            className="bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 text-black font-bold shadow-lg hover:shadow-yellow-500/50 transition-all duration-300"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Payin
          </Button>
        )}
      </div>

      <div className="bg-gradient-to-br from-gray-800 to-gray-900 border border-yellow-600/20 rounded-xl p-6">
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, affiliate, or mentor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-gray-900 border border-yellow-600/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all"
            />
          </div>
        </div>

        {/* Pagination Controls - Top */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
          <div className="text-sm text-emerald-300">
            Showing <span className="font-bold text-amber-300">{getCurrentItems().length}</span> of{' '}
            <span className="font-bold text-amber-300">{filteredPayins.length}</span> clients
            {payins.length !== filteredPayins.length && (
              <span className="text-emerald-400/70 ml-1">({payins.length} total entries)</span>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-emerald-300 whitespace-nowrap">Sort:</label>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-emerald-900/50 border border-amber-400/30 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-emerald-300 whitespace-nowrap">Show:</label>
              <select
                value={itemsPerPage}
                onChange={(e) => handleItemsPerPageChange(e.target.value)}
                className="bg-emerald-900/50 border border-amber-400/30 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
              <span className="text-sm text-emerald-300">per page</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Name</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Amount</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Encoded Amount</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Affiliate</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Mentor</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Date</th>
                <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Status</th>
                {(hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles) || hasPermission(currentUser, PERMISSIONS.PAYIN_EDIT, roles) || hasPermission(currentUser, PERMISSIONS.PAYIN_DELETE, roles)) && (
                  <th className="text-left py-4 px-4 text-yellow-400 font-semibold">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {getCurrentItems().map((group, index) => {
                const payin = group.primaryPayin;
                const isExpanded = expandedRowIds.has(group.id);

                return (
                  <React.Fragment key={group.id}>
                    <motion.tr
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="border-b border-gray-800 hover:bg-gray-800/50 transition-all"
                    >
                      <td className="py-4 px-4 text-white font-medium">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{group.name}</span>
                            {group.isMultiple && (
                              <button
                                type="button"
                                onClick={() => handleOpenBreakdown(payin)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30 transition-all cursor-pointer shadow-sm"
                                title="Click to view all payments and dates"
                              >
                                <Layers className="w-3 h-3 text-purple-400" />
                                <span>{group.count} Payments</span>
                              </button>
                            )}
                            {group.isMultiple && (
                              <button
                                type="button"
                                onClick={() => toggleRowExpand(group.id)}
                                className="text-gray-400 hover:text-purple-300 p-0.5 rounded transition-colors"
                                title={isExpanded ? "Collapse payment list" : "Expand inline payment list"}
                              >
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-purple-400" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-col">
                          <span className="text-yellow-400 font-bold">₱{group.totalAmount.toLocaleString()}</span>
                          {group.isMultiple && (
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(group.id)}
                              className="text-[11px] text-purple-300 hover:text-purple-200 text-left font-medium mt-0.5 flex items-center gap-0.5"
                              title="Show/hide individual amounts and dates"
                            >
                              <span>{group.count} entries • {isExpanded ? 'Hide' : 'View'} details</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {group.totalEncoded > 0 ? (
                          <div className="flex flex-col">
                            <span className="text-green-400 font-bold">₱{group.totalEncoded.toLocaleString()}</span>
                            {group.totalOnHand > 0 && (
                              <span className="text-xs text-amber-400/80">
                                Pending: ₱{group.totalOnHand.toLocaleString()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-500">Not encoded</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-gray-300">{group.referror}</td>
                      <td className="py-4 px-4 text-gray-300">{group.mentor}</td>
                      <td className="py-4 px-4 text-gray-400">
                        <div className="flex flex-col">
                          <span>{group.isMultiple ? group.latestDate : group.date}</span>
                          {group.isMultiple && group.latestDate !== group.date && (
                            <span className="text-[11px] text-gray-500">First: {group.date}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {group.allEncoded ? (
                          <div className="flex flex-col">
                            <div className="flex items-center text-green-400 gap-1">
                              <CheckCircle className="w-4 h-4" />
                              <span className="text-xs">Encoded</span>
                            </div>
                            <span className="text-xs text-gray-500">{group.latestEncodedDate}</span>
                          </div>
                        ) : group.encodedCount > 0 ? (
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center text-amber-400 gap-1">
                              <Clock className="w-4 h-4" />
                              <span className="text-xs">Partial ({group.encodedCount}/{group.count})</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenEncode(group.firstPending)}
                              className="text-[11px] px-2 py-0.5 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 rounded font-medium transition-all"
                              title="Encode next pending payment"
                            >
                              Encode Next
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center text-amber-400 gap-1">
                              <XCircle className="w-4 h-4" />
                              <span className="text-xs">Pending</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenEncode(group.firstPending)}
                              className="text-[11px] px-2 py-0.5 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 rounded font-medium transition-all"
                              title="Mark as Encoded"
                            >
                              Encode
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          {/* Payment Breakdown / History Button */}
                          <Button
                            size="sm"
                            onClick={() => handleOpenBreakdown(payin)}
                            className="bg-purple-900/30 hover:bg-purple-900/60 text-purple-300 border border-purple-600/30"
                            title="View Payment Breakdown & Dates"
                          >
                            <Layers className="w-4 h-4 mr-1 sm:mr-0" />
                            <span className="hidden xl:inline text-xs ml-1 font-medium">History</span>
                          </Button>

                          {/* Add Amount is available for all users with payin_add permission or Super Admin */}
                          {(hasPermission(currentUser, PERMISSIONS.PAYIN_ADD, roles) || isSuperAdmin(currentUser)) && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenAddAmount(payin)}
                              className="bg-emerald-900/40 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-600/40"
                              title="Add Amount"
                            >
                              <PlusCircle className="w-4 h-4 mr-1 sm:mr-0" />
                              <span className="hidden xl:inline text-xs ml-1 font-medium">Add Amount</span>
                            </Button>
                          )}

                          {/* Quick Encode action button if any payment in the group is pending */}
                          {!group.allEncoded && group.firstPending && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenEncode(group.firstPending)}
                              className="bg-yellow-900/40 hover:bg-yellow-900/70 text-yellow-300 border border-yellow-600/40"
                              title="Mark next pending payment as Encoded"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </Button>
                          )}

                          {/* Edit Button on main row for single-entry records (Super Admin only).
                              For multiple-entry groups, Super Admin edits individual entries in the expanded list or History modal. */}
                          {isSuperAdmin(currentUser) && !group.isMultiple && (
                            <Button
                              size="sm"
                              onClick={() => handleEdit(payin)}
                              className="bg-blue-900/30 hover:bg-blue-900/50 text-blue-400 border border-blue-600/30"
                              title="Edit Payin (Super Admin only)"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                          )}

                          {/* Delete Button on main row for single-entry records (Super Admin only).
                              For multiple-entry groups, Super Admin deletes individual entries in the expanded list or History modal. */}
                          {isSuperAdmin(currentUser) && !group.isMultiple && (
                            <Button
                              size="sm"
                              onClick={() => handleDelete(payin.id)}
                              className="bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-600/30"
                              title="Delete Payin (Super Admin only)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </motion.tr>

                    {/* Inline Payment Breakdown Row when expanded */}
                    {isExpanded && group.isMultiple && (
                      <tr className="bg-gray-900/95 border-b border-purple-500/30">
                        <td colSpan={8} className="py-3 px-6">
                          <div className="bg-gray-850 rounded-xl p-3.5 border border-purple-500/30 space-y-2.5 shadow-inner">
                            <div className="flex flex-wrap items-center justify-between text-xs font-semibold text-purple-300 border-b border-gray-700/60 pb-2">
                              <span className="flex items-center gap-1.5">
                                <Layers className="w-4 h-4 text-purple-400" />
                                Payment Breakdown for {group.name} ({group.count} entries)
                              </span>
                              <div className="flex items-center gap-3 text-[11px]">
                                <span>Total: <strong className="text-yellow-400">₱{group.totalAmount.toLocaleString()}</strong></span>
                                <span>Encoded: <strong className="text-green-400">₱{group.totalEncoded.toLocaleString()}</strong></span>
                                <span>On-Hand: <strong className="text-amber-400">₱{group.totalOnHand.toLocaleString()}</strong></span>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {group.related.map((item, idx) => (
                                <div
                                  key={item.id || idx}
                                  className="p-2.5 rounded-lg border text-xs flex justify-between items-start gap-2 transition-all bg-gray-900/70 border-gray-700/60"
                                >
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-gray-500 text-[10px]">#{idx + 1}</span>
                                      <span className="font-bold text-yellow-400">₱{parseFloat(item.amount || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="text-gray-300 text-[11px] flex items-center gap-1 mt-0.5">
                                      <Calendar className="w-3 h-3 text-purple-400 inline" />
                                      <span>{item.date}</span>
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">
                                      {idx === 0 && !item.isAdditionalAmount ? 'Initial Payin' : '+ Added Amount'}
                                    </div>
                                  </div>
                                  <div className="text-right flex flex-col items-end gap-1.5">
                                    {item.isEncoded ? (
                                      <div className="flex flex-col items-end">
                                        <span className="text-green-400 text-[11px] font-medium flex items-center gap-0.5 justify-end">
                                          <CheckCircle className="w-3 h-3" /> Encoded
                                        </span>
                                        {item.encodedDate && (
                                          <span className="text-[10px] text-gray-500">{item.encodedDate}</span>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-end gap-1">
                                        <span className="text-amber-400 text-[11px] font-medium flex items-center gap-0.5">
                                          <Clock className="w-3 h-3" /> Pending
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEncode(item)}
                                          className="text-[10px] px-1.5 py-0.5 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-300 border border-yellow-500/30 rounded"
                                        >
                                          Encode
                                        </button>
                                      </div>
                                    )}
                                    {isSuperAdmin(currentUser) && (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleEdit(item)}
                                          className="p-1 rounded bg-blue-900/30 hover:bg-blue-900/60 text-blue-400 border border-blue-600/30"
                                          title="Edit this entry (Super Admin only)"
                                        >
                                          <Edit2 className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDelete(item.id)}
                                          className="p-1 rounded bg-red-900/30 hover:bg-red-900/60 text-red-400 border border-red-600/30"
                                          title="Delete this entry (Super Admin only)"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
          {filteredPayins.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>No payins found</p>
            </div>
          )}
        </div>

        {/* Pagination Controls - Bottom */}
        {filteredPayins.length > 0 && (
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-6 pt-6 border-t border-emerald-700/30">
            <div className="text-sm text-emerald-300">
              Page <span className="font-bold text-amber-300">{currentPage}</span> of{' '}
              <span className="font-bold text-amber-300">{totalPages}</span>
            </div>
            
            <div className="flex items-center gap-2">
              {/* First Page Button */}
              <Button
                onClick={() => handlePageChange(1)}
                disabled={currentPage === 1}
                className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-200 border border-emerald-700/50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
                size="sm"
              >
                <ChevronsLeft className="w-4 h-4" />
              </Button>
              
              {/* Previous Page Button */}
              <Button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-200 border border-emerald-700/50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
                size="sm"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              
              {/* Page Numbers */}
              <div className="flex gap-1">
                {getPageNumbers().map((page, index) => (
                  <React.Fragment key={index}>
                    {page === '...' ? (
                      <span className="px-3 py-2 text-emerald-400">...</span>
                    ) : (
                      <Button
                        onClick={() => handlePageChange(page)}
                        className={`px-3 py-2 min-w-[40px] ${
                          currentPage === page
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white font-bold'
                            : 'bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-200'
                        } border border-emerald-700/50 rounded-lg`}
                        size="sm"
                      >
                        {page}
                      </Button>
                    )}
                  </React.Fragment>
                ))}
              </div>
              
              {/* Next Page Button */}
              <Button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-200 border border-emerald-700/50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
                size="sm"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              
              {/* Last Page Button */}
              <Button
                onClick={() => handlePageChange(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-200 border border-emerald-700/50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
                size="sm"
              >
                <ChevronsRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <PayinDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingPayin(null);
        }}
        onSave={handleSavePayin}
        editingPayin={editingPayin}
        referrorsList={referrors}
        mentorsList={mentors}
        onOpenAddAmount={handleOpenAddAmount}
        currentUser={currentUser}
      />

      <AddAmountDialog
        isOpen={isAddAmountOpen}
        onClose={() => {
          setIsAddAmountOpen(false);
          setSelectedPayinForAddAmount(null);
        }}
        onSave={handleSaveNewAmount}
        payin={selectedPayinForAddAmount}
        allPayins={payins}
        currentUser={currentUser}
      />

      <EncodeDialog
        isOpen={isEncodeOpen}
        onClose={() => {
          setIsEncodeOpen(false);
          setSelectedPayinForEncode(null);
        }}
        onSave={handleSaveEncode}
        payin={selectedPayinForEncode}
      />

      <PaymentBreakdownDialog
        isOpen={isBreakdownOpen}
        onClose={() => {
          setIsBreakdownOpen(false);
          setSelectedPayinForBreakdown(null);
        }}
        payin={selectedPayinForBreakdown}
        allPayins={payins}
        currentUser={currentUser}
        roles={roles}
        onOpenAddAmount={handleOpenAddAmount}
        onOpenEncode={handleOpenEncode}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </div>
  );
};

export default PayinManager;