import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
	return twMerge(clsx(inputs));
}

// Return current local date in YYYY-MM-DD format
export function getTodayDate() {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

/**
 * Finds all payment records that belong to the same client transaction group.
 * Groups by rootPayinId, relatedPayinId, or matching client identity (name + referror + mentor).
 * Returns records sorted chronologically by date ascending.
 */
export function getRelatedPayins(targetPayin, allPayins = []) {
	if (!targetPayin) return [];
	if (!allPayins || allPayins.length === 0) return [targetPayin];

	const targetId = targetPayin.id;
	const targetRootId = targetPayin.rootPayinId || targetPayin.relatedPayinId || targetId;
	const targetName = (targetPayin.name || '').trim().toLowerCase();
	const targetReferror = (targetPayin.referror || '').trim().toLowerCase();
	const targetMentor = (targetPayin.mentor || '').trim().toLowerCase();

	const matches = allPayins.filter((p) => {
		if (!p) return false;
		if (p.id === targetId) return true;

		// Linkage by root / parent payin ID
		const pRootId = p.rootPayinId || p.relatedPayinId || p.id;
		if (targetRootId && (p.rootPayinId === targetRootId || p.relatedPayinId === targetRootId || p.id === targetRootId)) {
			return true;
		}
		if (p.relatedPayinId === targetId || targetPayin.relatedPayinId === p.id) {
			return true;
		}

		// Fallback linkage by client name + referror + mentor
		const pName = (p.name || '').trim().toLowerCase();
		const pReferror = (p.referror || '').trim().toLowerCase();
		const pMentor = (p.mentor || '').trim().toLowerCase();
		if (targetName && pName === targetName && pReferror === targetReferror && pMentor === targetMentor) {
			return true;
		}

		return false;
	});

	// Deduplicate by ID
	const seenIds = new Set();
	const uniqueMatches = [];
	for (const item of matches) {
		const key = item.id || `${item.name}-${item.date}-${item.amount}`;
		if (!seenIds.has(key)) {
			seenIds.add(key);
			uniqueMatches.push(item);
		}
	}

	// Sort chronologically (earliest payment first)
	return uniqueMatches.sort((a, b) => {
		const dateComp = (a.date || '').localeCompare(b.date || '');
		if (dateComp !== 0) return dateComp;
		return (a.createdAt || a.id || '').localeCompare(b.createdAt || b.id || '');
	});
}

/**
 * Calculates aggregated totals and status for a payin's payment group.
 */
export function getPayinGroupSummary(targetPayin, allPayins = []) {
	const related = getRelatedPayins(targetPayin, allPayins);
	const count = related.length;
	const totalAmount = related.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
	const totalEncoded = related.reduce((sum, p) => {
		if (!p.isEncoded) return sum;
		const enc = parseFloat(p.encodedAmount !== undefined && p.encodedAmount !== '' ? p.encodedAmount : p.amount) || 0;
		return sum + enc;
	}, 0);
	const totalOnHand = totalAmount - totalEncoded;
	const isMultiple = count > 1;

	return {
		related,
		count,
		totalAmount,
		totalEncoded,
		totalOnHand,
		isMultiple
	};
}
