const mongoose = require('mongoose');
const Application = require('../models/Application');
const { STATUSES } = require('../models/Application');
const AppError = require('../utils/AppError');
const { utcDay } = require('../utils/dates');

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  company: { company: 1, createdAt: -1 },
};

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Every lookup is scoped to the logged-in user, so one user can never read or
// modify another user's applications (they simply get a 404).
async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw AppError.notFound('Application not found');
  const app = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!app) throw AppError.notFound('Application not found');
  return app;
}

async function list(req, res) {
  const { status, search, sort, page, limit } = req.validatedQuery;
  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: re }, { role: re }, { location: re }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
}

async function getOne(req, res) {
  res.json(await findOwned(req));
}

async function create(req, res) {
  const app = await Application.create({ ...req.body, user: req.user._id });
  res.status(201).json(app);
}

async function update(req, res) {
  const app = await findOwned(req);
  const updates = { ...req.body };
  // Moving out of "wishlist" means it was sent: fill in today's date if none is known.
  const leavingWishlist = app.status === 'wishlist' && updates.status && updates.status !== 'wishlist';
  if (leavingWishlist && !app.appliedDate && !updates.appliedDate) {
    // ...unless that would put the follow-up date before the applied date, which
    // would make a plain status change fail validation.
    const followUp = 'followUpDate' in updates ? updates.followUpDate : app.followUpDate;
    const today = new Date();
    if (!followUp || utcDay(followUp) >= utcDay(today)) updates.appliedDate = today;
  }
  app.set(updates);
  await app.save();
  res.json(app);
}

async function remove(req, res) {
  const app = await findOwned(req);
  await app.deleteOne();
  res.status(204).end();
}

async function stats(req, res) {
  const rows = await Application.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => { byStatus[r._id] = r.count; });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  // Response rate = applications that got any reply (interview/offer/rejected) out of those actually sent.
  const sent = total - byStatus.wishlist;
  const responded = byStatus.interview + byStatus.offer + byStatus.rejected;
  const responseRate = sent === 0 ? 0 : Math.round((responded / sent) * 100);

  res.json({ total, byStatus, responseRate });
}

module.exports = { list, getOne, create, update, remove, stats };
