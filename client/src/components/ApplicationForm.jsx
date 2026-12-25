import { useState } from 'react';
import Field from './Field';
import Modal from './Modal';
import { STATUSES, toDateInput } from '../utils/status';

const EMPTY = { company: '', role: '', status: 'wishlist', location: '', jobUrl: '', salary: '', appliedDate: '', followUpDate: '', notes: '' };

function validate(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  if (!values.role.trim()) errors.role = 'Role is required';
  if (values.jobUrl && !/^https?:\/\/\S+$/i.test(values.jobUrl.trim())) errors.jobUrl = 'Enter a full URL starting with http(s)://';
  // yyyy-mm-dd strings compare correctly as plain strings.
  if (values.followUpDate && values.appliedDate && values.followUpDate < values.appliedDate) {
    errors.followUpDate = "Follow-up date can't be before the date applied";
  }
  if (values.notes.length > 2000) errors.notes = 'Notes must be 2000 characters or fewer';
  return errors;
}

/**
 * Create / edit form. Validates on the client for fast feedback, but the API
 * is the source of truth: server field errors are mapped back onto inputs.
 */
export default function ApplicationForm({ initial, onSubmit, onClose }) {
  const isEdit = Boolean(initial);
  const [values, setValues] = useState(() =>
    initial
      ? { ...EMPTY, ...initial, appliedDate: toDateInput(initial.appliedDate), followUpDate: toDateInput(initial.followUpDate) }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    const { company, role, status, location, jobUrl, salary, appliedDate, followUpDate, notes } = values;
    setSaving(true);
    setFormError('');
    try {
      await onSubmit({
        company, role, status, location, jobUrl: jobUrl.trim(), salary,
        appliedDate: appliedDate || null, followUpDate: followUpDate || null, notes,
      });
      onClose();
    } catch (err) {
      setErrors(err.fieldErrors?.() ?? {});
      setFormError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit application' : 'New application'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="form-grid">
        <Field label="Company *" name="company" value={values.company} onChange={set} error={errors.company} autoFocus maxLength={100} />
        <Field label="Role *" name="role" value={values.role} onChange={set} error={errors.role} maxLength={100} />
        <Field label="Status" name="status" as="select" value={values.status} onChange={set} error={errors.status}>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Field>
        <Field label="Date applied" name="appliedDate" type="date" value={values.appliedDate} onChange={set} error={errors.appliedDate} />
        <Field label="Follow-up date" name="followUpDate" type="date" value={values.followUpDate} onChange={set} error={errors.followUpDate} />
        <Field label="Location" name="location" value={values.location} onChange={set} error={errors.location} placeholder="Remote, Bengaluru…" maxLength={100} />
        <Field label="Salary / stipend" name="salary" value={values.salary} onChange={set} error={errors.salary} placeholder="₹25k / month" maxLength={50} />
        <div className="span-2">
          <Field label="Job posting URL" name="jobUrl" type="url" value={values.jobUrl} onChange={set} error={errors.jobUrl} placeholder="https://…" />
        </div>
        <div className="span-2">
          <Field label="Notes" name="notes" as="textarea" rows={4} value={values.notes} onChange={set} error={errors.notes} placeholder="Contacts, interview prep, follow-up dates…" />
        </div>
        {formError && <p className="form-error span-2" role="alert">{formError}</p>}
        <div className="modal-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add application'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
