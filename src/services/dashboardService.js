import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from "firebase/firestore";
import { db } from "../firebase/config";

const MONTH_QUERY_LIMIT = 500;
const COMPLETED_SCAN_LIMIT = 200;
const STAGES = ["before", "progress", "after"];

function getStartOfToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

function getStartOfMonth(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

function countPhotosByStaff(orders) {
  const countsMap = new Map();

  for (const order of orders) {
    const photos = order.photos || {};
    for (const stage of STAGES) {
      const stageMap = photos[stage];
      if (!stageMap || typeof stageMap !== "object") continue;

      for (const slotKey of Object.keys(stageMap)) {
        const photo = stageMap[slotKey];
        if (!photo?.url) continue;

        const name = (photo.takenByName || "Tanpa Nama").trim() || "Tanpa Nama";
        countsMap.set(name, (countsMap.get(name) || 0) + 1);
      }
    }
  }

  return Array.from(countsMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id-ID"));
}

export async function getDashboardMetrics() {
  const now = new Date();
  const startOfToday = getStartOfToday(now);
  const startOfMonth = getStartOfMonth(now);
  const startOfMonthTs = Timestamp.fromDate(startOfMonth);

  const ordersRef = collection(db, "orders");

  // Status counts use single-field index on `status` via aggregation
  const waitingCountPromise = getCountFromServer(
    query(ordersRef, where("status", "==", "waiting_before"))
  );
  const inProgressCountPromise = getCountFromServer(
    query(ordersRef, where("status", "==", "in_progress"))
  );
  const completedCountPromise = getCountFromServer(
    query(ordersRef, where("status", "==", "completed"))
  );

  // Bounded current-month query uses single-field index on `createdAt`
  const monthOrdersPromise = getDocs(
    query(
      ordersRef,
      where("createdAt", ">=", startOfMonthTs),
      orderBy("createdAt", "desc"),
      limit(MONTH_QUERY_LIMIT)
    )
  );

  // Uses existing composite index: orders(status ASC, createdAt DESC)
  const completedOrdersPromise = getDocs(
    query(
      ordersRef,
      where("status", "==", "completed"),
      orderBy("createdAt", "desc"),
      limit(COMPLETED_SCAN_LIMIT)
    )
  );

  const [
    waitingSnap,
    inProgressSnap,
    completedSnap,
    monthSnap,
    completedOrdersSnap,
  ] = await Promise.all([
    waitingCountPromise,
    inProgressCountPromise,
    completedCountPromise,
    monthOrdersPromise,
    completedOrdersPromise,
  ]);

  const monthOrders = monthSnap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  const todayTotal = monthOrders.reduce((acc, order) => {
    const createdDate = order.createdAt?.toDate ? order.createdAt.toDate() : null;
    if (createdDate && createdDate >= startOfToday) {
      return acc + 1;
    }
    return acc;
  }, 0);

  const photoCountsByStaff = countPhotosByStaff(monthOrders);

  const completedOrders = completedOrdersSnap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  const missingAfterOrders = completedOrders.filter(
    (order) => !order.photos?.after?.samping?.url
  );

  const statusCounts = {
    waiting_before: waitingSnap.data().count,
    in_progress: inProgressSnap.data().count,
    completed: completedSnap.data().count,
  };

  return {
    todayTotal,
    monthTotal: monthOrders.length,
    monthTruncated: monthSnap.docs.length === MONTH_QUERY_LIMIT,
    monthQueryLimit: MONTH_QUERY_LIMIT,
    statusCounts,
    totalOrdersAllTime:
      statusCounts.waiting_before +
      statusCounts.in_progress +
      statusCounts.completed,
    photoCountsByStaff,
    missingAfterOrders,
    completedScanTruncated:
      completedOrdersSnap.docs.length === COMPLETED_SCAN_LIMIT,
    completedScanLimit: COMPLETED_SCAN_LIMIT,
    generatedAt: now,
  };
}
