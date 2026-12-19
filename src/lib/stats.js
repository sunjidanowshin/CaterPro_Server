const { BOOKINGS_COLLECTION, toBooking } = require('./bookings');
const { PACKAGES_COLLECTION } = require('./packages');
const { TRANSACTIONS_COLLECTION } = require('./payments');
const { USERS_COLLECTION } = require('./users');

function roundMoney(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return 0;
  }

  return Math.round(number * 100) / 100;
}

async function getCustomerStats(db, userId) {
  const customerId = String(userId);
  const [result] = await db
    .collection(BOOKINGS_COLLECTION)
    .aggregate([
      { $match: { customerId, flagged: { $ne: true } } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                pending: {
                  $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
                },
                confirmed: {
                  $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
                },
                completed: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
                },
                totalPaid: {
                  $sum: {
                    $cond: [
                      { $eq: ['$paymentStatus', 'paid'] },
                      { $ifNull: ['$totalAmount', 0] },
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalBookings: 1,
                pending: 1,
                confirmed: 1,
                completed: 1,
                totalPaid: { $round: ['$totalPaid', 2] },
              },
            },
          ],
          recentBookings: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ])
    .toArray();
  const summary = (result && result.summary && result.summary[0]) || {};
  const recentBookings = ((result && result.recentBookings) || []).map(
    toBooking,
  );

  return {
    totalBookings: summary.totalBookings || 0,
    pending: summary.pending || 0,
    confirmed: summary.confirmed || 0,
    completed: summary.completed || 0,
    totalPaid: roundMoney(summary.totalPaid),
    recentBookings,
    recent: recentBookings,
  };
}

async function getManagerStats(db, userId) {
  const managerId = String(userId);
  const [packageRows, bookingRows, transactionRows] = await Promise.all([
    db
      .collection(PACKAGES_COLLECTION)
      .aggregate([
        { $match: { managerId } },
        { $count: 'count' },
      ])
      .toArray(),
    db
      .collection(BOOKINGS_COLLECTION)
      .aggregate([
        { $match: { managerId, flagged: { $ne: true } } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalRequests: { $sum: 1 },
                  confirmed: {
                    $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
                  },
                  completed: {
                    $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
                  },
                },
              },
              {
                $project: {
                  _id: 0,
                  totalRequests: 1,
                  confirmed: 1,
                  completed: 1,
                },
              },
            ],
            awaitingPayment: [
              {
                $match: {
                  status: 'completed',
                  paymentStatus: { $nin: ['paid', 'refunded'] },
                },
              },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  amount: { $sum: { $ifNull: ['$totalAmount', 0] } },
                },
              },
              {
                $project: {
                  _id: 0,
                  count: 1,
                  amount: { $round: ['$amount', 2] },
                },
              },
            ],
            statusDistribution: [
              { $group: { _id: '$status', count: { $sum: 1 } } },
              {
                $project: {
                  _id: 0,
                  status: { $ifNull: ['$_id', 'unknown'] },
                  count: 1,
                },
              },
              { $sort: { count: -1, status: 1 } },
            ],
            popularPackages: [
              {
                $group: {
                  _id: '$packageId',
                  name: { $first: '$packageName' },
                  count: { $sum: 1 },
                },
              },
              {
                $project: {
                  _id: 0,
                  name: { $ifNull: ['$name', 'Unknown package'] },
                  count: 1,
                },
              },
              { $sort: { count: -1, name: 1 } },
            ],
          },
        },
      ])
      .toArray(),
    db
      .collection(TRANSACTIONS_COLLECTION)
      .aggregate([
        { $match: { managerId } },
        {
          $facet: {
            summary: [
              { $match: { status: 'paid' } },
              {
                $group: {
                  _id: null,
                  totalRevenue: { $sum: '$amount' },
                  successfulTransactions: { $sum: 1 },
                },
              },
              {
                $project: {
                  _id: 0,
                  totalRevenue: { $round: ['$totalRevenue', 2] },
                  successfulTransactions: 1,
                },
              },
            ],
            monthlyRevenue: [
              { $match: { status: 'paid' } },
              {
                $addFields: {
                  revenueDate: { $ifNull: ['$paidAt', '$createdAt'] },
                },
              },
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%Y-%m',
                      date: '$revenueDate',
                    },
                  },
                  revenue: { $sum: '$amount' },
                },
              },
              {
                $project: {
                  _id: 0,
                  month: '$_id',
                  revenue: { $round: ['$revenue', 2] },
                },
              },
              { $sort: { month: 1 } },
            ],
          },
        },
      ])
      .toArray(),
  ]);

  const bookingFacet = bookingRows[0] || {};
  const transactionFacet = transactionRows[0] || {};
  const bookingSummary = (bookingFacet.summary || [])[0] || {};
  const awaitingPayment = (bookingFacet.awaitingPayment || [])[0] || {};
  const transactionSummary = (transactionFacet.summary || [])[0] || {};

  return {
    totalPackages: (packageRows[0] && packageRows[0].count) || 0,
    totalRequests: bookingSummary.totalRequests || 0,
    confirmed: bookingSummary.confirmed || 0,
    completed: bookingSummary.completed || 0,
    totalRevenue: roundMoney(transactionSummary.totalRevenue),
    awaitingPayment: {
      count: awaitingPayment.count || 0,
      amount: roundMoney(awaitingPayment.amount),
    },
    successfulTransactions: transactionSummary.successfulTransactions || 0,
    monthlyRevenue: transactionFacet.monthlyRevenue || [],
    statusDistribution: bookingFacet.statusDistribution || [],
    popularPackages: bookingFacet.popularPackages || [],
  };
}

async function getAdminStats(db) {
  const [userRows, packageRows, bookingRows, transactionRows] =
    await Promise.all([
      db
        .collection(USERS_COLLECTION)
        .aggregate([
          {
            $facet: {
              totalCustomers: [
                { $match: { role: { $regex: /^customer$/i } } },
                { $count: 'count' },
              ],
              totalManagers: [
                { $match: { role: { $regex: /^manager$/i } } },
                { $count: 'count' },
              ],
            },
          },
        ])
        .toArray(),
      db
        .collection(PACKAGES_COLLECTION)
        .aggregate([{ $count: 'count' }])
        .toArray(),
      db
        .collection(BOOKINGS_COLLECTION)
        .aggregate([
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    totalBookings: { $sum: 1 },
                    completedEvents: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'completed'] }, 1, 0],
                      },
                    },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    totalBookings: 1,
                    completedEvents: 1,
                  },
                },
              ],
              statusDistribution: [
                { $group: { _id: '$status', count: { $sum: 1 } } },
                {
                  $project: {
                    _id: 0,
                    status: { $ifNull: ['$_id', 'unknown'] },
                    count: 1,
                  },
                },
                { $sort: { count: -1, status: 1 } },
              ],
              popularPackages: [
                {
                  $group: {
                    _id: '$packageId',
                    name: { $first: '$packageName' },
                    count: { $sum: 1 },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    name: { $ifNull: ['$name', 'Unknown package'] },
                    count: 1,
                  },
                },
                { $sort: { count: -1, name: 1 } },
              ],
              bookingsPerManager: [
                {
                  $group: {
                    _id: '$managerId',
                    managerName: { $first: '$managerName' },
                    count: { $sum: 1 },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    manager: {
                      $cond: [
                        {
                          $gt: [
                            {
                              $strLenCP: {
                                $ifNull: ['$managerName', ''],
                              },
                            },
                            0,
                          ],
                        },
                        '$managerName',
                        {
                          $ifNull: [
                            { $toString: '$_id' },
                            'Unknown manager',
                          ],
                        },
                      ],
                    },
                    count: 1,
                  },
                },
                { $sort: { count: -1, manager: 1 } },
              ],
              awaitingPayment: [
                {
                  $match: {
                    status: 'completed',
                    paymentStatus: { $nin: ['paid', 'refunded'] },
                  },
                },
                { $sort: { createdAt: -1, _id: -1 } },
              ],
            },
          },
        ])
        .toArray(),
      db
        .collection(TRANSACTIONS_COLLECTION)
        .aggregate([
          {
            $facet: {
              summary: [
                { $match: { status: 'paid' } },
                {
                  $group: {
                    _id: null,
                    totalRevenue: { $sum: '$amount' },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    totalRevenue: { $round: ['$totalRevenue', 2] },
                  },
                },
              ],
              monthlyRevenue: [
                { $match: { status: 'paid' } },
                {
                  $addFields: {
                    revenueDate: { $ifNull: ['$paidAt', '$createdAt'] },
                  },
                },
                {
                  $group: {
                    _id: {
                      $dateToString: {
                        format: '%Y-%m',
                        date: '$revenueDate',
                      },
                    },
                    revenue: { $sum: '$amount' },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    month: '$_id',
                    revenue: { $round: ['$revenue', 2] },
                  },
                },
                { $sort: { month: 1 } },
              ],
            },
          },
        ])
        .toArray(),
    ]);

  const userFacet = userRows[0] || {};
  const bookingFacet = bookingRows[0] || {};
  const transactionFacet = transactionRows[0] || {};
  const bookingSummary = (bookingFacet.summary || [])[0] || {};
  const transactionSummary = (transactionFacet.summary || [])[0] || {};

  return {
    totalCustomers:
      (userFacet.totalCustomers && userFacet.totalCustomers[0] &&
        userFacet.totalCustomers[0].count) ||
      0,
    totalManagers:
      (userFacet.totalManagers && userFacet.totalManagers[0] &&
        userFacet.totalManagers[0].count) ||
      0,
    totalPackages: (packageRows[0] && packageRows[0].count) || 0,
    totalBookings: bookingSummary.totalBookings || 0,
    completedEvents: bookingSummary.completedEvents || 0,
    totalRevenue: roundMoney(transactionSummary.totalRevenue),
    monthlyRevenue: transactionFacet.monthlyRevenue || [],
    statusDistribution: bookingFacet.statusDistribution || [],
    popularPackages: bookingFacet.popularPackages || [],
    bookingsPerManager: bookingFacet.bookingsPerManager || [],
    awaitingPayment: (bookingFacet.awaitingPayment || []).map(toBooking),
  };
}

module.exports = {
  getCustomerStats,
  getManagerStats,
  getAdminStats,
};
