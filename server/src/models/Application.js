const mongoose = require('mongoose');

const { utcDay } = require('../utils/dates');

const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'];
const FOLLOW_UP_BEFORE_APPLIED = "Follow-up date can't be before the date applied";

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'wishlist' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    salary: { type: String, trim: true, maxlength: 50, default: '' },
    appliedDate: { type: Date },
    followUpDate: { type: Date },
    notes: { type: String, maxlength: 2000, default: '' },
  },
  { timestamps: true }
);

// A cross-field check, so it lives in a hook: on save Mongoose only runs field
// validators for modified paths, and moving appliedDate alone must still be caught.
applicationSchema.pre('validate', function checkFollowUpDate() {
  if (this.followUpDate && this.appliedDate && utcDay(this.followUpDate) < utcDay(this.appliedDate)) {
    this.invalidate('followUpDate', FOLLOW_UP_BEFORE_APPLIED);
  }
});

// Most queries are "this user's applications, newest first", optionally by status.
applicationSchema.index({ user: 1, status: 1, createdAt: -1 });

applicationSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
