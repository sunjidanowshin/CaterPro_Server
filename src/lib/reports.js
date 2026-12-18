const {
  requireObjectBody,
  requiredString,
  optionalString,
  requiredEnum,
} = require('./validation');

const REPORTS_COLLECTION = 'reports';
const REPORT_STATUSES = ['open', 'resolved'];

function validateReportInput(body) {
  requireObjectBody(body);

  return {
    reason: requiredString(body.reason, 'reason', { min: 10, max: 300 }),
  };
}

function validateReportUpdate(body) {
  requireObjectBody(body);
  const status = requiredEnum(body.status, 'status', REPORT_STATUSES);
  const adminNote =
    body.adminNote !== undefined
      ? optionalString(body.adminNote, 'adminNote', { max: 1000 })
      : undefined;

  return { status, adminNote };
}

function toReport(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    bookingId: rest.bookingId != null ? String(rest.bookingId) : null,
    packageId: rest.packageId != null ? String(rest.packageId) : null,
    managerId: rest.managerId != null ? String(rest.managerId) : null,
    customerId: rest.customerId != null ? String(rest.customerId) : null,
    reporterId: rest.reporterId != null ? String(rest.reporterId) : null,
  };
}

module.exports = {
  REPORTS_COLLECTION,
  REPORT_STATUSES,
  validateReportInput,
  validateReportUpdate,
  toReport,
};
