const {
  requireObjectBody,
  requiredString,
  requiredPhone,
} = require('./validation');

const PARTNER_REQUESTS_COLLECTION = 'partnerRequests';
const PARTNER_REQUEST_STATUSES = ['open', 'approved', 'rejected'];

function validatePartnerRequestInput(body) {
  requireObjectBody(body);

  return {
    businessName: requiredString(body.businessName, 'businessName', {
      min: 2,
      max: 120,
    }),
    phone: requiredPhone(body.phone, 'phone'),
    address: requiredString(body.address, 'address', { min: 2, max: 300 }),
    message: requiredString(body.message, 'message', { max: 1000 }),
  };
}

function toPartnerRequest(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    userId: rest.userId != null ? String(rest.userId) : null,
    reviewedBy: rest.reviewedBy != null ? String(rest.reviewedBy) : null,
  };
}

module.exports = {
  PARTNER_REQUESTS_COLLECTION,
  PARTNER_REQUEST_STATUSES,
  validatePartnerRequestInput,
  toPartnerRequest,
};
